import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { useCallback, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { CommandPalette } from "@/components/command-palette";
import { ContinueWritingHero, FirstRunHero } from "@/components/home/home-hero";
import { FirstRunStarterShelf, HomeProjectsGrid } from "@/components/home/home-projects-grid";
import { HomeStatsStrip } from "@/components/home/home-stats-strip";
import { HomeTopbar } from "@/components/home/home-topbar";
import { NewProjectDialog } from "@/components/home/new-project-dialog";
import { useProjectImport } from "@/components/home/use-project-import";
import { setPaletteOpen, useWorkspaceCommandBinding } from "@/lib/commands";
import { recordWorkspacePath } from "@/lib/history-store";
import {
  buildHomeOverview,
  buildWriteChapterPath,
  extractAuthorFirstName,
} from "@/lib/home-overview";
import { setActiveBook, useManuscript } from "@/lib/manuscript-store";
import { DESKTOP_VIEW_TRANSITION, INSTANT_TRANSITION } from "@/lib/motion";
import { queryKeys } from "@/lib/query-client";
import { getStoredUserProfile } from "@/lib/store";
import type { Book, Page } from "@/types";

interface HomeGreetingHeaderProps {
  readonly isFirstRun: boolean;
  readonly firstName: string | null;
}

function HomeGreetingHeader({ isFirstRun, firstName }: HomeGreetingHeaderProps) {
  let primaryLine = "Welcome back,";
  if (isFirstRun) {
    primaryLine = firstName ? `Welcome, ${firstName},` : "Welcome to writr,";
  }

  const secondaryLine = isFirstRun ? "set up your first manuscript." : "ready when you are.";

  return (
    <header className="flex flex-col gap-0.5">
      <h1 className="text-[32px] leading-[1.14] font-normal tracking-tight text-foreground sm:text-[38px]">
        <span className="block">{primaryLine}</span>
        <span className="block font-light text-muted-foreground">{secondaryLine}</span>
      </h1>
    </header>
  );
}

function useHomeCommandNavigation() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const navigateWithHistory = useCallback(
    (path: string) => {
      if (path.startsWith("/workspace")) {
        recordWorkspacePath(path);
      }
      void navigate(path);
    },
    [navigate],
  );

  const noopToggleSidebar = useCallback(() => {
    // Studio Home intentionally renders outside the workspace sidebar shell.
  }, []);

  const commandHandlers = useMemo(
    () => ({
      pathname,
      navigate: navigateWithHistory,
      toggleSidebar: noopToggleSidebar,
    }),
    [navigateWithHistory, noopToggleSidebar, pathname],
  );

  const { paletteOpen } = useWorkspaceCommandBinding(commandHandlers);
  return { paletteOpen, navigateWithHistory };
}

export default function HomePage() {
  const reduceMotion = useReducedMotion();
  const manuscript = useManuscript();
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const { paletteOpen, navigateWithHistory } = useHomeCommandNavigation();

  const { data: user } = useQuery({
    queryKey: queryKeys.auth.user(),
    queryFn: getStoredUserProfile,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });

  const overview = useMemo(() => buildHomeOverview(manuscript), [manuscript]);
  const firstName = extractAuthorFirstName(user?.name);

  const handleOpenCreatedProject = useCallback(
    (created: { book: Book; chapter: Page }) => {
      setNewProjectOpen(false);
      setActiveBook(created.book.id);
      navigateWithHistory(buildWriteChapterPath(created.book.id, created.chapter.id));
    },
    [navigateWithHistory],
  );

  const importIntake = useProjectImport(handleOpenCreatedProject);

  const handleOpenProject = useCallback(
    (bookId: string, targetPath: string) => {
      setActiveBook(bookId);
      navigateWithHistory(targetPath);
    },
    [navigateWithHistory],
  );

  const handleContinue = useCallback(() => {
    if (!overview.continueTarget) return;
    setActiveBook(overview.continueTarget.bookId);
    navigateWithHistory(overview.continueTarget.targetPath);
  }, [navigateWithHistory, overview.continueTarget]);

  const handleOpenLibrary = useCallback(() => {
    navigateWithHistory("/workspace/library");
  }, [navigateWithHistory]);

  const handleOpenSettings = useCallback(() => {
    navigateWithHistory("/workspace/settings");
  }, [navigateWithHistory]);

  const handleOpenSearch = useCallback(() => {
    setPaletteOpen(true);
  }, []);

  const handleOpenNewProject = useCallback(() => {
    setNewProjectOpen(true);
  }, []);

  const viewTransition = reduceMotion ? INSTANT_TRANSITION : DESKTOP_VIEW_TRANSITION;

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-canvas text-foreground">
      <HomeTopbar onOpenSearch={handleOpenSearch} onOpenSettings={handleOpenSettings} />

      <main className="min-h-0 flex-1 overflow-x-clip overflow-y-auto">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={viewTransition}
          className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-10 sm:px-10 sm:py-14"
        >
          <HomeGreetingHeader isFirstRun={overview.isFirstRun} firstName={firstName} />

          {overview.continueTarget ? (
            <ContinueWritingHero
              target={overview.continueTarget}
              onContinue={handleContinue}
              onOpenLibrary={handleOpenLibrary}
            />
          ) : (
            <FirstRunHero
              onCreateProject={handleOpenNewProject}
              onImportDraft={importIntake.openImportPicker}
            />
          )}

          {!overview.isFirstRun && <HomeStatsStrip stats={overview.stats} />}

          {overview.isFirstRun ? (
            <FirstRunStarterShelf
              onCreateProject={handleOpenNewProject}
              onImportDraft={importIntake.openImportPicker}
              onOpenLibrary={handleOpenLibrary}
            />
          ) : (
            <HomeProjectsGrid
              projects={overview.projects}
              onOpenProject={handleOpenProject}
              onCreateProject={handleOpenNewProject}
            />
          )}
        </motion.div>
      </main>

      <NewProjectDialog
        open={newProjectOpen}
        onOpenChange={setNewProjectOpen}
        onCreated={handleOpenCreatedProject}
        onImportInstead={importIntake.openImportPicker}
      />

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />

      <input
        ref={importIntake.fileInputRef}
        type="file"
        accept=".docx,.md,.txt"
        aria-label="Import a .docx, .md, or .txt manuscript draft"
        className="hidden"
        onChange={importIntake.handleImportFileChange}
      />
    </div>
  );
}
