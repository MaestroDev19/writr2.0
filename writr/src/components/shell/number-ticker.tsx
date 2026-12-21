import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { DESKTOP_PILL_SPRING, INSTANT_TRANSITION } from "@/lib/motion";
import { cn } from "@/lib/utils";

const NUMBER_FORMAT = new Intl.NumberFormat("en-US");

export interface NumberTickerProps {
  value: number;
  className?: string;
}

/** SmoothUI/Skiper-style vertical rolling number ticker honoring prefers-reduced-motion. */
export function NumberTicker({ value, className }: NumberTickerProps) {
  const reduceMotion = useReducedMotion();
  const formatted = NUMBER_FORMAT.format(value);

  if (reduceMotion) {
    return <span className={cn("tabular-nums", className)}>{formatted}</span>;
  }

  return (
    <span
      className={cn(
        "relative inline-flex h-[1.15em] items-center overflow-hidden tabular-nums",
        className,
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={formatted}
          initial={{ y: "65%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={{ y: "-65%", opacity: 0 }}
          transition={reduceMotion ? INSTANT_TRANSITION : DESKTOP_PILL_SPRING}
          className="inline-block leading-none"
        >
          {formatted}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
