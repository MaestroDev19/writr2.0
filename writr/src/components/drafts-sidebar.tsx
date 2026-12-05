import { FolderOpenIcon, FolderPlusIcon, PlusIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { Button } from "@/components/ui/button";
import { TACTILE_TAP } from "@/lib/motion";
import { cn } from "@/lib/utils";

export const DRAFTS_SIDEBAR_DEFAULT_PX = 260;
export const DRAFTS_SIDEBAR_MIN_PX = 180;
export const DRAFTS_SIDEBAR_MAX_PX = 440;

export interface DraftsSidebarProps {
  open: boolean;
}

export function DraftsSidebar({ open }: DraftsSidebarProps) {
  const reduceMotion = useReducedMotion();
  const tapAnimation = reduceMotion ? undefined : TACTILE_TAP;

  return (
    <aside
      id="drafts-sidebar"
      aria-label="Drafts"
      aria-hidden={!open}
      inert={!open}
      className="h-full w-full overflow-hidden bg-sidebar text-sidebar-foreground"
    >
      <div
        className={cn(
          "flex h-full w-full min-w-[180px] flex-col transition-opacity duration-150 motion-reduce:transition-none",
          open ? "opacity-100" : "opacity-0",
        )}
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-sidebar-border px-3">
          <span className="truncate text-xs font-semibold tracking-wide text-sidebar-foreground/80 uppercase select-none">
            Drafts
          </span>
          <div className="flex shrink-0 items-center gap-0.5">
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
      </div>
    </aside>
  );
}
