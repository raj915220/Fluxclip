"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Film, History, LayoutTemplate, PlusSquare, Settings } from "lucide-react";
import FluxClipLogo from "@/components/FluxClipLogo";

const NAV = [
  { href: "/", label: "New video", icon: PlusSquare },
  { href: "/projects", label: "My videos", icon: Film },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar() {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-panel px-4 py-5 md:flex">
        <Link href="/landing" className="mb-8 flex items-center px-2">
          <FluxClipLogo size={24} />
        </Link>

        <p className="mb-2 px-2 text-xs font-medium text-muted">Studio</p>
        <nav className="flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const isActive = active(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex h-9 items-center gap-2.5 rounded-[8px] px-2.5 text-sm font-medium transition-[color,background-color] duration-150 ${
                  isActive
                    ? "bg-raised text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                    : "text-secondary hover:bg-card hover:text-primary"
                }`}
              >
                <Icon size={16} strokeWidth={1.5} className={isActive ? "text-accent" : "text-muted"} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-[12px] border border-line bg-card p-3.5 text-xs text-muted">
          <p className="font-medium text-secondary">Local engine</p>
          <p className="mt-1 leading-relaxed">
            Runs on FluxClip CLI, Whisper, and FFmpeg on this machine
          </p>
        </div>
      </aside>

      <div className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-panel/95 px-4 backdrop-blur md:hidden">
        <Link href="/landing" className="flex items-center">
          <FluxClipLogo size={22} />
        </Link>
        <nav className="flex items-center gap-1">
          {NAV.map(({ href, icon: Icon, label }) => {
            const isActive = active(href);
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                className={`grid h-8 w-8 place-items-center rounded-[6px] transition-colors ${
                  isActive ? "bg-raised text-accent" : "text-muted hover:text-primary"
                }`}
              >
                <Icon size={16} strokeWidth={1.5} />
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
