"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Film, Link2, Music, Type, Upload } from "lucide-react";
import { FlowButton } from "@/components/ui/flow-button";
import {
  AspectRatio,
  CaptionStyle,
  DEFAULT_JOB_SETTINGS,
  JobMode,
  JobRecord,
  JobSettings,
  LayoutMode,
  VideoStyle,
  studioApi,
} from "@/lib/studio-client";

const DURATIONS: Array<15 | 30 | 45 | 60> = [15, 30, 45, 60];
const ASPECTS: { key: AspectRatio; label: string; sub: string }[] = [
  { key: "9:16", label: "9:16", sub: "Vertical" },
  { key: "16:9", label: "16:9", sub: "Landscape" },
  { key: "1:1", label: "1:1", sub: "Square" },
];
const LAYOUTS: { key: LayoutMode; label: string }[] = [
  { key: "auto", label: "Auto" },
  { key: "crop", label: "Follow speaker" },
  { key: "fit", label: "Blurred bg" },
];
const WORD_COUNTS = [2, 3, 4, 5];
const STYLES: { key: VideoStyle; label: string; bg: string }[] = [
  { key: "cinematic_3d", label: "Cinematic 3D", bg: "linear-gradient(155deg, #0c1020 0%, #241642 60%, #102a38 100%)" },
  { key: "realistic", label: "Realistic", bg: "linear-gradient(155deg, #101519 0%, #263440 65%, #3a2d1f 100%)" },
  { key: "animation", label: "Animation", bg: "linear-gradient(155deg, #1a0f2e 0%, #4d1b5c 60%, #14362a 100%)" },
  { key: "documentary", label: "Documentary", bg: "linear-gradient(155deg, #111113 0%, #2c261f 65%, #1c1915 100%)" },
  { key: "educational", label: "Educational", bg: "linear-gradient(155deg, #0b1624 0%, #163e66 65%, #133626 100%)" },
];
const CAPTION_STYLES: { key: CaptionStyle; label: string; hi: string; upper: boolean }[] = [
  { key: "opus", label: "Karaoke", hi: "#4cc38a", upper: true },
  { key: "neon", label: "Neon", hi: "#38d97c", upper: true },
  { key: "bold", label: "Bold", hi: "#e5a93c", upper: true },
  { key: "minimal", label: "Minimal", hi: "#ededed", upper: false },
  { key: "fire", label: "Fire", hi: "#e86838", upper: true },
  { key: "boxed", label: "Boxed", hi: "#e5a93c", upper: false },
  { key: "none", label: "Off", hi: "", upper: false },
];
const VOICES = [
  { id: "Microsoft David Desktop", label: "David (US Male)" },
  { id: "Microsoft Zira Desktop", label: "Zira (US Female)" },
];
const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "hi", label: "Hindi" },
  { code: "pt", label: "Portuguese" },
];

function fmtTimecode(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function NewVideoInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<JobMode>("prompt");
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [settings, setSettings] = useState<JobSettings>(DEFAULT_JOB_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recent, setRecent] = useState<JobRecord[]>([]);
  const [health, setHealth] = useState<{ ffmpeg: boolean; fluxclipCli: boolean; fluxclipMcp: boolean } | null>(null);

  useEffect(() => {
    const m = searchParams.get("mode") as JobMode | null;
    const dur = Number(searchParams.get("duration"));
    const aspect = searchParams.get("aspect") as AspectRatio | null;
    const style = searchParams.get("style") as VideoStyle | null;
    const cap = searchParams.get("captionStyle") as CaptionStyle | null;
    const topic = searchParams.get("topic");
    const numClips = Number(searchParams.get("numClips"));

    if (m === "prompt" || m === "youtube" || m === "upload") setMode(m);
    if (topic) setSource(topic);
    setSettings((prev) => ({
      ...prev,
      ...(DURATIONS.includes(dur as 15 | 30 | 45 | 60) ? { duration: dur as 15 | 30 | 45 | 60 } : {}),
      ...(aspect && ["9:16", "16:9", "1:1", "4:5"].includes(aspect) ? { aspect } : {}),
      ...(style ? { style } : {}),
      ...(cap ? { captionStyle: cap } : {}),
      ...(numClips >= 1 && numClips <= 10 ? { numClips } : {}),
    }));
  }, [searchParams]);

  useEffect(() => {
    studioApi.health().then(setHealth).catch(() => {});
    studioApi.listJobs().then((j) => setRecent(j.slice(0, 4))).catch(() => {});
  }, []);

  const set = <K extends keyof JobSettings>(key: K, val: JobSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: val }));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      let job: JobRecord;
      if (mode === "upload") {
        if (!file) throw new Error("Select a video file to upload");
        job = await studioApi.uploadJob(file, title, settings);
      } else {
        if (!source.trim()) {
          throw new Error(mode === "youtube" ? "Enter a YouTube or video URL" : "Enter a topic or script");
        }
        job = await studioApi.createJob({ mode, title, source, settings });
      }
      router.push(`/projects/${job.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const activeStyle = STYLES.find((s) => s.key === settings.style) ?? STYLES[0];
  const activeCaption = CAPTION_STYLES.find((c) => c.key === settings.captionStyle) ?? CAPTION_STYLES[0];
  const previewWords = activeCaption.upper ? ["FRAME", "BY", "FRAME"] : ["Frame", "by", "frame"];
  const monitorAspectClass =
    settings.aspect === "16:9"
      ? "aspect-video w-full"
      : settings.aspect === "1:1"
      ? "aspect-square w-full max-w-[320px]"
      : "aspect-[9/16] w-[220px] sm:w-[240px]";

  return (
    <div className="mx-auto max-w-[1440px] px-6 pb-16 pt-20 md:px-8 md:pt-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-primary md:text-[28px]">New video</h1>
          <p className="mt-1 text-sm text-secondary">
            Assemble a short from a script or cut clips from a YouTube URL
          </p>
        </div>
        {health && (
          <div className="flex items-center gap-4 font-mono text-xs text-muted tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${health.fluxclipCli ? "bg-positive" : "bg-negative"}`} />
              CLI
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${health.fluxclipMcp ? "bg-positive" : "bg-negative"}`} />
              MCP
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${health.ffmpeg ? "bg-positive" : "bg-negative"}`} />
              FFmpeg
            </span>
          </div>
        )}
      </header>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !busy) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
          className="space-y-6 lg:col-span-7"
        >
          {/* Source Input */}
          <section className="rounded-[16px] border border-line bg-card p-5">
            <div className="mb-5 flex flex-wrap gap-2">
              {[
                { key: "prompt" as const, label: "Script or topic", icon: Type },
                { key: "youtube" as const, label: "YouTube URL", icon: Link2 },
                { key: "upload" as const, label: "Upload file", icon: Upload },
              ].map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setMode(key);
                    setError("");
                  }}
                  className={`chip ${mode === key ? "chip-on" : ""}`}
                >
                  <Icon size={16} strokeWidth={1.5} />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <div>
                <label className="label" htmlFor="job-title">Title or hook</label>
                <input
                  id="job-title"
                  className="input"
                  placeholder="Optional title shown in the opening hook"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              {mode === "prompt" && (
                <div>
                  <label className="label" htmlFor="topic-input">Topic or narration script</label>
                  <textarea
                    id="topic-input"
                    rows={4}
                    className="input resize-y"
                    placeholder="Enter a topic or paste your spoken script"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                  />
                </div>
              )}

              {mode === "youtube" && (
                <>
                  <div>
                    <label className="label" htmlFor="yt-input">Video URL</label>
                    <input
                      id="yt-input"
                      className="input font-mono text-[13px]"
                      placeholder="https://www.youtube.com/watch?v="
                      value={source}
                      onChange={(e) => setSource(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="clip-prompt">Clip focus</label>
                    <input
                      id="clip-prompt"
                      className="input"
                      placeholder="Optional guidance, e.g. focus on actionable tips"
                      value={settings.prompt || ""}
                      onChange={(e) => set("prompt", e.target.value)}
                    />
                  </div>
                </>
              )}

              {mode === "upload" && (
                <div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="video/*,.mkv"
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-line bg-panel px-6 py-8 text-sm text-secondary transition-colors hover:border-white/25 hover:text-primary"
                  >
                    <Upload size={18} strokeWidth={1.5} className="text-muted" />
                    <span>{file ? file.name : "Choose MP4, MOV, MKV, or WEBM"}</span>
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Timing, Format & Style */}
          <section className="grid gap-5 rounded-[16px] border border-line bg-card p-5 sm:grid-cols-2">
            <div>
              <span className="label">Duration</span>
              <div className="flex flex-wrap gap-2">
                {DURATIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => set("duration", d)}
                    className={`chip font-mono tabular-nums ${settings.duration === d ? "chip-on" : ""}`}
                  >
                    {d}s
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="label">Aspect ratio</span>
              <div className="flex flex-wrap gap-2">
                {ASPECTS.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => set("aspect", a.key)}
                    className={`chip ${settings.aspect === a.key ? "chip-on" : ""}`}
                  >
                    <span className="font-mono tabular-nums">{a.label}</span>
                    <span className="text-xs text-muted">{a.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {mode !== "prompt" && (
              <div className="sm:col-span-2">
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-[13px] font-medium text-secondary" htmlFor="num-clips">
                    Clips to extract
                  </label>
                  <span className="font-mono text-xs text-primary tabular-nums">{settings.numClips}</span>
                </div>
                <input
                  id="num-clips"
                  type="range"
                  min={1}
                  max={10}
                  value={settings.numClips}
                  onChange={(e) => set("numClips", Number(e.target.value))}
                  className="w-full accent-[#e5a93c]"
                />
              </div>
            )}

            {mode === "prompt" && (
              <div className="sm:col-span-2">
                <span className="label">Visual style</span>
                <div className="flex flex-wrap gap-2">
                  {STYLES.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => set("style", s.key)}
                      className={`chip ${settings.style === s.key ? "chip-on" : ""}`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="label" htmlFor="voice-select">Voice</label>
              <select
                id="voice-select"
                className="input"
                value={settings.voice}
                onChange={(e) => set("voice", e.target.value)}
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label" htmlFor="lang-select">Language</label>
              <select
                id="lang-select"
                className="input"
                value={settings.language}
                onChange={(e) => set("language", e.target.value)}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <span className="label">Caption style</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {CAPTION_STYLES.map((c) => {
                  const words = c.upper ? ["THIS", "IS", "IT"] : ["This", "is", "it"];
                  const selected = settings.captionStyle === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => set("captionStyle", c.key)}
                      className={`flex flex-col items-center gap-2 rounded-[10px] border p-2 transition-[border-color,background-color] duration-150 ${
                        selected
                          ? "border-accent/60 bg-raised"
                          : "border-line bg-panel hover:border-white/20"
                      }`}
                    >
                      <span className="grid h-10 w-full place-items-center rounded-[6px] bg-[#101012] text-[11px] font-semibold">
                        {c.key === "none" ? (
                          <span className="text-muted">None</span>
                        ) : (
                          <span>
                            {words.map((w, i) => (
                              <span key={w} style={{ color: i === 1 ? c.hi : "#ededed" }}>
                                {w}{" "}
                              </span>
                            ))}
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-secondary">{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {mode !== "prompt" && (
              <div>
                <span className="label">Framing</span>
                <div className="flex flex-wrap gap-2">
                  {LAYOUTS.map((l) => (
                    <button
                      key={l.key}
                      type="button"
                      onClick={() => set("layout", l.key)}
                      className={`chip ${(settings.layout ?? "auto") === l.key ? "chip-on" : ""}`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <span className="label">Words per caption</span>
              <div className="flex flex-wrap gap-2">
                {WORD_COUNTS.map((wc) => (
                  <button
                    key={wc}
                    type="button"
                    onClick={() => set("wordsPerCaption", wc)}
                    className={`chip font-mono tabular-nums ${(settings.wordsPerCaption ?? 3) === wc ? "chip-on" : ""}`}
                  >
                    {wc}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => set("backgroundMusic", !settings.backgroundMusic)}
                className={`chip ${settings.backgroundMusic ? "chip-on" : ""}`}
              >
                <Music size={16} strokeWidth={1.5} />
                <span>Background music</span>
                <span className="font-mono text-xs text-muted">{settings.backgroundMusic ? "On" : "Off"}</span>
              </button>
              <button
                type="button"
                onClick={() => set("headline", !settings.headline)}
                className={`chip ${settings.headline ? "chip-on" : ""}`}
              >
                <span>Opening headline box</span>
                <span className="font-mono text-xs text-muted">{settings.headline ? "On" : "Off"}</span>
              </button>
            </div>
          </section>

          {error && (
            <div className="rounded-[10px] border border-negative/40 bg-negative/10 px-4 py-3 text-sm text-[#f5b7b9]">
              {error}
            </div>
          )}

          <FlowButton
            type="submit"
            disabled={busy}
            text={busy ? "Starting job" : "Render video"}
            variant="primary"
            className="w-full"
          />
        </form>

        {/* Right Column: Live NLE Frame Monitor */}
        <aside className="rounded-[16px] border border-line bg-panel p-5 lg:sticky lg:top-8 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-[13px] font-medium text-secondary">Frame preview</span>
            <span className="font-mono text-xs text-muted tabular-nums">
              {settings.aspect} · 00:00 / {fmtTimecode(settings.duration)}
            </span>
          </div>

          <div className="grid min-h-[420px] place-items-center rounded-[12px] border border-line bg-[#0a0a0b] p-6">
            <div
              className={`relative flex flex-col justify-between overflow-hidden rounded-[10px] border border-white/10 p-4 transition-[aspect-ratio] duration-300 ${monitorAspectClass}`}
              style={{ background: activeStyle.bg }}
            >
              {/* Safe-zone corner guides */}
              <div className="flex items-center justify-between font-mono text-[10px] text-white/40 tabular-nums">
                <span>REC</span>
                <span>{settings.aspect}</span>
              </div>

              {/* Opening headline box preview */}
              <div className="my-auto flex flex-col items-center gap-3 text-center">
                {settings.headline && (
                  <div className="max-w-[90%] rounded-[6px] bg-[#ededed] px-2.5 py-1.5 text-xs font-semibold leading-snug text-[#141415]">
                    {title.trim() || "Opening hook headline"}
                  </div>
                )}
              </div>

              {/* Animated caption preview */}
              <div className="pb-3 text-center">
                {activeCaption.key !== "none" && (
                  <span
                    className={`inline-block text-sm font-semibold tracking-tight ${
                      activeCaption.key === "boxed" ? "rounded bg-black/80 px-2 py-0.5" : ""
                    }`}
                    style={{ textShadow: activeCaption.key === "boxed" ? undefined : "0 1px 4px rgba(0,0,0,0.9)" }}
                  >
                    {previewWords.map((w, i) => (
                      <span key={`${w}-${i}`} style={{ color: i === 1 ? activeCaption.hi : "#ededed" }}>
                        {w}{" "}
                      </span>
                    ))}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Timeline scrub bar */}
          <div className="mt-4 space-y-2">
            <div className="relative h-1.5 overflow-hidden rounded-[4px] bg-card">
              <div className="h-full w-1/3 bg-accent" />
            </div>
            <div className="flex items-center justify-between font-mono text-[11px] text-muted tabular-nums">
              <span>{activeStyle.label}</span>
              <span>{settings.backgroundMusic ? "Audio + bed" : "Voice only"}</span>
            </div>
          </div>
        </aside>
      </div>

      {recent.length > 0 && (
        <section className="mt-12 border-t border-line pt-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-medium text-primary">Recent renders</h2>
            <Link href="/projects" className="text-sm text-secondary transition-colors hover:text-primary">
              All videos
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recent.map((j) => (
              <Link
                key={j.id}
                href={`/projects/${j.id}`}
                className="group overflow-hidden rounded-[12px] border border-line bg-card transition-colors hover:border-white/20"
              >
                <div className="relative aspect-video bg-panel">
                  {j.clips[0]?.thumbnailUrl ? (
                    <img src={j.clips[0].thumbnailUrl} alt={j.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-muted">
                      <Film size={20} strokeWidth={1.5} />
                    </div>
                  )}
                </div>
                <div className="p-3.5">
                  <p className="truncate text-sm font-medium text-primary group-hover:text-accent">{j.title}</p>
                  <p className="mt-1 font-mono text-xs text-muted tabular-nums">
                    {j.status} · {j.settings.aspect} · {j.settings.duration}s
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="p-10 text-sm text-muted">Loading studio</div>}>
      <NewVideoInner />
    </Suspense>
  );
}
