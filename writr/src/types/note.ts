export const NOTE_KINDS = [
  "style_pref",
  "canon_fact",
  "project_fact",
  "research_fact",
  "note",
] as const;

export type NoteKind = (typeof NOTE_KINDS)[number];

export const SAVE_NOTE_TOOL_KINDS = [
  "style_pref",
  "canon_fact",
  "project_fact",
  "research_fact",
] as const;

export type SaveNoteToolKind = (typeof SAVE_NOTE_TOOL_KINDS)[number];

export const NOTE_SOURCES = ["user_stated", "user_confirmed", "manual", "extracted"] as const;

export type NoteSource = (typeof NOTE_SOURCES)[number];

export const SAVE_NOTE_TOOL_SOURCES = ["user_stated", "user_confirmed"] as const;

export type SaveNoteToolSource = (typeof SAVE_NOTE_TOOL_SOURCES)[number];

export interface Note {
  id: string;
  ownerId: string;
  bookId: string | null;
  chunkId: string | null;
  kind: NoteKind;
  source: NoteSource;
  content: string;
  version: number;
  isCurrent: boolean;
  validFrom: string;
  supersededAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNoteOptions {
  ownerId: string;
  content: string;
  bookId?: string | null;
  chunkId?: string | null;
  kind?: NoteKind;
  source?: NoteSource;
}

export interface SupersedeNoteOptions {
  content: string;
  chunkId?: string | null;
  source?: NoteSource;
}

export interface SupersedeNoteResult {
  superseded: Note;
  next: Note;
}
