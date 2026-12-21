import * as v from "valibot";

export const STORY_DOC_KINDS = ["canon", "craft"] as const;
export type StoryDocKind = (typeof STORY_DOC_KINDS)[number];

export const STORY_DOC_TYPES = [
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
] as const;

export type StoryDocType = (typeof STORY_DOC_TYPES)[number];

export const CreateBookOptionsSchema = v.object({
  title: v.pipe(v.string(), v.trim(), v.minLength(1, "Title is required.")),
  ownerId: v.pipe(v.string(), v.trim(), v.minLength(1)),
});

export const CreatePageOptionsSchema = v.object({
  title: v.pipe(v.string(), v.trim(), v.minLength(1, "Title is required.")),
  ownerId: v.pipe(v.string(), v.trim(), v.minLength(1)),
  bookId: v.pipe(v.string(), v.trim(), v.minLength(1)),
});

export const CreateStoryDocOptionsSchema = v.object({
  title: v.pipe(v.string(), v.trim(), v.minLength(1, "Title is required.")),
  ownerId: v.pipe(v.string(), v.trim(), v.minLength(1)),
  bookId: v.pipe(v.string(), v.trim(), v.minLength(1)),
  docType: v.picklist(STORY_DOC_TYPES),
  kind: v.optional(v.picklist(STORY_DOC_KINDS)),
  aliases: v.optional(v.array(v.pipe(v.string(), v.trim(), v.minLength(1))), []),
  card: v.optional(v.pipe(v.string(), v.trim()), ""),
  content: v.optional(v.string(), ""),
});

export type CreateBookOptions = v.InferInput<typeof CreateBookOptionsSchema>;
export type CreatePageOptions = v.InferInput<typeof CreatePageOptionsSchema>;
export type CreateStoryDocOptions = v.InferInput<typeof CreateStoryDocOptionsSchema>;

export interface Book {
  id: string;
  ownerId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface Page {
  id: string;
  ownerId: string;
  bookId: string;
  title: string;
  content: string;
  isDraft: boolean;
  summary: string;
  flowBullets: string;
  flowUpdatedAtWord: number;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoryDoc {
  id: string;
  ownerId: string;
  bookId: string;
  docType: StoryDocType;
  kind: StoryDocKind;
  title: string;
  aliases: string[];
  card: string;
  content: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface BookWorkspace {
  book: Book;
  pages: Page[];
  storyDocs: StoryDoc[];
}
