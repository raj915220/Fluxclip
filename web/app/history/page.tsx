"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, Check, Clock, ExternalLink, Loader2, RotateCw, Trash2 } from "lucide-react";
import { FlowButton } from "@/components/ui/flow-button";
import { JobRecord, studioApi } from "@/lib/studio-client";

export default function HistoryPage() {
  const [jobs, setJobs] = useState<JobRecord[] | null>(null);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const list = await studioApi.listJobs();
      setJobs(list);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, []);

  async function handleRetry(id: string) {
    await studioApi.retryJob(id);
    load();
  }

  async function handleDelete(id: string) {
    await studioApi.deleteJob(id);
    load();
  }

  return (
    <div className="mx-auto max-w-[1440px] px-6 pb-16 pt-20 md:px-8 md:pt-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-primary md:text-[28px]">History</h1>
          <p className="mt-1 text-sm text-secondary">Render log and job status</p>
        </div>
        <FlowButton text="New video" href="/" variant="primary" className="py-2.5 px-6" />
      </header>

      {error && (
        <div className="mb-4 rounded-[10px] border border-negative/40 bg-negative/10 p-4 text-sm text-[#f5b7b9]">
          {error}
        </div>
      )}

      {!jobs ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-14 rounded-[10px] bg-card" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-[16px] border border-dashed border-line p-12 text-center">
          <p className="text-base font-medium text-primary">No renders yet</p>
          <p className="mt-1 text-sm text-secondary">Create a video or clip a YouTube URL to see it here</p>
          <Link href="/" className="btn-primary mt-5">
            New video
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[12px] border border-line bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs font-medium text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Mode</th>
                <th className="px-4 py-3 font-medium">Format</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {jobs.map((j) => (
                <tr key={j.id} className="transition-colors hover:bg-raised/40">
                  <td className="px-4 py-3.5">
                    <Link href={`/projects/${j.id}`} className="font-medium text-primary hover:text-accent">
                      {j.title}
                    </Link>
                    <p className="max-w-xs truncate font-mono text-xs text-muted">{j.source}</p>
                  </td>
                  <td className="px-4 py-3.5 capitalize text-secondary">{j.mode}</td>
                  <td className="px-4 py-3.5 font-mono text-xs text-secondary tabular-nums">
                    {j.settings.aspect} · {j.settings.duration}s · {j.settings.captionStyle}
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    {j.status === "completed" ? (
                      <span className="inline-flex items-center gap-1.5 text-positive">
                        <Check size={14} strokeWidth={1.5} />
                        <span className="tabular-nums">Completed ({j.clips.length})</span>
                      </span>
                    ) : j.status === "failed" ? (
                      <span className="inline-flex items-center gap-1.5 text-negative">
                        <AlertTriangle size={14} strokeWidth={1.5} />
                        <span>Failed</span>
                      </span>
                    ) : j.status === "processing" ? (
                      <span className="inline-flex items-center gap-1.5 text-accent">
                        <Loader2 size={14} strokeWidth={1.5} className="animate-spin" />
                        <span className="tabular-nums">{j.stage} ({j.progress}%)</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-muted">
                        <Clock size={14} strokeWidth={1.5} />
                        <span>Queued</span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-muted tabular-nums">
                    {new Date(j.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Link href={`/projects/${j.id}`} className="btn-ghost px-2.5 py-1.5 text-xs">
                        <ExternalLink size={14} strokeWidth={1.5} /> Open
                      </Link>
                      {j.status === "failed" && (
                        <button onClick={() => handleRetry(j.id)} className="btn-ghost px-2.5 py-1.5 text-xs">
                          <RotateCw size={14} strokeWidth={1.5} />
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(j.id)}
                        className="btn-danger px-2.5 py-1.5 text-xs"
                        aria-label="Delete job"
                      >
                        <Trash2 size={14} strokeWidth={1.5} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
