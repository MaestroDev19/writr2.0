import { motion, useReducedMotion } from "motion/react";

import type * as React from "react";
import { useCallback, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { DraftsSidebar } from "@/components/drafts-sidebar";
import { SiteHeader } from "@/components/site-header";
import { DESKTOP_VIEW_TRANSITION, INSTANT_TRANSITION } from "@/lib/motion";

export default function DashboardLayout() {
  const [draftsOpen, setDraftsOpen] = useState(true);
  const reduceMotion = useReducedMotion();
  const { pathname } = useLocation();

  const handleToggleDrafts = useCallback(() => {
    setDraftsOpen((prev) => !prev);
  }, []);

  const viewTransition = reduceMotion ? INSTANT_TRANSITION : DESKTOP_VIEW_TRANSITION;
  const initialY = reduceMotion ? 0 : 4;

  return (
    <div
      style={{ "--header-height": "calc(var(--spacing) * 12)" } as React.CSSProperties}
      className="flex h-dvh w-full flex-col overflow-hidden bg-canvas text-foreground"
    >
      <SiteHeader draftsOpen={draftsOpen} onToggleDrafts={handleToggleDrafts} />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <DraftsSidebar open={draftsOpen} />
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-canvas">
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
      </div>
    </div>
  );
}
