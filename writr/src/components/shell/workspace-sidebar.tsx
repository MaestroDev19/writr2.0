import { useReducedMotion } from "motion/react";
import { useCallback, useMemo, useState } from "react";
import { matchPath, useLocation, useNavigate } from "react-router-dom";

import { WorkspaceAccountMenu } from "@/components/shell/account-menu";
import { DeleteChapterDialog } from "@/components/shell/delete-chapter-dialog";
import { InlineTitleInput } from "@/components/shell/inline-title-input";
import {
  ManuscriptTree,
  type ManuscriptTreeActions,
  type ManuscriptTreeEditState,
} from "@/components/shell/manuscript-tree";
import { SIDEBAR_FOCUS_RING } from "@/components/shell/menu-styles";
import {
  BookSwitcherMenu,
  BracketShortcut,
  SidebarUtilityHeader,
} from "@/components/shell/sidebar-menus";
import { useDocumentIntake } from "@/components/shell/use-document-intake";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { setPaletteOpen } from "@/lib/commands";
import { recordWorkspacePath } from "@/lib/history-store";
import { buildWriteChapterPath } from "@/lib/home-overview";
import {
  addBook,
  addChapter,
  chaptersOf,
  deleteChapter,
  recentlyEdited,
  renameChapter,
  reorderChapters,
  setActiveBook,
  toggleChapterSummarized,
  useManuscript,
} from "@/lib/manuscript-store";
import { currentWorkspaceStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { scrollActiveWorkspaceToTop } from "@/lib/view-state-store";
import type { Page } from "@/types";

const LIBRARY_PATH = "/workspace/library";
const SETTINGS_PATH = "/workspace/settings";
const WRITE_ROUTE_PATTERN = "/workspace/write/:book/:page";

type InlineEditMode =
  | { readonly kind: "idle" }
  | { readonly kind: "new-book" }
  | { readonly kind: "new-chapter" }
  | { readonly kind: "rename-chapter"; readonly pageId: string };

const IDLE_EDIT: InlineEditMode = { kind: "idle" };

interface SidebarContentProps {
  onDismissOverlay?: () => void;
}

interface EditorialNavRowProps {
  label: string;
  shortcut: readonly string[];
  active: boolean;
  onSelect: () => void;
}

function EditorialNavRow({ label, shortcut, active, onSelect }: EditorialNavRowProps) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onSelect}
      className={cn(
        "flex h-11 w-full items-center justify-between gap-2 px-4 text-left text-[14px] leading-none transition-colors duration-120 ease-out select-none hover:bg-foreground/[0.04] active:bg-foreground/[0.08]",
        SIDEBAR_FOCUS_RING,
        active
          ? "font-medium text-sidebar-foreground"
          : "font-normal text-sidebar-foreground/80 hover:text-sidebar-foreground",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        {active && (
          <span
            aria-hidden="true"
            className="inline-flex shrink-0 items-center text-[10px] leading-none text-sidebar-foreground"
          >
            ▸
          </span>
        )}
        <span className="truncate leading-normal">{label}</span>
      </span>
      <BracketShortcut keys={shortcut} />
    </button>
  );
}

function useManuscriptSidebar(onDismissOverlay?: () => void) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const manuscript = useManuscript();

  const routeMatch = matchPath(WRITE_ROUTE_PATTERN, pathname);
  const activeBookId = routeMatch?.params.book ?? manuscript.activeBookId;
  const activePageId = routeMatch?.params.page ?? null;

  const activeBook = manuscript.books.find((book) => book.id === activeBookId) ?? null;
  const chapters = useMemo(
    () => chaptersOf(manuscript.pages, activeBookId),
    [activeBookId, manuscript.pages],
  );

  const openPage = useCallback(
    (page: Page) => {
      onDismissOverlay?.();
      setActiveBook(page.bookId);
      void currentWorkspaceStore.set({ bookId: page.bookId, pageId: page.id });
      const path = buildWriteChapterPath(page.bookId, page.id);
      recordWorkspacePath(path);
      void navigate(path);
    },
    [navigate, onDismissOverlay],
  );

  const selectBook = useCallback(
    (bookId: string) => {
      setActiveBook(bookId);
      const targetPage = recentlyEdited(chaptersOf(manuscript.pages, bookId), 1)[0] ?? null;
      if (targetPage) {
        openPage(targetPage);
        return;
      }
      onDismissOverlay?.();
      void currentWorkspaceStore.set({ bookId, pageId: null });
      recordWorkspacePath("/workspace/write");
      void navigate("/workspace/write");
    },
    [manuscript.pages, navigate, onDismissOverlay, openPage],
  );

  return { manuscript, activeBook, chapters, activePageId, openPage, selectBook };
}

function WorkspaceSidebarBody({ onDismissOverlay }: SidebarContentProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [editMode, setEditMode] = useState<InlineEditMode>(IDLE_EDIT);
  const [deletingPage, setDeletingPage] = useState<Page | null>(null);
  const { manuscript, activeBook, chapters, activePageId, openPage, selectBook } =
    useManuscriptSidebar(onDismissOverlay);
  const intake = useDocumentIntake(openPage);

  const handleSelectLibrary = useCallback(() => {
    onDismissOverlay?.();
    if (pathname === LIBRARY_PATH || pathname.startsWith(`${LIBRARY_PATH}/`)) {
      const didScroll = scrollActiveWorkspaceToTop(Boolean(reduceMotion));
      if (!didScroll && pathname !== LIBRARY_PATH) {
        recordWorkspacePath(LIBRARY_PATH);
        void navigate(LIBRARY_PATH);
      }
      return;
    }
    recordWorkspacePath(LIBRARY_PATH);
    void navigate(LIBRARY_PATH);
  }, [navigate, onDismissOverlay, pathname, reduceMotion]);

  const handleSelectSettings = useCallback(() => {
    onDismissOverlay?.();
    recordWorkspacePath(SETTINGS_PATH);
    void navigate(SETTINGS_PATH);
  }, [navigate, onDismissOverlay]);

  const handleGoHome = useCallback(() => {
    onDismissOverlay?.();
    void navigate("/home");
  }, [navigate, onDismissOverlay]);

  const handleOpenSearch = useCallback(() => {
    onDismissOverlay?.();
    setPaletteOpen(true);
  }, [onDismissOverlay]);

  const handleStartNewBook = useCallback(() => {
    setEditMode({ kind: "new-book" });
  }, []);

  const handleStartNewChapter = useCallback(() => {
    setEditMode({ kind: "new-chapter" });
  }, []);

  const handleStartRename = useCallback((page: Page) => {
    setEditMode({ kind: "rename-chapter", pageId: page.id });
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditMode(IDLE_EDIT);
  }, []);

  const handleCommitNewBook = useCallback(
    (title: string) => {
      setEditMode(IDLE_EDIT);
      const created = addBook(title);
      void currentWorkspaceStore.set({ bookId: created.id, pageId: null });
      recordWorkspacePath("/workspace/write");
      void navigate("/workspace/write");
    },
    [navigate],
  );

  const handleCommitNewChapter = useCallback(
    (title: string) => {
      setEditMode(IDLE_EDIT);
      openPage(addChapter(title));
    },
    [openPage],
  );

  const handleCommitRename = useCallback((pageId: string, title: string) => {
    setEditMode(IDLE_EDIT);
    renameChapter(pageId, title);
  }, []);

  const handleConfirmDelete = useCallback(
    (page: Page) => {
      setDeletingPage(null);
      deleteChapter(page.id);
      if (activePageId === page.id) {
        void currentWorkspaceStore.set({ bookId: page.bookId, pageId: null });
        recordWorkspacePath("/workspace/write");
        void navigate("/workspace/write", { replace: true });
      }
    },
    [activePageId, navigate],
  );

  const handleCloseDelete = useCallback(() => {
    setDeletingPage(null);
  }, []);

  const handleToggleSummarized = useCallback((page: Page) => {
    toggleChapterSummarized(page.id);
  }, []);

  const handleReorder = useCallback(
    (orderedIds: readonly string[]) => {
      if (activeBook) {
        reorderChapters(activeBook.id, orderedIds);
      }
    },
    [activeBook],
  );

  const treeEditState = useMemo<ManuscriptTreeEditState>(
    () => ({
      creatingChapter: editMode.kind === "new-chapter",
      renamingPageId: editMode.kind === "rename-chapter" ? editMode.pageId : null,
    }),
    [editMode],
  );

  const treeActions = useMemo<ManuscriptTreeActions>(
    () => ({
      onOpen: openPage,
      onStartRename: handleStartRename,
      onCommitRename: handleCommitRename,
      onCancelEdit: handleCancelEdit,
      onDelete: setDeletingPage,
      onToggleSummarized: handleToggleSummarized,
      onStartNewChapter: handleStartNewChapter,
      onCommitNewChapter: handleCommitNewChapter,
      onReorder: handleReorder,
    }),
    [
      handleCancelEdit,
      handleCommitNewChapter,
      handleCommitRename,
      handleReorder,
      handleStartNewChapter,
      handleStartRename,
      handleToggleSummarized,
      openPage,
    ],
  );

  return (
    <div className="flex h-full w-full min-w-[228px] flex-col bg-sidebar font-sans text-sidebar-foreground">
      <div className="flex h-14 shrink-0 items-center border-b border-foreground/12 px-4">
        <SidebarUtilityHeader
          hasActiveBook={activeBook !== null}
          onGoHome={handleGoHome}
          onImportChapter={intake.openFilePicker}
          onOpenSearch={handleOpenSearch}
        />
      </div>

      <div className="border-b border-foreground/12 px-4 py-4">
        {editMode.kind === "new-book" ? (
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase select-none">
              Book
            </span>
            <InlineTitleInput
              key="new-book"
              placeholder="Book title"
              ariaLabel="New book title"
              onCommit={handleCommitNewBook}
              onCancel={handleCancelEdit}
              className="h-9"
            />
          </div>
        ) : (
          <BookSwitcherMenu
            books={manuscript.books}
            activeBook={activeBook}
            onSelectBook={selectBook}
            onNewBook={handleStartNewBook}
          />
        )}
      </div>

      <nav aria-label="Workspace sections" className="border-b border-foreground/12">
        <EditorialNavRow
          label="Library"
          shortcut={["mod", "2"]}
          active={pathname === LIBRARY_PATH || pathname.startsWith(`${LIBRARY_PATH}/`)}
          onSelect={handleSelectLibrary}
        />
      </nav>

      {activeBook ? (
        <ManuscriptTree
          chapters={chapters}
          activePageId={activePageId}
          editState={treeEditState}
          actions={treeActions}
        />
      ) : (
        <div className="flex flex-1 flex-col px-4 py-5">
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            Create or select a book above to manage chapters and import manuscript drafts.
          </p>
        </div>
      )}

      <div className="flex shrink-0 flex-col border-t border-foreground/12">
        <div className="border-b border-foreground/12">
          <EditorialNavRow
            label="Settings"
            shortcut={["mod", ","]}
            active={pathname === SETTINGS_PATH || pathname.startsWith(`${SETTINGS_PATH}/`)}
            onSelect={handleSelectSettings}
          />
        </div>
        <div className="px-2 py-2">
          <WorkspaceAccountMenu onAction={onDismissOverlay} />
        </div>
      </div>

      <input
        ref={intake.fileInputRef}
        type="file"
        accept=".docx,.md,.txt"
        aria-label="Import a .docx, .md, or .txt document"
        className="hidden"
        onChange={intake.handleFileChange}
      />
      <DeleteChapterDialog
        page={deletingPage}
        onConfirm={handleConfirmDelete}
        onClose={handleCloseDelete}
      />
    </div>
  );
}

export interface WorkspaceSidebarProps {
  open: boolean;
}

export function WorkspaceSidebar({ open }: WorkspaceSidebarProps) {
  return (
    <aside
      id="workspace-sidebar"
      aria-label="Workspace navigation"
      aria-hidden={!open}
      inert={!open}
      className="h-full w-full overflow-hidden bg-sidebar text-sidebar-foreground"
    >
      <div
        className={cn(
          "h-full w-full transition-opacity duration-150 motion-reduce:transition-none",
          open ? "opacity-100" : "opacity-0",
        )}
      >
        <WorkspaceSidebarBody />
      </div>
    </aside>
  );
}

export interface WorkspaceSidebarSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function WorkspaceSidebarSheet({ open, onOpenChange }: WorkspaceSidebarSheetProps) {
  const handleDismiss = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        showCloseButton={false}
        className="top-(--titlebar-height)! h-[calc(100dvh-var(--titlebar-height))]! w-64 gap-0 border-sidebar-border bg-sidebar p-0"
      >
        <SheetTitle className="sr-only">Workspace Navigation</SheetTitle>
        <SheetDescription className="sr-only">
          Switch books, open chapters, or change workspace views.
        </SheetDescription>
        <WorkspaceSidebarBody onDismissOverlay={handleDismiss} />
      </SheetContent>
    </Sheet>
  );
}
