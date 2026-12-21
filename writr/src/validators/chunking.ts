import * as v from "valibot";

import { CHUNK_LEVELS, CHUNK_SOURCE_TYPES, RAG_DOC_TYPES } from "@/types/chunking";
import { STORY_DOC_KINDS } from "@/types/draft";

export const RawChunkTextSchema = v.string();

const NonEmptyIdSchema = v.pipe(v.string(), v.trim(), v.minLength(1));
const NonNegativeIntSchema = v.pipe(v.number(), v.integer(), v.minValue(0));
const PositiveIntSchema = v.pipe(v.number(), v.integer(), v.minValue(1));

export function isValidTemporalState<
  T extends {
    isCurrent: boolean;
    supersededAt: string | null;
  },
>(input: T): boolean {
  if (input.isCurrent) {
    return input.supersededAt === null;
  }
  return typeof input.supersededAt === "string" && input.supersededAt.trim().length > 0;
}

export const RagChunkSchema = v.pipe(
  v.object({
    rowid: v.optional(PositiveIntSchema),
    id: NonEmptyIdSchema,
    ownerId: NonEmptyIdSchema,
    sourceType: v.picklist(CHUNK_SOURCE_TYPES),
    sourceId: NonEmptyIdSchema,
    bookId: v.nullable(NonEmptyIdSchema),
    kind: v.picklist(STORY_DOC_KINDS),
    docType: v.picklist(RAG_DOC_TYPES),
    chunkLevel: v.picklist(CHUNK_LEVELS),
    sectionIndex: NonNegativeIntSchema,
    sectionTitle: v.nullable(v.string()),
    chunkIndex: NonNegativeIntSchema,
    content: v.string(),
    contentHash: NonEmptyIdSchema,
    tokenCount: NonNegativeIntSchema,
    version: PositiveIntSchema,
    isCurrent: v.boolean(),
    validFrom: NonEmptyIdSchema,
    supersededAt: v.nullable(NonEmptyIdSchema),
    updatedAt: NonEmptyIdSchema,
  }),
  v.check(
    isValidTemporalState,
    "Current records must have supersededAt = null; superseded records require supersededAt.",
  ),
);

export const RagChunkSearchFilterSchema = v.object({
  ownerId: NonEmptyIdSchema,
  bookId: v.optional(v.nullable(NonEmptyIdSchema)),
  kind: v.optional(v.picklist(STORY_DOC_KINDS)),
  docType: v.optional(v.picklist(RAG_DOC_TYPES)),
  chunkLevel: v.optional(v.picklist(CHUNK_LEVELS)),
  includeSuperseded: v.optional(v.boolean(), false),
  limit: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(50)), 4),
});
