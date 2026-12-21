import { motion, useReducedMotion } from "motion/react";
import type * as React from "react";
import { useCallback, useMemo } from "react";
import { type PanelSize, usePanelRef } from "react-resizable-panels";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

import { CommandPalette } from "@/components/command-palette";
import { WindowTitlebar } from "@/components/shell/window-titlebar";
import { WorkspaceSidebar, WorkspaceSidebarSheet } from "@/components/shell/workspace-sidebar";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { setPaletteOpen, useWorkspaceCommandBinding } from "@/lib/commands";
import {
  recordWorkspacePath,
  stepWorkspaceHistory,
  useWorkspaceHistory,
} from "@/lib/history-store";
import {
  SIDEBAR_MAX_PX,
  SIDEBAR_MIN_PX,
  setDockedSidebarOpen,
  setOverlaySidebarOpen,
  setSidebarWidthPx,
  toggleWorkspaceSidebar,
  useShellLayout,
} from "@/lib/layout-store";
import { DESKTOP_VIEW_TRANSITION, INSTANT_TRANSITION } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { getScrollTop, recordScrollTop } from "@/lib/view-state-store";

const MAIN_MIN_PX = 360;

export default function DashboardLayout() {
  const sidebarPanelRef = usePanelRef();
  const reduceMotion = useReducedMotion();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const { open, overlayOpen, widthPx, mode } = useShellLayout();
  const { canGoBack, canGoForward } = useWorkspaceHistory();

  const handleToggleSidebar = useCallback(() => {
    if (mode === "overlay") {
      toggleWorkspaceSidebar();
      return;
    }
    const panel = sidebarPanelRef.current;
    if (!panel) {
      toggleWorkspaceSidebar();
      return;
    }
    if (panel.isCollapsed()) {
      panel.expand();
      setDockedSidebarOpen(true);
    } else {
      panel.collapse();
      setDockedSidebarOpen(false);
    }
  }, [mode, sidebarPanelRef]);

  const handleSidebarResize = useCallback((panelSize: PanelSize) => {
    const px = Math.round(panelSize.inPixels);
    const isOpen = px > 0;
    setDockedSidebarOpen(isOpen);
    if (px >= SIDEBAR_MIN_PX) {
      setSidebarWidthPx(px);
    }
  }, []);

  const handleNavigate = useCallback(
    (path: string) => {
      recordWorkspacePath(path);
      void navigate(path);
    },
    [navigate],
  );

  const handleHistoryStep = useCallback(
    (delta: -1 | 1) => {
      const target = stepWorkspaceHistory(delta);
      if (target) {
        void navigate(target);
      }
    },
    [navigate],
  );

  const commandHandlers = useMemo(
    () => ({
      pathname,
      navigate: handleNavigate,
      toggleSidebar: handleToggleSidebar,
      stepHistory: handleHistoryStep,
    }),
    [handleHistoryStep, handleNavigate, handleToggleSidebar, pathname],
  );

  const { paletteOpen } = useWorkspaceCommandBinding(commandHandlers);

  const handleMainScroll = useCallback(
    (event: React.UIEvent<HTMLElement>) => {
      recordScrollTop(pathname, event.currentTarget.scrollTop);
    },
    [pathname],
  );

  const restoreMainScrollRef = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return;
      el.scrollTop = getScrollTop(pathname);
    },
    [pathname],
  );

  const viewTransition = reduceMotion ? INSTANT_TRANSITION : DESKTOP_VIEW_TRANSITION;
  const initialY = reduceMotion ? 0 : 4;
  const effectiveSidebarOpen = mode === "overlay" ? overlayOpen : open;

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-canvas text-foreground">
      <WindowTitlebar
        sidebarOpen={effectiveSidebarOpen}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onToggleSidebar={handleToggleSidebar}
        onHistoryStep={handleHistoryStep}
      />

      {mode === "docked" ? (
        <ResizablePanelGroup
          orientation="horizontal"
          className="min-h-0 flex-1 [&:not([data-resizing])>[data-panel]]:transition-[flex-grow] [&:not([data-resizing])>[data-panel]]:duration-200 [&:not([data-resizing])>[data-panel]]:ease-out motion-reduce:[&>[data-panel]]:transition-none"
        >
          <ResizablePanel
            id="workspace-sidebar-panel"
            panelRef={sidebarPanelRef}
            defaultSize={open ? widthPx : 0}
            minSize={SIDEBAR_MIN_PX}
            maxSize={SIDEBAR_MAX_PX}
            collapsible
            collapsedSize={0}
            groupResizeBehavior="preserve-pixel-size"
            onResize={handleSidebarResize}
          >
            <WorkspaceSidebar open={open} />
          </ResizablePanel>
          <ResizableHandle
            aria-label="Resize workspace sidebar"
            className={cn(
              "transition-colors duration-120 before:pointer-events-none before:absolute before:inset-y-0 before:start-1/2 before:w-px before:-translate-x-1/2 before:transition-colors before:duration-120 after:w-2.5 data-[separator=hover]:before:w-0.5 data-[separator=hover]:before:bg-foreground/30 data-[separator=focus]:before:w-0.5 data-[separator=focus]:before:bg-foreground/45 data-[separator=active]:before:w-0.5 data-[separator=active]:before:bg-foreground/60",
              open ? "bg-border/60" : "bg-transparent",
            )}
          />
          <ResizablePanel id="workspace-main-panel" minSize={MAIN_MIN_PX}>
            <main
              ref={restoreMainScrollRef}
              data-scroll-view="main"
              data-scroll-key={pathname}
              onScroll={handleMainScroll}
              className="flex h-full min-h-0 min-w-0 flex-col overflow-y-auto bg-canvas"
            >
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
      ) : (
        <main
          ref={restoreMainScrollRef}
          data-scroll-view="main"
          data-scroll-key={pathname}
          onScroll={handleMainScroll}
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-canvas"
        >
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: initialY }}
            animate={{ opacity: 1, y: 0 }}
            transition={viewTransition}
            className="flex min-h-0 flex-1 flex-col"
          >
            <Outlet />
          </motion.div>
          <WorkspaceSidebarSheet open={overlayOpen} onOpenChange={setOverlaySidebarOpen} />
        </main>
      )}

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
