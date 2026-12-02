"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Film, Search, Trash2 } from "lucide-react";
import { FlowButton } from "@/components/ui/flow-button";
import { JobRecord, StudioStats, studioApi } from "@/lib/studio-client";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "processing", label: "In progress" },
  { key: "completed", label: "Completed" },
  { key: "failed", label: "Failed" },
] as const;

function fmtBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function MyVideosPage() {
  const [jobs, setJobs] = useState<JobRecord[] | null>(null);
  const [stats, setStats] = useState<StudioStats | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");

  const load = async () => {
    try {
      const res = await studioApi.listJobsWithStats();
      setJobs(res.jobs);
      setStats(res.stats);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 2500);
    return () => clearInterval(timer);
  }, []);

  const shown = useMemo(() => {
    return (jobs ?? []).filter((j) => {
      const okStatus =
        filter === "all" ||
        (filter === "processing" ? j.status === "queued" || j.status === "processing" : j.status === filter);
      const hay = `${j.title} ${j.source}`.toLowerCase();
      return okStatus && (!q || hay.includes(q.toLowerCase()));
    });
  }, [jobs, filter, q]);

  return (
    <div className="mx-auto max-w-[1440px] px-6 pb-16 pt-20 md:px-8 md:pt-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-primary md:text-[28px]">My videos</h1>
          <p className="mt-1 text-sm text-secondary">Preview, trim, re-render, and download cuts</p>
        </div>
        <div className="flex items-center gap-2">
          {stats && stats.failed > 0 && (
            <button
              onClick={() => studioApi.clearFailedJobs().then(load)}
              className="btn-ghost text-xs"
            >
              Clear failed ({stats.failed})
            </button>
          )}
          <FlowButton text="New video" href="/" variant="primary" className="py-2.5 px-6" />
        </div>
      </header>

      {stats && (
        <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Total jobs", value: String(stats.totalJobs) },
            { label: "Clips rendered", value: String(stats.totalClips) },
            { label: "Completed", value: String(stats.completed) },
            { label: "Storage used", value: fmtBytes(stats.diskBytes) },
          ].map((item) => (
            <div key={item.label} className="rounded-[12px] border border-line bg-card p-4">
              <p className="text-xs text-muted">{item.label}</p>
              <p className="mt-1.5 font-mono text-2xl font-medium text-primary tabular-nums">{item.value}</p>
            </div>
          ))}
        </section>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search size={16} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            className="input pl-9"
            placeholder="Search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={`chip ${filter === f.key ? "chip-on" : ""}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-[10px] border border-negative/40 bg-negative/10 p-4 text-sm text-[#f5b7b9]">
          {error}
        </div>
      )}

      {jobs === null ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[4/3] rounded-[12px] bg-card" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-[16px] border border-dashed border-line p-12 text-center">
          <p className="text-base font-medium text-primary">No videos yet</p>
          <p className="mt-1 text-sm text-secondary">Create a video from a script or YouTube URL</p>
          <div className="mt-5">
            <FlowButton text="New video" href="/" variant="primary" />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((j) => (
            <div
              key={j.id}
              className="group flex flex-col overflow-hidden rounded-[12px] border border-line bg-card transition-colors hover:border-white/20"
            >
              <Link href={`/projects/${j.id}`} className="relative aspect-video bg-panel">
                {j.clips[0]?.thumbnailUrl ? (
                  <img src={j.clips[0].thumbnailUrl} alt={j.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full w-full place-items-center text-muted">
                    <Film size={20} strokeWidth={1.5} />
                  </div>
                )}
                <span className="absolute right-2.5 top-2.5 rounded-[4px] bg-[#0f0f10]/85 px-2 py-0.5 font-mono text-[11px] capitalize text-primary ring-1 ring-white/10">
                  {j.status}
                </span>
              </Link>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <Link
                    href={`/projects/${j.id}`}
                    className="line-clamp-1 text-sm font-medium text-primary transition-colors group-hover:text-accent"
                  >
                    {j.title}
                  </Link>
                  <p className="mt-1 font-mono text-xs text-muted tabular-nums">
                    {j.settings.aspect} · {j.settings.duration}s · {j.clips.length} clip{j.clips.length === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                  <Link href={`/projects/${j.id}`} className="text-xs font-medium text-secondary hover:text-primary">
                    Open
                  </Link>
                  <button
                    onClick={() => studioApi.deleteJob(j.id).then(load)}
                    className="rounded-[6px] p-1 text-muted transition-colors hover:bg-negative/15 hover:text-negative"
                    aria-label="Delete"
                  >
                    <Trash2 size={15} strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
