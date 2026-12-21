import { type ChangeEvent, type RefObject, useCallback, useRef } from "react";
import { toast } from "sonner";
import * as v from "valibot";

import { importFile } from "@/lib/filehandler";
import { createProjectFromImportedText } from "@/lib/home-overview";
import type { Book, Page } from "@/types";
import { SupportedExtensionSchema } from "@/validators/filehandler";

function describeImportError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Could not import that manuscript file.";
}

async function importFileAsNewProject(file: File): Promise<{ book: Book; chapter: Page }> {
  const extension = v.parse(
    SupportedExtensionSchema,
    file.name.split(".").pop()?.toLowerCase() ?? "",
  );
  const imported = await importFile({ file, extension });
  if (!imported.content.trim()) {
    throw new Error("That file has no readable text.");
  }
  return createProjectFromImportedText(imported.title, imported.content);
}

export interface ProjectImportIntake {
  readonly fileInputRef: RefObject<HTMLInputElement | null>;
  readonly openImportPicker: () => void;
  readonly handleImportFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

export function useProjectImport(
  onImported: (created: { book: Book; chapter: Page }) => void,
): ProjectImportIntake {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openImportPicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleImportFileChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      if (!file) return;
      importFileAsNewProject(file).then(onImported, (error: unknown) => {
        toast.error(describeImportError(error));
      });
    },
    [onImported],
  );

  return { fileInputRef, openImportPicker, handleImportFileChange };
}
