import { FolderOpenIcon, FolderPlusIcon, PlusIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { Button } from "@/components/ui/button";
import { DESKTOP_SIDEBAR_SPRING, INSTANT_TRANSITION, TACTILE_TAP } from "@/lib/motion";

const SIDEBAR_WIDTH = 260;

export interface DraftsSidebarProps {
  open: boolean;
}

export function DraftsSidebar({ open }: DraftsSidebarProps) {
  const reduceMotion = useReducedMotion();
  const layoutTransition = reduceMotion ? INSTANT_TRANSITION : DESKTOP_SIDEBAR_SPRING;
  const contentTransition = reduceMotion
    ? INSTANT_TRANSITION
    : {
        x: DESKTOP_SIDEBAR_SPRING,
        opacity: open ? { duration: 0.18, ease: "easeOut" as const } : { duration: 0.11 },
      };

  const collapsedX = reduceMotion ? 0 : -12;
  const tapAnimation = reduceMotion ? undefined : TACTILE_TAP;

  return (
    <motion.aside
      id="drafts-sidebar"
      aria-label="Drafts"
      aria-hidden={!open}
      inert={!open}
      initial={false}
      animate={{ width: open ? SIDEBAR_WIDTH : 0 }}
      transition={layoutTransition}
      className="h-full shrink-0 overflow-hidden bg-sidebar text-sidebar-foreground will-change-[width]"
    >
      <motion.div
        style={{ width: SIDEBAR_WIDTH }}
        initial={false}
        animate={{
          opacity: open ? 1 : 0,
          x: open ? 0 : collapsedX,
        }}
        transition={contentTransition}
        className="flex h-full shrink-0 flex-col border-e border-sidebar-border will-change-transform"
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-sidebar-border px-3">
          <span className="text-xs font-semibold tracking-wide text-sidebar-foreground/80 uppercase select-none">
            Drafts
          </span>
          <div className="flex items-center gap-0.5">
            <motion.div whileTap={tapAnimation}>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="New book"
                title="New book (coming with SQLite)"
                className="size-8 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                <FolderPlusIcon className="size-4" aria-hidden="true" />
              </Button>
            </motion.div>
            <motion.div whileTap={tapAnimation}>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="New draft page"
                title="New draft page (coming with SQLite)"
                className="size-8 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                <PlusIcon className="size-4" aria-hidden="true" />
              </Button>
            </motion.div>
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center gap-2 overflow-y-auto px-5 py-10 text-center select-none">
          <div className="flex size-9 items-center justify-center rounded-md border border-sidebar-border bg-canvas text-muted-foreground">
            <FolderOpenIcon className="size-4" aria-hidden="true" />
          </div>
          <p className="text-xs font-medium text-sidebar-foreground">No drafts yet</p>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Your SQLite books and chapter tree will appear here.
          </p>
        </div>
      </motion.div>
    </motion.aside>
  );
}
