import type { Transition } from "motion/react";

/**
 * Critically damped spring tuned for desktop shell chrome (sidebar push/pull).
 * Interruptible mid-flight with zero overshoot, matching Obsidian/Notion panes.
 */
export const DESKTOP_SIDEBAR_SPRING: Transition = {
  type: "spring",
  visualDuration: 0.24,
  bounce: 0,
};

/**
 * Snappy spring for shared-element indicators like the segmented nav pill.
 */
export const DESKTOP_PILL_SPRING: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 38,
  mass: 0.8,
};

/**
 * Fast, non-blocking settle for switching workspace views without web-style fade waits.
 */
export const DESKTOP_VIEW_TRANSITION: Transition = {
  duration: 0.16,
  ease: [0.22, 1, 0.36, 1],
};

/**
 * Instant zero-duration transition for users with prefers-reduced-motion.
 */
export const INSTANT_TRANSITION: Transition = {
  duration: 0,
};

export const TACTILE_TAP = { scale: 0.93 } as const;
