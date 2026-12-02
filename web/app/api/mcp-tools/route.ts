import { listFluxClipMcpTools } from "@/lib/server/mcp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const tools = await listFluxClipMcpTools();
    return Response.json({ connected: true, tools });
  } catch (err) {
    return Response.json({
      connected: false,
      tools: [],
      error: (err as Error).message,
    });
  }
}
