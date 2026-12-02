import { spawn } from "child_process";
import fs from "fs";
import { FLUXCLIP_MCP_EXE } from "./paths";

export interface McpToolInfo {
  name: string;
  description: string;
}

/**
 * Queries the local `fluxclip-mcp` stdio server using JSON-RPC 2.0
 * to inspect available tools or invoke a tool safely on the backend.
 */
export async function callFluxClipMcp<T = unknown>(
  method: "tools/list" | "tools/call",
  params?: Record<string, unknown>,
  timeoutMs = 20000,
): Promise<T> {
  if (!fs.existsSync(FLUXCLIP_MCP_EXE)) {
    throw new Error(`fluxclip-mcp executable not found at ${FLUXCLIP_MCP_EXE}`);
  }

  return new Promise<T>((resolve, reject) => {
    const proc = spawn(FLUXCLIP_MCP_EXE, [], {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });

    let buffer = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        proc.kill();
        reject(new Error(`MCP call timed out (${method}): ${stderr}`));
      }
    }, timeoutMs);

    const finish = (err?: Error, value?: T) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        proc.kill();
      } catch {}
      if (err) reject(err);
      else resolve(value as T);
    };

    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    proc.on("error", (err) => finish(err));

    proc.stdout.on("data", (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const msg = JSON.parse(line);
          if (msg.id === 1 && msg.result) {
            // Initialized; send notifications/initialized + actual request
            proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
            proc.stdin.write(
              JSON.stringify({ jsonrpc: "2.0", id: 2, method, params: params ?? {} }) + "\n",
            );
          } else if (msg.id === 2) {
            if (msg.error) finish(new Error(msg.error.message || JSON.stringify(msg.error)));
            else finish(undefined, msg.result as T);
          }
        } catch {
          // Ignore non-JSON lines on stdout
        }
      }
    });

    proc.on("close", (code) => {
      if (!settled) {
        finish(new Error(`fluxclip-mcp exited with code ${code}: ${stderr}`));
      }
    });

    proc.stdin.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "fluxclip-studio-node", version: "1.0.0" },
        },
      }) + "\n",
    );
  });
}

export async function listFluxClipMcpTools(): Promise<McpToolInfo[]> {
  const res = await callFluxClipMcp<{ tools?: Array<{ name: string; description?: string }> }>("tools/list");
  return (res.tools ?? []).map((t) => ({
    name: t.name,
    description: t.description ?? "",
  }));
}
