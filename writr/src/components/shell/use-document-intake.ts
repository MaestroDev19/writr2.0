import { type ChangeEvent, type RefObject, useCallback, useRef } from "react";
import { toast } from "sonner";
import * as v from "valibot";

import { importFile } from "@/lib/filehandler";
import { addChapter } from "@/lib/manuscript-store";
import type { Page } from "@/types";
import { SupportedExtensionSchema } from "@/validators/filehandler";

function describeFailure(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

async function importFileAsChapter(file: File): Promise<Page> {
  const extension = v.parse(
    SupportedExtensionSchema,
    file.name.split(".").pop()?.toLowerCase() ?? "",
  );
  const imported = await importFile({ file, extension });
  if (!imported.content) {
    throw new Error("That file has no readable text.");
  }
  return addChapter(imported.title, imported.content);
}

export interface DocumentIntake {
  fileInputRef: RefObject<HTMLInputElement | null>;
  openFilePicker: () => void;
  handleFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

/** Turns picked .docx, .md, and .txt files into chapters in the active book. */
export function useDocumentIntake(onCreated: (page: Page) => void): DocumentIntake {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      if (!file) return;
      importFileAsChapter(file).then(onCreated, (error: unknown) => {
        toast.error(describeFailure(error, "Could not import that file."));
      });
    },
    [onCreated],
  );

  return { fileInputRef, openFilePicker, handleFileChange };
}
