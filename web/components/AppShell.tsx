"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { applySiteTheme, loadSiteTheme } from "@/lib/theme";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();

  useEffect(() => {
    const saved = loadSiteTheme();
    if (saved) applySiteTheme(saved);
  }, []);

  if (path.startsWith("/landing")) {
    return <div className="min-h-screen bg-bg text-primary">{children}</div>;
  }
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
