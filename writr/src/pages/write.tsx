import { ArrowLeftIcon, BookOpenIcon, FileTextIcon, PlusIcon } from "lucide-react";
import { useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";

import EditorCanvas, { type DraftDocument } from "@/components/canvas";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { recordWorkspacePath } from "@/lib/history-store";
import { buildWriteChapterPath } from "@/lib/home-overview";
import { addChapter, findPage, saveChapterContent, useManuscript } from "@/lib/manuscript-store";

export default function WritePage() {
  const navigate = useNavigate();
  const manuscript = useManuscript();
  const { book, page } = useParams<{ book?: string; page?: string }>();
  const hasActiveBook = manuscript.activeBookId !== null;

  const handleOpenLibrary = useCallback(() => {
    recordWorkspacePath("/workspace/library");
    void navigate("/workspace/library");
  }, [navigate]);

  const handleGoHome = useCallback(() => {
    void navigate("/home");
  }, [navigate]);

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

  if (!book || !page) {
    return (
      <Empty className="border-0 px-6 py-16">
        <EmptyHeader>
          <EmptyMedia
            variant="icon"
            className="rounded-none border border-border bg-canvas-soft text-muted-foreground"
          >
            <FileTextIcon className="size-5" aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle className="text-base font-normal tracking-tight text-foreground">
            {hasActiveBook ? "No chapter selected" : "No book open yet"}
          </EmptyTitle>
          <EmptyDescription className="text-[13px] leading-relaxed text-muted-foreground">
            {hasActiveBook
              ? "Pick a chapter from the sidebar, or start Chapter 1 in this book."
              : "Head to Studio Home to create your first book or import an existing manuscript."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex flex-wrap items-center justify-center gap-2.5">
          {hasActiveBook ? (
            <Button
              type="button"
              size="sm"
              onClick={handleCreateFirstChapter}
              className="h-9 rounded-none px-4 shadow-none"
            >
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              <span>Start Chapter 1</span>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={handleGoHome}
              className="h-9 rounded-none px-4 shadow-none"
            >
              <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
              <span>Go to Studio Home</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleOpenLibrary}
            className="h-9 rounded-none border-border px-4 shadow-none hover:bg-foreground/[0.07] active:bg-foreground/[0.12]"
          >
            <BookOpenIcon data-icon="inline-start" aria-hidden="true" />
            <span>Open Library</span>
          </Button>
        </EmptyContent>
      </Empty>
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

  return <EditorCanvas key={docKey} doc={doc} onContentChange={handleContentChange} />;
}
