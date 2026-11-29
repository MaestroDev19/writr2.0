import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import type * as React from "react";
import { useCallback, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { DraftsSidebar } from "@/components/drafts-sidebar";
import { SiteHeader } from "@/components/site-header";

export default function DashboardLayout() {
  const [draftsOpen, setDraftsOpen] = useState(true);
  const reduceMotion = useReducedMotion();
  const { pathname } = useLocation();

  const handleToggleDrafts = useCallback(() => {
    setDraftsOpen((prev) => !prev);
  }, []);

  return (
    <div
      style={{ "--header-height": "calc(var(--spacing) * 12)" } as React.CSSProperties}
      className="flex h-dvh w-full flex-col overflow-hidden bg-canvas text-foreground"
    >
      <SiteHeader draftsOpen={draftsOpen} onToggleDrafts={handleToggleDrafts} />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <DraftsSidebar open={draftsOpen} />
        <AnimatePresence mode="wait">
          <motion.main
            key={pathname}
            initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : -4 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.2, ease: "easeOut" }}
            className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-canvas"
          >
            <Outlet />
          </motion.main>
        </AnimatePresence>
      </div>
    </div>
  );
}
