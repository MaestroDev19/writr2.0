import { motion, useReducedMotion } from "motion/react";
import type * as React from "react";
import { useCallback, useState } from "react";
import { type PanelSize, usePanelRef } from "react-resizable-panels";
import { Outlet, useLocation } from "react-router-dom";

import {
  DRAFTS_SIDEBAR_DEFAULT_PX,
  DRAFTS_SIDEBAR_MAX_PX,
  DRAFTS_SIDEBAR_MIN_PX,
  DraftsSidebar,
} from "@/components/drafts-sidebar";
import { SiteHeader } from "@/components/site-header";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { DESKTOP_VIEW_TRANSITION, INSTANT_TRANSITION } from "@/lib/motion";
import { cn } from "@/lib/utils";

const MAIN_MIN_PX = 320;

export default function DashboardLayout() {
  const [draftsOpen, setDraftsOpen] = useState(true);
  const sidebarPanelRef = usePanelRef();
  const reduceMotion = useReducedMotion();
  const { pathname } = useLocation();

  const handleToggleDrafts = useCallback(() => {
    const panel = sidebarPanelRef.current;
    if (!panel) return;
    if (panel.isCollapsed()) {
      panel.expand();
    } else {
      panel.collapse();
    }
  }, [sidebarPanelRef]);

  const handleSidebarResize = useCallback((panelSize: PanelSize) => {
    const isOpen = panelSize.inPixels > 0;
    setDraftsOpen((prev) => (prev === isOpen ? prev : isOpen));
  }, []);

  const viewTransition = reduceMotion ? INSTANT_TRANSITION : DESKTOP_VIEW_TRANSITION;
  const initialY = reduceMotion ? 0 : 4;

  return (
    <div
      style={{ "--header-height": "calc(var(--spacing) * 12)" } as React.CSSProperties}
      className="flex h-dvh w-full flex-col overflow-hidden bg-canvas text-foreground"
    >
      <SiteHeader draftsOpen={draftsOpen} onToggleDrafts={handleToggleDrafts} />
      <ResizablePanelGroup
        orientation="horizontal"
        className="min-h-0 flex-1 [&:not([data-resizing])>[data-panel]]:transition-[flex-grow] [&:not([data-resizing])>[data-panel]]:duration-200 [&:not([data-resizing])>[data-panel]]:ease-out motion-reduce:[&>[data-panel]]:transition-none"
      >
        <ResizablePanel
          id="drafts-sidebar-panel"
          panelRef={sidebarPanelRef}
          defaultSize={DRAFTS_SIDEBAR_DEFAULT_PX}
          minSize={DRAFTS_SIDEBAR_MIN_PX}
          maxSize={DRAFTS_SIDEBAR_MAX_PX}
          collapsible
          collapsedSize={0}
          groupResizeBehavior="preserve-pixel-size"
          onResize={handleSidebarResize}
        >
          <DraftsSidebar open={draftsOpen} />
        </ResizablePanel>
        <ResizableHandle
          aria-label="Resize drafts sidebar"
          className={cn(
            "transition-colors duration-150 before:pointer-events-none before:absolute before:inset-y-0 before:start-1/2 before:w-0.5 before:-translate-x-1/2 before:transition-colors before:duration-150 after:w-2.5 data-[separator=hover]:before:bg-primary/50 data-[separator=focus]:before:bg-primary/70 data-[separator=active]:before:bg-primary",
            draftsOpen ? "bg-sidebar-border" : "bg-transparent",
          )}
        />
        <ResizablePanel id="workspace-main-panel" minSize={MAIN_MIN_PX}>
          <main className="flex h-full min-h-0 min-w-0 flex-col overflow-y-auto bg-canvas">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: initialY }}
              animate={{ opacity: 1, y: 0 }}
              transition={viewTransition}
              className="flex min-h-0 flex-1 flex-col"
            >
              <Outlet />
            </motion.div>
          </main>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
