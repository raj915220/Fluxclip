import { execFileSync } from "child_process";
import fs from "fs";
import { FLUXCLIP_EXE, FLUXCLIP_MCP_EXE, getEnrichedPath } from "@/lib/server/paths";
import { getPublicSettings } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function checkFfmpeg(): boolean {
  try {
    const p = getEnrichedPath();
    execFileSync("ffmpeg", ["-version"], {
      stdio: "ignore",
      windowsHide: true,
      env: { ...process.env, PATH: p, Path: p },
    });
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  const s = getPublicSettings();
  return Response.json({
    ok: true,
    ffmpeg: checkFfmpeg(),
    fluxclipCli: fs.existsSync(FLUXCLIP_EXE),
    fluxclipMcp: fs.existsSync(FLUXCLIP_MCP_EXE),
    provider: s.provider,
  });
}
