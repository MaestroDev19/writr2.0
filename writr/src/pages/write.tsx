import { BookOpenIcon, FileTextIcon, PlusIcon } from "lucide-react";

import { useCallback, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import EditorCanvas, { type DraftDocument } from "@/components/canvas";
import { NewProjectDialog } from "@/components/home/new-project-dialog";
import { useProjectImport } from "@/components/home/use-project-import";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import { recordWorkspacePath } from "@/lib/history-store";
import { buildWriteChapterPath } from "@/lib/home-overview";
import {
  addChapter,
  findPage,
  renameChapter,
  saveChapterContent,
  setActiveBook,
  useManuscript,
} from "@/lib/manuscript-store";
import type { Book, Page } from "@/types";

export default function WritePage() {
  const navigate = useNavigate();
  const manuscript = useManuscript();
  const { book, page } = useParams<{ book?: string; page?: string }>();
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const hasActiveBook = manuscript.activeBookId !== null;

  const handleOpenLibrary = useCallback(() => {
    recordWorkspacePath("/workspace/library");
    void navigate("/workspace/library");
  }, [navigate]);

  const handleOpenNewProject = useCallback(() => {
    setNewProjectOpen(true);
  }, []);

  const handleProjectCreated = useCallback(
    (created: { book: Book; chapter: Page }) => {
      setNewProjectOpen(false);
      setActiveBook(created.book.id);
      const path = buildWriteChapterPath(created.book.id, created.chapter.id);
      recordWorkspacePath(path);
      void navigate(path);
    },
    [navigate],
  );

  const importIntake = useProjectImport(handleProjectCreated);

  const handleCreateFirstChapter = useCallback(() => {
    const created = addChapter("Chapter 1");
    const path = buildWriteChapterPath(created.bookId, created.id);
    recordWorkspacePath(path);
    void navigate(path);
  }, [navigate]);

  const handleContentChange = useCallback(
    (content: string) => {
      if (!page) return;
      saveChapterContent(page, content);
    },
    [page],
  );

  const handleTitleChange = useCallback(
    (nextTitle: string) => {
      if (!page) return;
      renameChapter(page, nextTitle);
    },
    [page],
  );

  if (!book || !page) {
    return (
      <>
        <Empty className="border-0 px-6 py-16">
          <EmptyHeader>
            <EmptyMedia
              variant="icon"
              className="rounded-md border border-border bg-canvas-soft text-muted-foreground"
            >
              <FileTextIcon className="size-5" aria-hidden="true" />
            </EmptyMedia>
            <h1 className="font-heading text-xl font-medium tracking-tight text-foreground">
              {hasActiveBook ? "No chapter selected" : "No book open yet"}
            </h1>
            <EmptyDescription className="text-sm leading-relaxed text-muted-foreground">
              {hasActiveBook
                ? "Pick a chapter from the sidebar, or start Chapter 1 in this book."
                : "Create your first book to open Chapter 1 right here, or explore your Story Library."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex flex-wrap items-center justify-center gap-2.5">
            {hasActiveBook ? (
              <Button
                type="button"
                size="sm"
                onClick={handleCreateFirstChapter}
                className="min-h-10 rounded-md px-4 text-sm shadow-xs"
              >
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                <span>Start Chapter 1</span>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={handleOpenNewProject}
                className="min-h-10 rounded-md px-4 text-sm shadow-xs"
              >
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                <span>Create first book</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleOpenLibrary}
              className="min-h-10 rounded-md border-border px-4 text-sm shadow-xs hover:bg-foreground/[0.07] active:bg-foreground/[0.12]"
            >
              <BookOpenIcon data-icon="inline-start" aria-hidden="true" />
              <span>Open Library</span>
            </Button>
          </EmptyContent>
        </Empty>

        <NewProjectDialog
          open={newProjectOpen}
          onOpenChange={setNewProjectOpen}
          onCreated={handleProjectCreated}
          onImportInstead={importIntake.openImportPicker}
        />

        <input
          ref={importIntake.fileInputRef}
          type="file"
          accept=".docx,.md,.txt"
          aria-label="Import a .docx, .md, or .txt manuscript draft"
          className="hidden"
          onChange={importIntake.handleImportFileChange}
        />
      </>
    );
  }

  const docKey = `${book}/${page}`;
  const stored = findPage(page);
  const doc: DraftDocument = {
    bookId: book,
    pageId: page,
    title: stored?.title ?? page,
    content: stored?.content ?? "",
  };

  return (
    <EditorCanvas
      key={docKey}
      doc={doc}
      onContentChange={handleContentChange}
      onTitleChange={handleTitleChange}
    />
  );
}
