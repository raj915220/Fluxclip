import crypto from "crypto";
import fs from "fs";
import path from "path";
import { enqueueJob } from "@/lib/server/generator";
import { UPLOADS_DIR, ensureDataDirs } from "@/lib/server/paths";
import {
  AspectRatio,
  CaptionStyle,
  JobMode,
  JobSettings,
  LayoutMode,
  VideoStyle,
  deleteJob,
  getStudioStats,
  listJobs,
} from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_DURATIONS = new Set([15, 30, 45, 60]);
const VALID_ASPECTS = new Set<AspectRatio>(["9:16", "16:9", "1:1", "4:5"]);
const VALID_LAYOUTS = new Set<LayoutMode>(["auto", "crop", "fit"]);
const VALID_STYLES = new Set<VideoStyle>([
  "cinematic_3d",
  "realistic",
  "animation",
  "documentary",
  "educational",
]);
const VALID_CAPTIONS = new Set<CaptionStyle>([
  "opus",
  "neon",
  "minimal",
  "bold",
  "fire",
  "boxed",
  "none",
]);

function validateSettings(raw: Partial<JobSettings> | undefined): JobSettings {
  const duration = Number(raw?.duration ?? 30);
  if (!VALID_DURATIONS.has(duration)) {
    throw new Error("Duration must be 15, 30, 45, or 60 seconds.");
  }
  const numClips = Math.max(1, Math.min(10, Math.round(Number(raw?.numClips ?? 1))));
  const aspect = (raw?.aspect ?? "9:16") as AspectRatio;
  if (!VALID_ASPECTS.has(aspect)) {
    throw new Error("Aspect ratio must be 9:16, 16:9, 1:1, or 4:5.");
  }
  const style = (raw?.style ?? "cinematic_3d") as VideoStyle;
  if (!VALID_STYLES.has(style)) {
    throw new Error("Invalid video style selected.");
  }
  const captionStyle = (raw?.captionStyle ?? "opus") as CaptionStyle;
  if (!VALID_CAPTIONS.has(captionStyle)) {
    throw new Error("Invalid caption style selected.");
  }
  const layout = (raw?.layout ?? "auto") as LayoutMode;
  if (!VALID_LAYOUTS.has(layout)) {
    throw new Error("Layout must be auto, crop, or fit.");
  }
  const wordsPerCaption = raw?.wordsPerCaption
    ? Math.max(1, Math.min(6, Math.round(Number(raw.wordsPerCaption))))
    : 3;
  return {
    duration: duration as 15 | 30 | 45 | 60,
    numClips,
    aspect,
    layout,
    wordsPerCaption,
    style,
    voice: String(raw?.voice || "Microsoft David Desktop"),
    language: String(raw?.language || "en").slice(0, 10),
    captionStyle,
    backgroundMusic: Boolean(raw?.backgroundMusic ?? true),
    headline: Boolean(raw?.headline ?? true),
    prompt: raw?.prompt ? String(raw.prompt).slice(0, 400) : undefined,
  };
}

export async function GET() {
  return Response.json({ jobs: listJobs(), stats: getStudioStats() });
}

export async function DELETE() {
  const jobs = listJobs().filter((j) => j.status === "failed");
  let removed = 0;
  for (const j of jobs) {
    if (deleteJob(j.id)) removed++;
  }
  return Response.json({ removed, stats: getStudioStats() });
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let mode: JobMode = "prompt";
    let title = "";
    let source = "";
    let rawSettings: Partial<JobSettings> = {};

    if (contentType.includes("multipart/form-data")) {
      ensureDataDirs();
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) {
        return Response.json({ error: "Please select a valid video file to upload." }, { status: 400 });
      }
      const ext = path.extname(file.name) || ".mp4";
      const savedName = `${crypto.randomBytes(6).toString("hex")}${ext}`;
      const dest = path.join(UPLOADS_DIR, savedName);
      const buf = Buffer.from(await file.arrayBuffer());
      fs.writeFileSync(dest, buf);

      mode = "upload";
      source = dest;
      title = String(form.get("title") || file.name.replace(/\.[^.]+$/, ""));
      const settingsStr = form.get("settings");
      if (typeof settingsStr === "string") {
        rawSettings = JSON.parse(settingsStr);
      }
    } else {
      const body = await req.json();
      mode = (body.mode ?? "prompt") as JobMode;
      title = String(body.title ?? "").trim();
      source = String(body.source ?? "").trim();
      rawSettings = body.settings ?? {};

      if (mode === "youtube") {
        let parsed: URL;
        try {
          parsed = new URL(source);
        } catch {
          return Response.json({ error: "Please enter a valid YouTube or video URL." }, { status: 400 });
        }
        if (!["http:", "https:"].includes(parsed.protocol)) {
          return Response.json({ error: "URL must start with http:// or https://." }, { status: 400 });
        }
        if (!title) title = `YouTube Shorts (${parsed.hostname})`;
      } else if (mode === "prompt") {
        if (source.length < 4) {
          return Response.json(
            { error: "Please enter a topic or script (at least 4 characters)." },
            { status: 400 },
          );
        }
        if (!title) {
          title = source.split(/[.!?\n]/)[0].trim().slice(0, 56) || "AI Generated Short";
        }
      } else {
        return Response.json({ error: "Unsupported job mode." }, { status: 400 });
      }
    }

    const settings = validateSettings(rawSettings);
    const job = enqueueJob({ mode, title, source, settings });
    return Response.json({ job }, { status: 201 });
  } catch (err) {
    return Response.json({ error: (err as Error).message || "Invalid request" }, { status: 400 });
  }
}
