import { type ChangeEvent, useCallback } from "react";

import { countWords } from "@/lib/manuscript-store";

export interface DraftDocument {
  bookId: string;
  pageId: string;
  title: string;
  content: string;
}

export interface EditorCanvasProps {
  doc: DraftDocument;
  onContentChange?: (content: string) => void;
}

export default function EditorCanvas({ doc, onContentChange }: EditorCanvasProps) {
  const editorId = `chapter-editor-${doc.pageId}`;
  const helperId = `${editorId}-helper`;
  const words = countWords(doc.content);

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => {
      onContentChange?.(event.target.value);
    },
    [onContentChange],
  );

  return (
    <section
      aria-label={doc.title}
      className="mx-auto flex w-full max-w-[68ch] flex-1 flex-col gap-6 px-6 py-8 sm:px-8 sm:py-12"
    >
      <header className="flex flex-col gap-2 border-b border-border pb-6">
        <h1 className="text-3xl leading-tight font-normal tracking-tight text-foreground">
          {doc.title}
        </h1>
        <div className="flex items-center justify-between gap-4 text-[11px] tracking-[0.019em] text-muted-foreground">
          <label htmlFor={editorId} className="font-medium text-foreground">
            Chapter draft
          </label>
          <p id={helperId}>
            {words} {words === 1 ? "word" : "words"} · Saves instantly, re-indexes automatically
          </p>
        </div>
      </header>
      <textarea
        id={editorId}
        aria-describedby={helperId}
        value={doc.content}
        onChange={handleChange}
        placeholder="Begin writing..."
        rows={18}
        className="min-h-[50vh] w-full flex-1 resize-none bg-transparent text-[15px] leading-[1.85] text-foreground placeholder:text-muted-foreground focus-visible:rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </section>
  );
}
