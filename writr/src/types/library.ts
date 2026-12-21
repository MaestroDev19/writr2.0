import type { ChunkTemporalState, RagDocType } from "./chunking";
import type { SupportedExtension } from "./filehandler";
import type { WebSourceMetadata } from "./sourcehandler";

export type LibraryCategory =
  | "story"
  | "character"
  | "location"
  | "lore"
  | "artifact"
  | "research"
  | "tip"
  | "critique"
  | "editorial"
  | "other";

export type LibraryGroup = "story" | "research" | "critiques" | "tips";

export type LibraryGroupFilter = "all" | LibraryGroup;

export type LibraryViewMode = "grid" | "list";

export type LibraryAssistantStatus = "ready" | "reading" | "error";

export const LIBRARY_CATEGORY_LABELS: Record<LibraryCategory, string> = {
  story: "Story Doc",
  character: "Character",
  location: "Location",
  lore: "Lore",
  artifact: "Artifact",
  research: "Research",
  tip: "Writing Tip",
  critique: "Critique",
  editorial: "Editorial",
  other: "Note",
};

export const LIBRARY_GROUP_FILTERS: readonly { value: LibraryGroupFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "story", label: "Story" },
  { value: "research", label: "Research" },
  { value: "critiques", label: "Critiques" },
  { value: "tips", label: "Tips" },
];

export const LIBRARY_ASSISTANT_STATUS_COPY: Record<
  LibraryAssistantStatus,
  { label: string; description: string }
> = {
  ready: {
    label: "Ready for AI",
    description: "Your writing assistant can read and reference this.",
  },
  reading: {
    label: "Reading...",
    description: "Preparing this note so your assistant can use it.",
  },
  error: {
    label: "Couldn't read",
    description: "Something went wrong. Try again to share this with your assistant.",
  },
};

export type LibrarySourceType = "web" | "manual";

export interface LibraryEntryMetadata extends Partial<WebSourceMetadata> {
  source: LibrarySourceType;
  createdAt: string;
  fileName?: string;
  extension?: SupportedExtension;
}

export interface LibraryEntry {
  id: string;
  ownerId: string;
  title: string;
  category: LibraryCategory;
  excerpt: string;
  content: string;
  tags: string[];
  group: LibraryGroup;
  assistantStatus: LibraryAssistantStatus;
  metadata?: LibraryEntryMetadata;
  chunkCount: number;
  updatedAt: string;
}
export interface LibraryEntryChunk extends ChunkTemporalState {
  id: string;
  libraryEntryId: string;
  docType?: RagDocType;
  sectionIndex: number;
  sectionTitle: string | null;
  chunkIndex: number;
  content: string;
  contentHash: string;
  tokenCount: number;
  createdAt: string;
  updatedAt: string;
}
