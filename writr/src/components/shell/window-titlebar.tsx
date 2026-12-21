import {
  BookOpenIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileTextIcon,
  type LucideIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  Settings2Icon,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback } from "react";
import { useLocation } from "react-router-dom";

import { SidebarAssistantMenu } from "@/components/shell/sidebar-menus";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ShortcutKbd } from "@/components/ui/shortcut-kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getCommandShortcut } from "@/lib/commands";
import { type ManuscriptSnapshot, useManuscript } from "@/lib/manuscript-store";
import { cn } from "@/lib/utils";

interface ActiveSectionInfo {
  readonly label: string;
  readonly sublabel?: string;
  readonly icon: LucideIcon;
}

function resolveActiveSection(pathname: string, manuscript: ManuscriptSnapshot): ActiveSectionInfo {
  if (pathname.startsWith("/workspace/library")) {
    return { label: "Library", icon: BookOpenIcon };
  }
  if (pathname.startsWith("/workspace/settings")) {
    return { label: "Settings", icon: Settings2Icon };
  }
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] === "workspace" && segments[1] === "write" && segments[2] && segments[3]) {
    const bookId = decodeURIComponent(segments[2]);
    const pageId = decodeURIComponent(segments[3]);
    return {
      label: manuscript.books.find((book) => book.id === bookId)?.title ?? bookId,
      sublabel: manuscript.pages.find((page) => page.id === pageId)?.title ?? pageId,
      icon: FileTextIcon,
    };
  }
  return { label: "Write", icon: FileTextIcon };
}

export interface WindowTitlebarProps {
  sidebarOpen: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  onToggleSidebar: () => void;
  onHistoryStep: (delta: -1 | 1) => void;
}

export function WindowTitlebar({
  sidebarOpen,
  canGoBack,
  canGoForward,
  onToggleSidebar,
  onHistoryStep,
}: WindowTitlebarProps) {
  const { pathname } = useLocation();
  const reduceMotion = useReducedMotion();
  const manuscript = useManuscript();
  const section = resolveActiveSection(pathname, manuscript);
  const SectionIcon = section.icon;

  const handleBack = useCallback(() => {
    onHistoryStep(-1);
  }, [onHistoryStep]);

  const handleForward = useCallback(() => {
    onHistoryStep(1);
  }, [onHistoryStep]);

  return (
    <header
      data-tauri-drag-region
      className="flex h-(--titlebar-height) shrink-0 items-center gap-1.5 border-b border-foreground/12 bg-canvas ps-[calc(var(--spacing)*2.5+var(--window-controls-inset-start))] pe-[calc(var(--spacing)*2.5+var(--window-controls-inset-end))] select-none"
    >
      <div className="flex shrink-0 items-center gap-1.5">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={sidebarOpen ? "Collapse workspace sidebar" : "Expand workspace sidebar"}
                aria-expanded={sidebarOpen}
                aria-controls="workspace-sidebar"
                onClick={onToggleSidebar}
                className={cn(
                  "relative size-7 rounded-none transition-colors after:absolute after:-inset-1.5 after:content-['']",
                  sidebarOpen ? "bg-foreground/[0.1] text-foreground" : "text-muted-foreground",
                )}
              />
            }
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={sidebarOpen ? "open" : "closed"}
                initial={reduceMotion ? false : { opacity: 0, filter: "blur(4px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                exit={reduceMotion ? undefined : { opacity: 0, filter: "blur(4px)" }}
                transition={{ duration: reduceMotion ? 0 : 0.14 }}
                className="inline-flex items-center justify-center"
              >
                {sidebarOpen ? (
                  <PanelLeftCloseIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <PanelLeftOpenIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </motion.span>
            </AnimatePresence>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>{sidebarOpen ? "Hide Sidebar" : "Show Sidebar"}</span>
            <ShortcutKbd keys={["mod", "\\"]} />
          </TooltipContent>
        </Tooltip>

        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={!canGoBack}
                  focusableWhenDisabled
                  aria-label="Go back"
                  onClick={handleBack}
                  className="relative size-7 rounded-md text-muted-foreground after:absolute after:-inset-1 after:content-['']"
                />
              }
            >
              <ChevronLeftIcon aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span>Back</span>
              <ShortcutKbd keys={getCommandShortcut("history-back") ?? ["alt", "arrowleft"]} />
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={!canGoForward}
                  focusableWhenDisabled
                  aria-label="Go forward"
                  onClick={handleForward}
                  className="relative size-7 rounded-md text-muted-foreground after:absolute after:-inset-1 after:content-['']"
                />
              }
            >
              <ChevronRightIcon aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span>Forward</span>
              <ShortcutKbd keys={getCommandShortcut("history-forward") ?? ["alt", "arrowright"]} />
            </TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" className="mx-0.5 h-3.5 data-vertical:self-auto" />
      </div>

      <div className="flex min-w-0 items-center gap-1.5 rounded-md bg-card/80 px-2.5 py-1 text-xs font-medium text-foreground ring-1 ring-border/70">
        <SectionIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="max-w-36 truncate">{section.label}</span>
        {section.sublabel && (
          <>
            <span className="text-muted-foreground">/</span>
            <span className="max-w-36 truncate text-muted-foreground">{section.sublabel}</span>
          </>
        )}
      </div>

      <div data-tauri-drag-region className="h-full min-w-10 flex-1" />

      <SidebarAssistantMenu />
    </header>
  );
}
