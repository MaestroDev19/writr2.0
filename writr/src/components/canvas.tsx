export interface DraftDocument {
  bookId: string;
  pageId: string;
  title: string;
  content: string;
}

export interface EditorCanvasProps {
  doc: DraftDocument;
}

export default function EditorCanvas({ doc }: EditorCanvasProps) {
  return (
    <section
      aria-label={doc.title}
      className="mx-auto flex w-full max-w-[68ch] flex-1 flex-col gap-6 px-6 py-8 sm:px-8 sm:py-12"
    >
      <header className="flex flex-col gap-2 border-b border-border pb-6">
        <h1 className="text-3xl leading-tight font-normal tracking-tight text-foreground">
          {doc.title}
        </h1>
        <p className="text-[11px] tracking-[0.019em] text-muted-foreground">
          {doc.bookId} / {doc.pageId}
        </p>
      </header>
      {doc.content && (
        <div className="text-[15px] leading-[1.85] whitespace-pre-wrap text-ink-secondary">
          {doc.content}
        </div>
      )}
    </section>
  );
}
