"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FlowButtonProps {
  text?: string;
  href?: string;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  variant?: "primary" | "ghost";
}

export function FlowButton({
  text = "Modern Button",
  href,
  type = "button",
  disabled = false,
  onClick,
  className,
  variant = "primary",
}: FlowButtonProps) {
  const isPrimary = variant === "primary";
  const classes = cn(
    "group relative inline-flex items-center justify-center gap-1 overflow-hidden rounded-[100px] border-[1.5px] px-8 py-3 text-sm font-semibold cursor-pointer transition-all duration-[600ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-transparent hover:rounded-[12px] active:scale-[0.95] disabled:opacity-45 disabled:pointer-events-none",
    isPrimary
      ? "border-accent/60 bg-accent/10 text-[#ededed] hover:text-accent-ink"
      : "border-white/20 bg-transparent text-[#ededed] hover:text-[#141415]",
    className,
  );

  const circleColor = isPrimary ? "bg-accent" : "bg-[#ededed]";

  const content = (
    <>
      <ArrowRight
        className="absolute left-[-25%] z-[9] h-4 w-4 fill-none stroke-current transition-all duration-[800ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:left-4"
        strokeWidth={1.75}
      />
      <span className="relative z-[1] -translate-x-2 transition-all duration-[800ms] ease-out group-hover:translate-x-2">
        {text}
      </span>
      <span
        className={cn(
          "pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-[50%] opacity-0 transition-all duration-[800ms] ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:h-[260px] group-hover:w-[260px] group-hover:opacity-100",
          circleColor,
        )}
      />
      <ArrowRight
        className="absolute right-4 z-[9] h-4 w-4 fill-none stroke-current transition-all duration-[800ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:right-[-25%]"
        strokeWidth={1.75}
      />
    </>
  );

  if (href) {
    return (
      <Link href={href} className={classes}>
        {content}
      </Link>
    );
  }

  return (
    <button type={type} disabled={disabled} onClick={onClick} className={classes}>
      {content}
    </button>
  );
}
