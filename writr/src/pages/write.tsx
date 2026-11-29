import { FileTextIcon } from "lucide-react";
import { useParams } from "react-router-dom";

import EditorCanvas, { type DraftDocument } from "@/components/canvas";

export default function WritePage() {
  const { book, page } = useParams<{ book?: string; page?: string }>();

  if (!book || !page) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <div className="flex size-11 items-center justify-center rounded-lg border border-border bg-canvas-soft text-muted-foreground">
          <FileTextIcon className="size-5" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="text-sm font-medium text-foreground">No draft selected</h1>
          <p className="max-w-xs text-xs text-muted-foreground">
            Open the Drafts sheet from the top-left button to pick a book or start a new chapter.
          </p>
        </div>
      </div>
    );
  }

  const docKey = `${book}/${page}`;
  const doc: DraftDocument = {
    bookId: book,
    pageId: page,
    title: page,
    content: "",
  };

  return <EditorCanvas key={docKey} doc={doc} />;
}
