"use client";

import { useState } from "react";
import { AnimationOptions, motion, useAnimate } from "motion/react";
import { cn } from "@/lib/utils";

interface RandomLetterSwapProps {
  label: string;
  reverse?: boolean;
  transition?: AnimationOptions;
  staggerDuration?: number;
  className?: string;
  onClick?: () => void;
}

export function RandomLetterSwap({
  label,
  reverse = true,
  transition = {
    type: "spring",
    duration: 0.8,
  },
  staggerDuration = 0.02,
  className,
  onClick,
}: RandomLetterSwapProps) {
  const [scope, animate] = useAnimate();
  const [blocked, setBlocked] = useState(false);

  const mergeTransition = (baseTransition: AnimationOptions, i: number) => ({
    ...baseTransition,
    delay: i * staggerDuration,
  });

  const hoverStart = () => {
    if (blocked) return;
    setBlocked(true);

    const indices = Array.from({ length: label.length }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }

    const randomOrder = indices;

    randomOrder.forEach((index, i) => {
      animate(
        `.letter-${index}`,
        { y: reverse ? "100%" : "-100%" },
        mergeTransition(transition, i),
      );
      animate(
        `.letter-secondary-${index}`,
        { top: "0%" },
        mergeTransition(transition, i),
      ).then(() => {
        if (i === randomOrder.length - 1) {
          setBlocked(false);
        }
      });
    });

    setTimeout(() => {
      randomOrder.forEach((index) => {
        animate(`.letter-${index}`, { y: 0 }, { duration: 0 });
        animate(`.letter-secondary-${index}`, { top: reverse ? "-100%" : "100%" }, { duration: 0 });
      });
    }, 900);
  };

  return (
    <motion.span
      className={cn("relative inline-flex items-center justify-center overflow-hidden", className)}
      onHoverStart={hoverStart}
      onClick={onClick}
      ref={scope}
    >
      <span className="sr-only">{label}</span>

      {label.split("").map((letter, i) => (
        <span className="relative inline-block whitespace-pre" aria-hidden="true" key={i}>
          <motion.span className={`relative inline-block letter-${i}`} style={{ top: 0 }}>
            {letter}
          </motion.span>
          <motion.span
            className={`absolute left-0 inline-block letter-secondary-${i}`}
            style={{ top: reverse ? "-100%" : "100%" }}
          >
            {letter}
          </motion.span>
        </span>
      ))}
    </motion.span>
  );
}
