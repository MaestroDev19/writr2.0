export type StoryDocKind = "canon" | "craft";

export type StoryDocType =
  | "story_bible"
  | "series_bible"
  | "character"
  | "world"
  | "location"
  | "magic_system"
  | "faction"
  | "timeline"
  | "outline"
  | "scene_card"
  | "synopsis"
  | "style_guide"
  | "theme";

export interface Book {
  id: string;
  ownerId: string;
  title: string;
  position: number;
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
