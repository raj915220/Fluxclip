"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, CheckCircle2, Cpu, FileText, Globe, Mic, MonitorPlay, Scissors, Upload, Video, Zap } from "lucide-react";
import Nexa from "@/components/ui/nexa-canvas-hero";
import { FlowButton } from "@/components/ui/flow-button";
import HalftoneWordmarkFooter from "@/components/ui/halftone-wordmark-footer";
import { loadSiteTheme, type SiteTheme } from "@/lib/theme";

const TEMPLATES = [
  {
    name: "Tech Review",
    meta: "9:16 · 30s",
    caption: "NEON",
    icon: MonitorPlay,
    href: "/?mode=prompt&duration=30&aspect=9:16&style=cinematic_3d&captionStyle=neon",
  },
  {
    name: "News Style",
    meta: "9:16 · 45s",
    caption: "BOLD",
    icon: Globe,
    href: "/?mode=prompt&duration=45&aspect=9:16&style=documentary&captionStyle=bold",
  },
  {
    name: "Podcast Clips",
    meta: "9:16 · 3 clips",
    caption: "KARAOKE",
    icon: Mic,
    href: "/?mode=youtube&duration=45&aspect=9:16&captionStyle=opus&numClips=3",
  },
  {
    name: "YouTube Shorts",
    meta: "9:16 · 30s",
    caption: "KARAOKE",
    icon: Video,
    href: "/?mode=youtube&duration=30&aspect=9:16&captionStyle=opus&numClips=3",
  },
  {
    name: "Motivation",
    meta: "9:16 · 30s",
    caption: "OPUS",
    icon: Zap,
    href: "/?mode=prompt&duration=30&aspect=9:16&style=realistic&captionStyle=opus",
  },
];

const WORKFLOW_STEPS = [
  {
    num: "01",
    step: "Upload",
    icon: Upload,
    desc: "Paste a YouTube link, upload MP4/MOV/MKV, or enter a topic script.",
    detail: "Supports public YouTube URLs, local video files, or text-to-short prompts.",
    badge: "Input ready",
    meta: "MP4 · MOV · YouTube · Script",
  },
  {
    num: "02",
    step: "Process",
    icon: Cpu,
    desc: "Transcribe with Whisper, track active speakers, and rank viral moments.",
    detail: "Word-level timestamps + mouth-motion framing keep the speaker centered.",
    badge: "Whisper + Tracking",
    meta: "92 score · 00:14 – 00:44",
  },
  {
    num: "03",
    step: "Export",
    icon: Scissors,
    desc: "Render vertical clips with animated captions, description & #tags.",
    detail: "Outputs H.264 MP4, SRT subtitles, and one-click YouTube upload metadata.",
    badge: "Ready to post",
    meta: "01_short.mp4 · .srt · #Shorts",
  },
] as const;

export default function LandingPage() {
  const [activeStep, setActiveStep] = useState(0);
  const [accentColor, setAccentColor] = useState("#e5a93c");

  useEffect(() => {
    const saved = loadSiteTheme();
    if (saved?.accent) setAccentColor(saved.accent);

    const onTheme = (e: Event) => {
      const detail = (e as CustomEvent<SiteTheme>).detail;
      if (detail?.accent) setAccentColor(detail.accent);
    };
    window.addEventListener("fluxclip:theme", onTheme);
    return () => window.removeEventListener("fluxclip:theme", onTheme);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % WORKFLOW_STEPS.length);
    }, 3600);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="min-h-screen bg-[#141415] text-[#ededed]">
      <Nexa
        brand={{ mark: "FC", name: "FluxClip", href: "/landing" }}
        navLinks={[
          { label: "Home", href: "/landing", current: true },
          { label: "Studio", href: "/" },
          { label: "My Videos", href: "/projects" },
          { label: "Templates", href: "/templates" },
          { label: "History", href: "/history" },
        ]}
        status={{ label: "Open Studio", href: "/" }}
        title={"HIGH-IMPACT\nSHORTS"}
        description="Transcribe with Whisper, track the active speaker, and render word-timed captions on your own hardware."
        craftLabel="Built for"
        disciplines={["YouTube Shorts", "Instagram Reels", "Podcast Clips", "Script-to-Video"]}
        primaryAction={{ label: "Open Studio", href: "/" }}
        secondaryAction={{ label: "Browse Templates", href: "/templates" }}
        defaultThemeId="amber"
        stats={[
          { id: "formats", label: "Formats", value: "9:16", caption: "Vertical, square & wide", icon: "globe" },
          { id: "styles", label: "Captions", value: "06", caption: "Word-timed styles", icon: "folder" },
          { id: "local", label: "Local", value: "100%", caption: "Runs on your machine", icon: "calendar" },
        ]}
        rightContent={
          <div className="w-full max-w-[460px] rounded-[16px] border border-white/[0.08] bg-[#15161a]/90 p-5 backdrop-blur">
            <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-[#85858b]">
              <span>16:9 Source → 9:16 Short</span>
              <span>00:27 · H.264</span>
            </div>
            <div className="flex items-center justify-center gap-4">
              <div className="w-full max-w-[200px] rounded-[10px] border border-white/10 bg-[#101114] p-2.5">
                <div className="grid aspect-video place-items-center rounded-[6px] border border-white/10 bg-gradient-to-br from-[#1b2230] to-[#261f16]">
                  <Video size={18} strokeWidth={1.5} className="text-white/70" />
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 rounded-[6px] border border-accent/40 bg-accent/10 px-2 py-1 text-[11px] font-medium text-accent">
                  <Scissors size={12} strokeWidth={1.5} />
                  <span>Auto-cut highlight</span>
                </div>
              </div>

              <ArrowRight size={18} strokeWidth={1.5} className="shrink-0 text-accent" />

              <div className="w-[130px] shrink-0 rounded-[16px] border border-accent/50 bg-[#101114] p-2">
                <div className="flex aspect-[9/16] flex-col justify-between rounded-[10px] border border-white/10 bg-gradient-to-b from-[#171b24] to-[#241d14] p-2.5">
                  <span className="self-center rounded-[4px] bg-accent px-1.5 py-0.5 font-mono text-[9px] font-semibold text-accent-ink">
                    9:16
                  </span>
                  <span className="my-auto self-center rounded-[4px] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#141415]">
                    Hook in 3s
                  </span>
                  <p className="text-center text-[10px] font-semibold text-white">
                    EVERY <span className="text-accent">CUT</span> LANDS
                  </p>
                </div>
              </div>
            </div>
          </div>
        }
      />

      {/* How It Works — Interactive Animated Pipeline */}
      <section id="workflow" className="border-t border-white/[0.08] bg-[#101114]">
        <div className="mx-auto max-w-[1280px] px-6 py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-accent">How it works</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
                A simple, powerful workflow
              </h2>
              <p className="mt-2 text-sm text-[#a1a1a6]">
                Click any stage to inspect how FluxClip turns raw footage into ready-to-post shorts
              </p>
            </div>
            <span className="font-mono text-xs text-[#85858b] tabular-nums">
              Step {WORKFLOW_STEPS[activeStep].num} / 03
            </span>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {WORKFLOW_STEPS.map((item, idx) => {
              const Icon = item.icon;
              const isActive = idx === activeStep;
              return (
                <motion.button
                  key={item.num}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className={`group relative flex flex-col justify-between overflow-hidden rounded-[16px] border p-6 text-left transition-colors ${
                    isActive
                      ? "border-accent/50 bg-[#17181d]"
                      : "border-white/[0.08] bg-[#131418] hover:border-white/20"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="workflow-active-bar"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-x-0 top-0 h-[2px] bg-accent"
                    />
                  )}

                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`grid h-10 w-10 place-items-center rounded-[10px] border transition-colors ${
                          isActive
                            ? "border-accent/40 bg-accent/15 text-accent"
                            : "border-white/10 bg-[#1b1c22] text-[#a1a1a6] group-hover:text-white"
                        }`}
                      >
                        <Icon size={18} strokeWidth={1.5} />
                      </span>
                      <span className="font-mono text-xs text-[#85858b] tabular-nums">{item.num}</span>
                    </div>

                    <h3 className="mt-5 text-base font-semibold text-white">{item.step}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#a1a1a6]">{item.desc}</p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-white/[0.06] pt-3.5 font-mono text-[11px]">
                    <span className={isActive ? "text-accent" : "text-[#85858b]"}>{item.badge}</span>
                    <span className="text-[#85858b]">{item.meta}</span>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Live Stage Detail Strip */}
          <motion.div
            key={activeStep}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-white/[0.08] bg-[#15161b] px-5 py-3.5 text-xs"
          >
            <span className="inline-flex items-center gap-2 text-[#ededed]">
              <CheckCircle2 size={15} strokeWidth={1.5} className="text-accent" />
              <span>{WORKFLOW_STEPS[activeStep].detail}</span>
            </span>
            <span className="inline-flex items-center gap-2 font-mono text-[#85858b]">
              <FileText size={13} strokeWidth={1.5} />
              <span>{WORKFLOW_STEPS[activeStep].meta}</span>
            </span>
          </motion.div>
        </div>
      </section>

      {/* Video Templates */}
      <section className="border-t border-white/[0.08]">
        <div className="mx-auto grid max-w-[1280px] items-center gap-10 px-6 py-20 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-4"
          >
            <p className="font-mono text-xs uppercase tracking-wider text-accent">Ready-to-use</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">Video Templates</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#a1a1a6]">
              Pre-built formats for YouTube Shorts, Instagram Reels, and square social feeds.
            </p>
            <div className="mt-6">
              <FlowButton text="Browse All Templates" href="/templates" variant="ghost" />
            </div>
          </motion.div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-5 lg:col-span-8">
            {TEMPLATES.map((t, idx) => {
              const Icon = t.icon;
              return (
                <motion.div
                  key={t.name}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: idx * 0.07, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Link
                    href={t.href}
                    className="group relative flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-[14px] border border-white/[0.08] bg-gradient-to-b from-accent/10 via-[#16171b] to-[#121316] p-3.5 transition-all duration-300 hover:-translate-y-1.5 hover:border-accent/50"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#85858b] tabular-nums">
                      <span>{t.meta}</span>
                      <span className="h-1.5 w-1.5 rounded-full bg-accent/70 transition-transform group-hover:scale-125" />
                    </div>

                    <div className="my-auto flex flex-col items-center gap-2.5">
                      <span className="grid h-11 w-11 place-items-center rounded-[10px] border border-accent/25 bg-accent/10 text-accent transition-transform duration-300 group-hover:scale-110">
                        <Icon size={20} strokeWidth={1.5} />
                      </span>
                      <span className="rounded-[4px] border border-white/10 bg-[#101114] px-2 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-accent">
                        {t.caption}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/[0.06] pt-2.5">
                      <span className="text-xs font-medium text-white">{t.name}</span>
                      <ArrowRight
                        size={13}
                        strokeWidth={1.5}
                        className="text-accent opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100"
                      />
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Halftone Wordmark Footer */}
      <HalftoneWordmarkFooter
        wordmark="fluxclip"
        label="FluxClip Studio"
        meta="Local AI Video & Shorts Engine"
        palette={{
          background: "#0f0f10",
          ink: "#ededed",
          warm: accentColor,
        }}
        height="500px"
        crop={-0.12}
        columns={[
          {
            title: "Studio",
            links: [
              { label: "New Video", href: "/" },
              { label: "My Videos", href: "/projects" },
              { label: "Templates", href: "/templates" },
            ],
          },
          {
            title: "Workspace",
            links: [
              { label: "History", href: "/history" },
              { label: "Settings", href: "/settings" },
              { label: "Workflow", href: "#workflow" },
            ],
          },
          {
            title: "Engine",
            links: [
              { label: "FluxClip CLI", href: "/settings" },
              { label: "MCP Server", href: "/settings" },
              { label: "Whisper + FFmpeg", href: "/" },
            ],
          },
        ]}
      />
    </div>
  );
}
