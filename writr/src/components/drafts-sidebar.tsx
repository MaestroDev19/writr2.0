import { FolderOpenIcon, FolderPlusIcon, PlusIcon } from "lucide-react";
import { motion, useReducedMotion, type Transition } from "motion/react";

import { Button } from "@/components/ui/button";

const SIDEBAR_WIDTH = 300; // px, replaces w-56 / sm:w-64 / lg:w-72

export interface DraftsSidebarProps {
  open: boolean;
}

export function DraftsSidebar({ open }: DraftsSidebarProps) {
  const reduceMotion = useReducedMotion();

  // Share the exact same transition config so the width collapse and
  // inner opacity/slide animations never fall out of sync.
  const transition: Transition = reduceMotion
    ? { duration: 0 }
    : { type: "spring", duration: 0.3, bounce: 0 };

  return (
    <motion.aside
      id="drafts-sidebar"
      aria-label="Drafts"
      inert={!open}
      initial={false}
      animate={{ width: open ? SIDEBAR_WIDTH : 0 }}
      transition={transition}
      className="h-full shrink-0 overflow-hidden bg-sidebar text-sidebar-foreground"
    >
      {/* 
        Inner motion div: prevents harsh clipping. 
        Translating x slightly gives it the signature "push" feel.
      */}
      <motion.div
        style={{ width: SIDEBAR_WIDTH }}
        initial={false}
        animate={{
          opacity: open ? 1 : 0,
          x: open ? 0 : -15,
        }}
        transition={transition}
        className="flex h-full shrink-0 flex-col border-e border-sidebar-border"
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-sidebar-border px-3">
          <span className="text-xs font-semibold tracking-wide text-sidebar-foreground/80 uppercase">
            Drafts
          </span>
          <div className="flex items-center gap-0.5">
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
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center gap-2 overflow-y-auto px-5 py-10 text-center">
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
