import * as v from "valibot";

import {
  NOTE_KINDS,
  NOTE_SOURCES,
  SAVE_NOTE_TOOL_KINDS,
  SAVE_NOTE_TOOL_SOURCES,
} from "@/types/note";
import { isValidTemporalState } from "./chunking";

const NonEmptyIdSchema = v.pipe(v.string(), v.trim(), v.minLength(1));
const PositiveIntSchema = v.pipe(v.number(), v.integer(), v.minValue(1));

export const NoteSchema = v.pipe(
  v.object({
    id: NonEmptyIdSchema,
    ownerId: NonEmptyIdSchema,
    bookId: v.nullable(NonEmptyIdSchema),
    chunkId: v.nullable(NonEmptyIdSchema),
    kind: v.picklist(NOTE_KINDS),
    source: v.picklist(NOTE_SOURCES),
    content: v.pipe(v.string(), v.trim(), v.minLength(1)),
    version: PositiveIntSchema,
    isCurrent: v.boolean(),
    validFrom: NonEmptyIdSchema,
    supersededAt: v.nullable(NonEmptyIdSchema),
    createdAt: NonEmptyIdSchema,
    updatedAt: NonEmptyIdSchema,
  }),
  v.check(
    isValidTemporalState,
    "Current notes must have supersededAt = null; superseded notes require supersededAt.",
  ),
);

export const CreateNoteOptionsSchema = v.object({
  ownerId: NonEmptyIdSchema,
  content: v.pipe(v.string(), v.trim(), v.minLength(1, "Note content is required.")),
  bookId: v.optional(v.nullable(NonEmptyIdSchema), null),
  chunkId: v.optional(v.nullable(NonEmptyIdSchema), null),
  kind: v.optional(v.picklist(NOTE_KINDS), "note"),
  source: v.optional(v.picklist(NOTE_SOURCES), "manual"),
});

export const SupersedeNoteOptionsSchema = v.object({
  content: v.pipe(v.string(), v.trim(), v.minLength(1, "Note content is required.")),
  chunkId: v.optional(v.nullable(NonEmptyIdSchema)),
  source: v.optional(v.picklist(NOTE_SOURCES)),
});

/** Boundary validator for the `save_note` agent tool defined in `prompts/tools.json`. */
export const SaveNoteToolInputSchema = v.object({
  kind: v.picklist(SAVE_NOTE_TOOL_KINDS),
  text: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(300)),
  source: v.picklist(SAVE_NOTE_TOOL_SOURCES),
});

export type SaveNoteToolInput = v.InferOutput<typeof SaveNoteToolInputSchema>;
