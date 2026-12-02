"use client";

import Link from "next/link";
import { BookOpen, Clapperboard, Film, Video } from "lucide-react";
import { FlowButton } from "@/components/ui/flow-button";

const TEMPLATES = [
  {
    id: "tech-hook",
    name: "Tech hook",
    desc: "30s vertical cut with Neon captions and Cinematic 3D backdrop",
    badge: "9:16 · 30s",
    icon: Clapperboard,
    params: "mode=prompt&duration=30&aspect=9:16&style=cinematic_3d&captionStyle=neon&topic=Why+AI+agents+are+changing+how+software+is+built",
  },
  {
    id: "doc-mystery",
    name: "Documentary cut",
    desc: "45s warm-graphite documentary look with Karaoke captions",
    badge: "9:16 · 45s",
    icon: Film,
    params: "mode=prompt&duration=45&aspect=9:16&style=documentary&captionStyle=opus&topic=The+hidden+history+behind+the+first+computer+bug",
  },
  {
    id: "edu-explainer",
    name: "Educational explainer",
    desc: "60s structured breakdown with Bold captions",
    badge: "9:16 · 60s",
    icon: BookOpen,
    params: "mode=prompt&duration=60&aspect=9:16&style=educational&captionStyle=bold&topic=Three+mental+models+that+make+complex+decisions+simple",
  },
  {
    id: "quick-reel",
    name: "15s punchy reel",
    desc: "Short 15s hook for Reels with Minimal subtitles",
    badge: "9:16 · 15s",
    icon: Clapperboard,
    params: "mode=prompt&duration=15&aspect=9:16&style=animation&captionStyle=minimal&topic=One+habit+that+saves+you+five+hours+every+week",
  },
  {
    id: "square-post",
    name: "Square feed cut",
    desc: "1:1 square format with Realistic grading and Boxed captions",
    badge: "1:1 · 30s",
    icon: Film,
    params: "mode=prompt&duration=30&aspect=1:1&style=realistic&captionStyle=boxed&topic=How+small+consistent+improvements+compound+over+a+year",
  },
  {
    id: "yt-clipper",
    name: "YouTube podcast clipper",
    desc: "Extract 3 vertical 45s cuts from a public YouTube video",
    badge: "YouTube · 3 clips",
    icon: Video,
    params: "mode=youtube&duration=45&aspect=9:16&captionStyle=opus&numClips=3",
  },
];

export default function TemplatesPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-6 pb-16 pt-20 md:px-8 md:pt-8">
      <header className="mb-8 border-b border-line pb-5">
        <h1 className="text-2xl font-medium tracking-tight text-primary md:text-[28px]">Templates</h1>
        <p className="mt-1 text-sm text-secondary">Pre-configured formats for Shorts, Reels, and square posts</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TEMPLATES.map((t) => {
          const Icon = t.icon;
          return (
            <div
              key={t.id}
              className="flex flex-col justify-between rounded-[14px] border border-line bg-card p-5 transition-colors hover:border-white/20"
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="grid h-9 w-9 place-items-center rounded-[8px] bg-raised text-secondary ring-1 ring-white/10">
                    <Icon size={16} strokeWidth={1.5} />
                  </span>
                  <span className="font-mono text-xs text-muted tabular-nums">{t.badge}</span>
                </div>
                <h2 className="text-base font-medium text-primary">{t.name}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-secondary">{t.desc}</p>
              </div>
              <FlowButton text="Use template" href={`/?${t.params}`} variant="ghost" className="mt-6 w-full" />
            </div>
          );
        })}
      </div>
    </div>
  );
}
