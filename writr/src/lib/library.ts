import { handleTextInput } from "@/lib/sourcehandler";
import type { ImportedFileSource } from "@/types/filehandler";
import type {
  LibraryCategory,
  LibraryEntry,
  LibraryEntryMetadata,
  LibraryGroup,
} from "@/types/library";
import type { ImportedWebSource } from "@/types/sourcehandler";

export type LibrarySourceInput = string | ImportedWebSource | ImportedFileSource;

export interface LibraryEntryBuilderOptions {
  ownerId: string;
  title?: string;
  category?: LibraryCategory;
  group?: LibraryGroup;
  tags?: string[];
}

const MAX_EXCERPT_CHARS = 160;

function isWebSource(input: LibrarySourceInput): input is ImportedWebSource {
  return typeof input !== "string" && "metadata" in input;
}

function defaultGroupForCategory(category: LibraryCategory): LibraryGroup {
  if (category === "research") return "research";
  if (category === "critique" || category === "editorial") return "critiques";
  if (category === "tip") return "tips";
  return "story";
}

function buildExcerpt(content: string): string {
  const compact = content.replace(/\s+/g, " ").trim();
  if (compact.length <= MAX_EXCERPT_CHARS) {
    return compact;
  }
  return `${compact.slice(0, MAX_EXCERPT_CHARS - 3).trimEnd()}...`;
}

export function metadataBuilder(
  input: LibrarySourceInput,
  createdAt = new Date().toISOString(),
): LibraryEntryMetadata {
  if (typeof input === "string") {
    return { source: "manual", createdAt };
  }
  if (isWebSource(input)) {
    return {
      source: "web",
      sourceUrl: input.metadata.sourceUrl,
      fetchedAt: input.metadata.fetchedAt,
      createdAt,
    };
  }
  return {
    source: "manual",
    fileName: `${input.title}.${input.extension}`,
    extension: input.extension,
    createdAt,
  };
}

export function libraryEntryBuilder(
  input: LibrarySourceInput,
  options: LibraryEntryBuilderOptions,
): LibraryEntry {
  const now = new Date().toISOString();
  const content = typeof input === "string" ? handleTextInput(input) : input.content;
  const fallbackTitle = typeof input === "string" ? "Untitled Note" : input.title;
  const category = options.category ?? (isWebSource(input) ? "research" : "other");

  return {
    id: crypto.randomUUID(),
    ownerId: options.ownerId,
    title: options.title?.trim() || fallbackTitle,
    category,
    excerpt: buildExcerpt(content),
    content,
    tags: options.tags ?? [],
    group: options.group ?? defaultGroupForCategory(category),
    assistantStatus: "reading",
    metadata: metadataBuilder(input, now),
    chunkCount: 0,
    updatedAt: now,
  };
}
