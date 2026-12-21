import * as v from "valibot";

import { nowIso } from "@/lib/utils";
import type {
  CreateNoteOptions,
  Note,
  SupersedeNoteOptions,
  SupersedeNoteResult,
} from "@/types/note";
import { CreateNoteOptionsSchema, NoteSchema, SupersedeNoteOptionsSchema } from "@/validators/note";

export function createNote(options: CreateNoteOptions): Note {
  const valid = v.parse(CreateNoteOptionsSchema, options);
  const now = nowIso();

  return {
    id: crypto.randomUUID(),
    ownerId: valid.ownerId,
    bookId: valid.bookId,
    chunkId: valid.chunkId,
    kind: valid.kind,
    source: valid.source,
    content: valid.content,
    version: 1,
    isCurrent: true,
    validFrom: now,
    supersededAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function supersedeNote(
  current: Note,
  options: SupersedeNoteOptions,
  at = nowIso(),
): SupersedeNoteResult {
  const validCurrent = v.parse(NoteSchema, current);
  if (!validCurrent.isCurrent) {
    throw new Error("Cannot supersede a note that is already superseded.");
  }
  const validNext = v.parse(SupersedeNoteOptionsSchema, options);

  const superseded: Note = {
    ...validCurrent,
    isCurrent: false,
    supersededAt: at,
    updatedAt: at,
  };

  const next: Note = {
    id: crypto.randomUUID(),
    ownerId: validCurrent.ownerId,
    bookId: validCurrent.bookId,
    chunkId: validNext.chunkId !== undefined ? validNext.chunkId : validCurrent.chunkId,
    kind: validCurrent.kind,
    source: validNext.source ?? validCurrent.source,
    content: validNext.content,
    version: validCurrent.version + 1,
    isCurrent: true,
    validFrom: at,
    supersededAt: null,
    createdAt: at,
    updatedAt: at,
  };

  return { superseded, next };
}
