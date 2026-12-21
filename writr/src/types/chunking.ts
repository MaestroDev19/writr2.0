import type { StoryDocKind } from "./draft";

export const CHUNK_SOURCE_TYPES = ["draft", "story_doc", "library"] as const;
export type ChunkSourceType = (typeof CHUNK_SOURCE_TYPES)[number];

export const CHUNK_LEVELS = ["detail", "summary"] as const;
export type ChunkLevel = (typeof CHUNK_LEVELS)[number];

export const RAG_DOC_TYPES = [
  "manuscript",
  "story_bible",
  "series_bible",
  "character",
  "world",
  "location",
  "magic_system",
  "faction",
  "timeline",
  "outline",
  "scene_card",
  "synopsis",
  "style_guide",
  "theme",
  "story",
  "lore",
  "artifact",
  "research",
  "tip",
  "critique",
  "editorial",
  "other",
] as const;

export type RagDocType = (typeof RAG_DOC_TYPES)[number];

export interface ChunkTemporalState {
  version: number;
  isCurrent: boolean;
  validFrom: string;
  supersededAt: string | null;
}

export interface TextSection {
  sectionIndex: number;
  sectionTitle: string | null;
  body: string;
}

export interface TextChunk extends Omit<TextSection, "body"> {
  chunkIndex: number;
  content: string;
}

export interface RagChunk extends ChunkTemporalState {
  rowid?: number;
  id: string;
  ownerId: string;
  sourceType: ChunkSourceType;
  sourceId: string;
  bookId: string | null;
  kind: StoryDocKind;
  docType: RagDocType;
  chunkLevel: ChunkLevel;
  sectionIndex: number;
  sectionTitle: string | null;
  chunkIndex: number;
  content: string;
  contentHash: string;
  tokenCount: number;
  updatedAt: string;
}

export interface RagChunkSearchFilter {
  ownerId: string;
  bookId?: string | null;
  kind?: StoryDocKind;
  docType?: RagDocType;
  chunkLevel?: ChunkLevel;
  includeSuperseded?: boolean;
  limit?: number;
}
