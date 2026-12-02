import { getPublicSettings, saveServerSettings } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(getPublicSettings());
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const patch: Record<string, unknown> = {};
    if (typeof body.provider === "string") patch.provider = body.provider;
    if (typeof body.model === "string") patch.model = body.model;
    if (typeof body.openaiBaseUrl === "string") patch.openaiBaseUrl = body.openaiBaseUrl;
    if (typeof body.ollamaHost === "string") patch.ollamaHost = body.ollamaHost;
    if (typeof body.whisperQuality === "string") patch.whisperQuality = body.whisperQuality;
    // Only update keys if explicitly provided (non-undefined)
    if (typeof body.anthropicApiKey === "string") patch.anthropicApiKey = body.anthropicApiKey;
    if (typeof body.openaiApiKey === "string") patch.openaiApiKey = body.openaiApiKey;

    saveServerSettings(patch);
    return Response.json(getPublicSettings());
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
}
