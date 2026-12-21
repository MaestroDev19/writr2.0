import * as v from "valibot";

import { importFile } from "@/lib/filehandler";
import { libraryEntryBuilder } from "@/lib/library";
import { fetchWebSource } from "@/lib/sourcehandler";
import type { SupportedExtension } from "@/types/filehandler";
import type { LibraryEntry } from "@/types/library";
import { SupportedExtensionSchema } from "@/validators/filehandler";
import { SourceUrlSchema } from "@/validators/sourcehandler";

const LOCAL_OWNER_ID = "local";

export const ImportSourceModeSchema = v.picklist(["web", "text", "file"]);
export type ImportSourceMode = v.InferOutput<typeof ImportSourceModeSchema>;

export const PastedTextSourceSchema = v.object({
  title: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Enter a title for this source."),
    v.maxLength(200, "Title must be 200 characters or fewer."),
  ),
  content: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Paste or type text to save as a source."),
  ),
});

function finalizeImportedEntry(entry: LibraryEntry): LibraryEntry {
  return {
    ...entry,
    assistantStatus: "ready",
    updatedAt: "Just now",
  };
}

export function formatSourceImportError(error: unknown): string {
  if (v.isValiError(error)) {
    return error.issues[0]?.message ?? "Check your input and try again.";
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return "Could not import source. Check your input and try again.";
}

export function detectSupportedExtension(fileName: string): SupportedExtension {
  const dotIndex = fileName.lastIndexOf(".");
  const rawExt = dotIndex > 0 ? fileName.slice(dotIndex + 1).trim().toLowerCase() : "";
  const parsed = v.safeParse(SupportedExtensionSchema, rawExt);
  if (!parsed.success) {
    throw new Error("Unsupported file type. Choose a .txt, .md, or .docx document.");
  }
  return parsed.output;
}

export async function ingestWebUrlSource(
  rawUrl: string,
  customTitle?: string,
  signal?: AbortSignal,
): Promise<LibraryEntry> {
  const validatedUrl = v.parse(SourceUrlSchema, rawUrl);
  const imported = await fetchWebSource({ url: validatedUrl, signal });
  const entry = libraryEntryBuilder(imported, {
    ownerId: LOCAL_OWNER_ID,
    title: customTitle?.trim() || undefined,
    category: "research",
    group: "research",
  });
  return finalizeImportedEntry(entry);
}

export function ingestPastedTextSource(rawTitle: string, rawContent: string): LibraryEntry {
  const parsed = v.parse(PastedTextSourceSchema, {
    title: rawTitle,
    content: rawContent,
  });
  const entry = libraryEntryBuilder(parsed.content, {
    ownerId: LOCAL_OWNER_ID,
    title: parsed.title,
    category: "research",
    group: "research",
  });
  return finalizeImportedEntry(entry);
}

export async function ingestLocalFileSource(
  file: File,
  customTitle?: string,
): Promise<LibraryEntry> {
  const extension = detectSupportedExtension(file.name);
  const imported = await importFile({ file, extension });
  const entry = libraryEntryBuilder(imported, {
    ownerId: LOCAL_OWNER_ID,
    title: customTitle?.trim() || undefined,
    category: "research",
    group: "research",
  });
  return finalizeImportedEntry(entry);
}
