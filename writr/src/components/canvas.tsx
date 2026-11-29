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
      className="mx-auto flex w-full max-w-[68ch] flex-1 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-10"
    >
      <h1 className="type-heading-2 text-foreground">{doc.title}</h1>
      <p className="font-mono text-xs text-muted-foreground">
        {doc.bookId} / {doc.pageId}
      </p>
    </section>
  );
}
