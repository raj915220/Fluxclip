"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { FlowButton } from "@/components/ui/flow-button";
import {
  AspectRatio,
  CaptionStyle,
  GeneratedClip,
  JobRecord,
  JobStage,
  studioApi,
} from "@/lib/studio-client";

const STAGES: { key: JobStage; label: string }[] = [
  { key: "downloading", label: "Preparing" },
  { key: "transcribing", label: "Transcribing" },
  { key: "analyzing", label: "Highlights" },
  { key: "rendering", label: "Rendering" },
  { key: "completed", label: "Completed" },
];

const CAPTION_OPTIONS: CaptionStyle[] = ["opus", "neon", "bold", "minimal", "fire", "boxed", "none"];
const ASPECT_OPTIONS: AspectRatio[] = ["9:16", "1:1", "4:5", "16:9"];

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<JobRecord | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editStart, setEditStart] = useState(0);
  const [editEnd, setEditEnd] = useState(30);
  const [editCaption, setEditCaption] = useState<CaptionStyle>("opus");
  const [editAspect, setEditAspect] = useState<AspectRatio>("9:16");
  const [editHeadline, setEditHeadline] = useState(true);
  const [renderingId, setRenderingId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2400);
  };

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const j = await studioApi.getJob(id);
        if (!alive) return;
        setJob(j);
        setError("");
        if (j.status === "queued" || j.status === "processing") {
          timer = setTimeout(load, 1500);
        }
      } catch (e) {
        if (alive) setError((e as Error).message);
      }
    };
    load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [id]);

  function openEditor(c: GeneratedClip) {
    if (editingId === c.id) {
      setEditingId(null);
      return;
    }
    setEditingId(c.id);
    setEditTitle(c.title);
    setEditStart(c.start);
    setEditEnd(c.end);
    setEditCaption(c.captionStyle ?? job?.settings.captionStyle ?? "opus");
    setEditAspect(c.aspect ?? job?.settings.aspect ?? "9:16");
    setEditHeadline(job?.settings.headline ?? true);
  }

  async function handleReRender(clipId: string) {
    if (!job) return;
    setRenderingId(clipId);
    try {
      const updated = await studioApi.reRenderClip(job.id, clipId, {
        title: editTitle,
        start: editStart,
        end: editEnd,
        captionStyle: editCaption,
        aspect: editAspect,
        headline: editHeadline,
      });
      setJob(updated);
      setEditingId(null);
      showToast("Clip re-rendered");
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setRenderingId(null);
    }
  }

  async function copyText(text: string, label: string) {
    await navigator.clipboard.writeText(text);
    showToast(`${label} copied`);
  }

  async function handleYoutubeUpload(c: GeneratedClip, desc: string, tags: string) {
    const payload = `Title: ${c.title}\n\n${desc}\n\n${tags}`;
    await navigator.clipboard.writeText(payload).catch(() => {});
    showToast("Description & tags copied — opening YouTube Upload");
    window.open("https://www.youtube.com/upload", "_blank", "noopener,noreferrer");
  }

  async function handleRetry() {
    const updated = await studioApi.retryJob(id);
    setJob(updated);
  }

  async function handleDelete() {
    await studioApi.deleteJob(id);
    router.push("/projects");
  }

  if (error && !job) {
    return (
      <div className="mx-auto max-w-3xl px-6 pt-24">
        <div className="rounded-[10px] border border-negative/40 bg-negative/10 p-4 text-sm text-[#f5b7b9]">
          {error}
        </div>
      </div>
    );
  }

  if (!job) {
    return <div className="p-10 text-sm text-muted">Loading project</div>;
  }

  const stageIdx = STAGES.findIndex((s) => s.key === job.stage);

  return (
    <div className="mx-auto max-w-[1440px] px-6 pb-16 pt-20 md:px-8 md:pt-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <div>
          <Link href="/projects" className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted hover:text-primary">
            <ArrowLeft size={14} strokeWidth={1.5} /> My videos
          </Link>
          <h1 className="text-2xl font-medium tracking-tight text-primary">{job.title}</h1>
          <p className="mt-1 font-mono text-xs text-muted tabular-nums">
            {job.mode} · {job.settings.aspect} · {job.settings.captionStyle}
          </p>
        </div>
        <button onClick={handleDelete} className="btn-danger">
          <Trash2 size={16} strokeWidth={1.5} /> Delete
        </button>
      </header>

      {job.status !== "completed" && (
        <section className="mb-8 rounded-[16px] border border-line bg-card p-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-medium text-primary">
              {job.status === "failed" ? "Generation failed" : "Processing video"}
            </h2>
            {job.status !== "failed" && (
              <span className="font-mono text-xl font-medium text-accent tabular-nums">{job.progress}%</span>
            )}
          </div>
          <p className="mb-4 text-sm text-secondary">{job.message}</p>

          {job.status !== "failed" && (
            <div className="mb-6 h-1.5 overflow-hidden rounded-[4px] bg-panel">
              <div
                className="h-full bg-accent transition-[width] duration-300"
                style={{ width: `${Math.max(4, job.progress)}%` }}
              />
            </div>
          )}

          <ol className="grid gap-2.5 sm:grid-cols-5">
            {STAGES.map((s, i) => {
              const done = job.status === "completed" || (stageIdx > i && job.status !== "failed");
              const active = i === stageIdx && job.status === "processing";
              const errored = job.status === "failed" && i === Math.max(0, stageIdx);
              return (
                <li
                  key={s.key}
                  className={`flex items-center gap-2.5 rounded-[10px] border p-3 text-xs font-medium ${
                    errored
                      ? "border-negative/50 bg-negative/10 text-[#f5b7b9]"
                      : done
                      ? "border-white/15 bg-raised text-primary"
                      : active
                      ? "border-accent/50 bg-raised text-primary"
                      : "border-line bg-panel text-muted"
                  }`}
                >
                  <span className="shrink-0">
                    {errored ? (
                      <AlertTriangle size={15} strokeWidth={1.5} className="text-negative" />
                    ) : done ? (
                      <Check size={15} strokeWidth={1.5} className="text-positive" />
                    ) : active ? (
                      <Loader2 size={15} strokeWidth={1.5} className="animate-spin text-accent" />
                    ) : (
                      <span className="font-mono tabular-nums">{i + 1}.</span>
                    )}
                  </span>
                  <span>{s.label}</span>
                </li>
              );
            })}
          </ol>

          {job.status === "failed" && (
            <div className="mt-6 space-y-3">
              {job.troubleshooting && (
                <div className="rounded-[10px] border border-accent/35 bg-accent/10 p-3.5 text-sm text-primary">
                  <span className="font-medium text-accent">Fix:</span> {job.troubleshooting}
                </div>
              )}
              {job.error && (
                <pre className="max-h-44 overflow-auto whitespace-pre-wrap rounded-[10px] bg-panel p-3.5 font-mono text-xs text-[#f5b7b9]">
                  {job.error}
                </pre>
              )}
              <FlowButton text="Retry" onClick={handleRetry} variant="primary" />
            </div>
          )}
        </section>
      )}

      {job.clips.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2">
          {job.clips.map((c) => {
            const isEditing = editingId === c.id;
            const isRendering = renderingId === c.id;
            return (
              <div key={c.id} className="overflow-hidden rounded-[16px] border border-line bg-card">
                <div className="bg-[#0a0a0b]">
                  <video
                    key={c.videoUrl}
                    src={c.videoUrl}
                    poster={c.thumbnailUrl}
                    controls
                    playsInline
                    className="mx-auto max-h-[460px] w-full object-contain"
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-medium text-primary">{c.title}</h3>
                      <p className="mt-1 font-mono text-xs text-muted tabular-nums">
                        {c.start}s – {c.end}s ({c.duration}s) · {c.aspect ?? job.settings.aspect} ·{" "}
                        {c.captionStyle ?? job.settings.captionStyle}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {typeof c.score === "number" && (
                        <span className="rounded-[4px] border border-line bg-raised px-2 py-0.5 font-mono text-xs text-accent tabular-nums">
                          {c.score}/100
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditor(c)}
                        className={`btn-ghost px-2.5 py-1.5 text-xs ${isEditing ? "border-accent/60 text-accent" : ""}`}
                      >
                        <SlidersHorizontal size={14} strokeWidth={1.5} /> Edit
                      </button>
                    </div>
                  </div>

                  {/* Inline Clip Editor */}
                  {isEditing && (
                    <div className="mt-4 space-y-3 rounded-[12px] border border-line bg-panel p-4">
                      <div>
                        <label className="label">Clip title</label>
                        <input
                          className="input"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="label">Start (s)</label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditStart(Math.max(0, Number((editStart - 1).toFixed(1))))}
                              className="btn-ghost px-2 py-1.5 font-mono text-xs"
                            >
                              -1s
                            </button>
                            <input
                              type="number"
                              step="0.5"
                              className="input font-mono text-xs tabular-nums"
                              value={editStart}
                              onChange={(e) => setEditStart(Number(e.target.value))}
                            />
                            <button
                              type="button"
                              onClick={() => setEditStart(Number((editStart + 1).toFixed(1)))}
                              className="btn-ghost px-2 py-1.5 font-mono text-xs"
                            >
                              +1s
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="label">End (s)</label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditEnd(Math.max(editStart + 2, Number((editEnd - 1).toFixed(1))))}
                              className="btn-ghost px-2 py-1.5 font-mono text-xs"
                            >
                              -1s
                            </button>
                            <input
                              type="number"
                              step="0.5"
                              className="input font-mono text-xs tabular-nums"
                              value={editEnd}
                              onChange={(e) => setEditEnd(Number(e.target.value))}
                            />
                            <button
                              type="button"
                              onClick={() => setEditEnd(Number((editEnd + 1).toFixed(1)))}
                              className="btn-ghost px-2 py-1.5 font-mono text-xs"
                            >
                              +1s
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="label">Caption style</label>
                          <select
                            className="input text-xs"
                            value={editCaption}
                            onChange={(e) => setEditCaption(e.target.value as CaptionStyle)}
                          >
                            {CAPTION_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="label">Aspect ratio</label>
                          <select
                            className="input text-xs"
                            value={editAspect}
                            onChange={(e) => setEditAspect(e.target.value as AspectRatio)}
                          >
                            {ASPECT_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setEditHeadline(!editHeadline)}
                          className={`chip text-xs ${editHeadline ? "chip-on" : ""}`}
                        >
                          Headline box: {editHeadline ? "On" : "Off"}
                        </button>
                        <FlowButton
                          disabled={isRendering}
                          onClick={() => handleReRender(c.id)}
                          text={isRendering ? "Re-rendering" : "Re-render clip"}
                          variant="primary"
                          className="py-2 px-6 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {c.transcript && (
                    <p className="mt-4 line-clamp-4 rounded-[10px] border border-line bg-panel p-3.5 text-xs leading-relaxed text-secondary">
                      {c.transcript}
                    </p>
                  )}

                  {/* Auto-generated YouTube Description & Hashtags */}
                  {(() => {
                    const tagsArr = c.hashtags?.length
                      ? c.hashtags
                      : [
                          (c.aspect ?? job.settings.aspect) === "9:16" ? "#Shorts" : "#Video",
                          "#YouTubeShorts",
                          "#Reels",
                        ];
                    const tagsStr = tagsArr.join(" ");
                    const autoDesc =
                      c.description ||
                      `${c.title}\n\n${(c.transcript || "").slice(0, 180)}\n\n${tagsStr}`;
                    return (
                      <div className="mt-4 rounded-[12px] border border-line bg-panel p-3.5">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-medium text-secondary">YouTube description &amp; tags</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copyText(autoDesc, "Description")}
                              className="rounded-[6px] px-2 py-1 text-[11px] text-muted hover:bg-raised hover:text-primary"
                            >
                              <Copy size={12} strokeWidth={1.5} className="mr-1 inline" />
                              Copy desc
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(tagsStr, "Hashtags")}
                              className="rounded-[6px] px-2 py-1 text-[11px] text-muted hover:bg-raised hover:text-primary"
                            >
                              <Copy size={12} strokeWidth={1.5} className="mr-1 inline" />
                              Copy #tags
                            </button>
                          </div>
                        </div>
                        <p className="line-clamp-3 whitespace-pre-line text-xs text-muted">{autoDesc}</p>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {tagsArr.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-[4px] border border-line bg-card px-2 py-0.5 font-mono text-[11px] text-accent"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                        <div className="mt-3">
                          <FlowButton
                            onClick={() => handleYoutubeUpload(c, autoDesc, tagsStr)}
                            text="Upload to YouTube"
                            variant="ghost"
                            className="w-full py-2.5 text-xs"
                          />
                        </div>
                      </div>
                    );
                  })()}

                  <div className="mt-4 flex flex-wrap gap-2">
                    <a href={c.downloadUrl} download={c.filename} className="btn-primary flex-1">
                      <Download size={16} strokeWidth={1.5} /> Download MP4
                    </a>
                    {c.srtUrl && (
                      <a href={c.srtUrl} download={c.srtFilename} className="btn-ghost">
                        <FileText size={16} strokeWidth={1.5} /> SRT
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {job.logs.length > 0 && (
        <details className="mt-8 rounded-[12px] border border-line bg-card p-4">
          <summary className="cursor-pointer text-xs font-medium text-secondary">
            Process logs ({job.logs.length})
          </summary>
          <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap rounded-[8px] bg-panel p-3.5 font-mono text-[11px] text-muted">
            {job.logs.join("\n")}
          </pre>
        </details>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-[8px] border border-white/15 bg-raised px-3.5 py-2 text-xs font-medium text-primary shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
