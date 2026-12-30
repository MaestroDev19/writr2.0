import { Share2Icon } from "lucide-react";
import {
  type ChangeEvent,
  type KeyboardEvent,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import * as v from "valibot";

import { ShareChapterDialog } from "@/components/share-chapter-dialog";
import { Button } from "@/components/ui/button";
import { type SharedChapterLink, useShareChapterMutation } from "@/lib/beta-reader";
import { extractDocumentOutline, type OutlineHeading } from "@/lib/editor-outline";
import { countWords } from "@/lib/manuscript-store";
import { cn } from "@/lib/utils";

const TitleDraftSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(120));

export interface DraftDocument {
  bookId: string;
  pageId: string;
  title: string;
  content: string;
}

export interface EditorCanvasProps {
  doc: DraftDocument;
  onContentChange?: (content: string) => void;
  onTitleChange?: (title: string) => void;
}

interface OutlineTickButtonProps {
  heading: OutlineHeading;
  onJump: (offset: number) => void;
}

function OutlineHeadingItem({ heading, onJump }: OutlineTickButtonProps) {
  const handleClick = useCallback(() => {
    onJump(heading.charOffset);
  }, [heading.charOffset, onJump]);

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        "flex w-full items-center rounded-xs px-2 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-foreground/[0.07] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        heading.level === 1 && "font-medium text-foreground",
        heading.level === 2 && "ps-4",
        heading.level === 3 && "ps-6",
      )}
    >
      <span className="truncate">{heading.text}</span>
    </button>
  );
}

interface DocumentOutlineRailProps {
  headings: readonly OutlineHeading[];
  onJump: (offset: number) => void;
}

function DocumentOutlineRail({ headings, onJump }: DocumentOutlineRailProps) {
  if (headings.length === 0) return null;

  return (
    <aside
      aria-label="Chapter outline"
      className="group/rail fixed end-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-end xl:flex"
    >
      <div
        aria-hidden="true"
        className="flex flex-col items-end gap-2.5 py-2 ps-4 pe-1 transition-opacity duration-150 group-hover/rail:opacity-0 group-focus-within/rail:opacity-0"
      >
        {headings.map((heading) => (
          <span
            key={heading.id}
            className={cn(
              "h-[2px] rounded-full bg-foreground/25 transition-colors",
              heading.level === 1 && "w-4 bg-foreground/45",
              heading.level === 2 && "w-3",
              heading.level === 3 && "w-2",
            )}
          />
        ))}
      </div>

      <nav className="pointer-events-none absolute end-0 top-1/2 w-56 -translate-y-1/2 rounded-lg border border-border bg-popover/95 p-1.5 opacity-0 shadow-md backdrop-blur-sm transition-opacity duration-150 group-hover/rail:pointer-events-auto group-hover/rail:opacity-100 group-focus-within/rail:pointer-events-auto group-focus-within/rail:opacity-100">
        <div className="px-2 py-1 text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
          On this page
        </div>
        <div className="flex max-h-72 flex-col overflow-y-auto">
          {headings.map((heading) => (
            <OutlineHeadingItem key={heading.id} heading={heading} onJump={onJump} />
          ))}
        </div>
      </nav>
    </aside>
  );
}

function resizeTextarea(node: HTMLTextAreaElement | null): void {
  if (!node) return;
  node.style.height = "auto";
  node.style.height = `${node.scrollHeight}px`;
}

export default function EditorCanvas({
  doc,
  onContentChange,
  onTitleChange,
}: EditorCanvasProps) {
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareResult, setShareResult] = useState<SharedChapterLink | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const titleRef = useRef<HTMLTextAreaElement | null>(null);
  const shareMutation = useShareChapterMutation();

  const displayTitle = titleDraft ?? doc.title;
  const editorId = `chapter-editor-${doc.pageId}`;
  const titleId = `chapter-title-${doc.pageId}`;
  const words = useMemo(() => countWords(doc.content), [doc.content]);
  const outline = useMemo(() => extractDocumentOutline(doc.content), [doc.content]);

  const attachTitleRef = useCallback((node: HTMLTextAreaElement | null) => {
    titleRef.current = node;
    resizeTextarea(node);
  }, []);

  const attachBodyRef = useCallback((node: HTMLTextAreaElement | null) => {
    bodyRef.current = node;
    resizeTextarea(node);
  }, []);

  const commitTitle = useCallback(
    (raw: string) => {
      const parsed = v.safeParse(TitleDraftSchema, raw);
      if (parsed.success && parsed.output !== doc.title) {
        onTitleChange?.(parsed.output);
      }
      setTitleDraft(null);
    },
    [doc.title, onTitleChange],
  );

  const handleTitleChange = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => {
    const cleaned = event.target.value.replace(/\r?\n/g, " ");
    setTitleDraft(cleaned);
    resizeTextarea(event.target);
  }, []);

  const handleTitleBlur = useCallback(() => {
    if (titleDraft !== null) {
      commitTitle(titleDraft);
    }
  }, [commitTitle, titleDraft]);

  const handleTitleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commitTitle(titleDraft ?? doc.title);
        bodyRef.current?.focus();
      } else if (event.key === "Escape") {
        event.preventDefault();
        setTitleDraft(null);
        titleRef.current?.blur();
      }
    },
    [commitTitle, doc.title, titleDraft],
  );

  const handleBodyChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => {
      resizeTextarea(event.target);
      onContentChange?.(event.target.value);
    },
    [onContentChange],
  );

  const handleJumpToOffset = useCallback((offset: number) => {
    const body = bodyRef.current;
    if (!body) return;
    body.focus();
    body.setSelectionRange(offset, offset);
  }, []);

  const runShareUpload = useCallback(() => {
    setShareError(null);
    setShareResult(null);
    shareMutation.mutate(
      { title: displayTitle.trim() || doc.title, content: doc.content },
      {
        onSuccess: (result) => {
          setShareResult(result);
        },
        onError: (error) => {
          setShareError(error instanceof Error ? error.message : "Could not generate share link.");
        },
      },
    );
  }, [displayTitle, doc.content, doc.title, shareMutation]);

  const handleShare = useCallback(() => {
    if (!doc.content.trim()) {
      toast.info("Write some text before sharing this chapter.");
      return;
    }
    setShareDialogOpen(true);
    runShareUpload();
  }, [doc.content, runShareUpload]);

  const shareDialogState = useMemo(
    () => ({
      isPending: shareMutation.isPending,
      error: shareError,
      result: shareResult,
    }),
    [shareError, shareMutation.isPending, shareResult],
  );

  return (
    <div
      data-chapter-id={doc.pageId}
      className="relative flex min-h-full w-full flex-1 flex-col bg-canvas"
    >
      <div className="sticky top-0 z-10 flex h-10 shrink-0 items-center justify-between gap-4 bg-canvas/85 px-6 text-xs text-muted-foreground backdrop-blur-sm sm:px-8">
        <span className="truncate font-normal text-muted-foreground">{doc.title}</span>
        <div className="flex shrink-0 items-center gap-3 tabular-nums">
          <div className="flex items-center gap-2">
            <span>
              {words} {words === 1 ? "word" : "words"}
            </span>
            <span aria-hidden="true" className="text-foreground/25">
              ·
            </span>
            <span>Saved</span>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleShare}
            className="h-7 gap-1.5 rounded-sm px-2.5 text-xs font-medium text-foreground hover:bg-foreground/[0.07]"
          >
            <Share2Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Share</span>
          </Button>
        </div>
      </div>

      <article
        aria-label={doc.title}
        className="mx-auto flex w-full max-w-[708px] flex-1 flex-col px-6 pt-12 pb-36 sm:px-10 sm:pt-20"
      >
        <h1 className="sr-only">{doc.title}</h1>

        <label htmlFor={titleId} className="sr-only">
          Chapter title
        </label>
        <textarea
          ref={attachTitleRef}
          id={titleId}
          rows={1}
          readOnly={!onTitleChange}
          value={displayTitle}
          onChange={handleTitleChange}
          onBlur={handleTitleBlur}
          onKeyDown={handleTitleKeyDown}
          placeholder="Untitled"
          aria-label="Chapter title"
          className="w-full resize-none overflow-hidden border-0 bg-transparent p-0 font-heading text-[32px] leading-[1.15] font-bold tracking-[-0.028em] text-foreground placeholder:text-muted-foreground/45 outline-none focus:outline-none focus:ring-0 sm:text-[40px] [field-sizing:content]"
        />

        <label htmlFor={editorId} className="sr-only">
          Chapter draft
        </label>
        <textarea
          ref={attachBodyRef}
          id={editorId}
          value={doc.content}
          onChange={handleBodyChange}
          placeholder="Begin writing..."
          rows={12}
          className="mt-5 min-h-[65vh] w-full flex-1 resize-none overflow-hidden border-0 bg-transparent p-0 text-[16px] leading-[1.75] text-foreground/95 placeholder:text-muted-foreground/55 outline-none focus:outline-none focus:ring-0 [field-sizing:content]"
        />
      </article>

      <DocumentOutlineRail headings={outline} onJump={handleJumpToOffset} />

      <ShareChapterDialog
        open={shareDialogOpen}
        chapterTitle={displayTitle.trim() || doc.title}
        state={shareDialogState}
        onOpenChange={setShareDialogOpen}
        onRetry={runShareUpload}
      />
    </div>
  );
}
