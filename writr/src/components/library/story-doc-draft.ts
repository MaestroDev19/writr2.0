import * as v from "valibot";

import type { LibraryCategory, LibraryGroup } from "@/types/library";

export const LibraryCategorySchema = v.picklist([
  "story",
  "character",
  "location",
  "lore",
  "artifact",
  "research",
  "tip",
  "critique",
  "editorial",
  "other",
]);

export const NewStoryDocSchema = v.object({
  title: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Enter a title before saving to your library."),
    v.maxLength(120, "Keep titles under 120 characters."),
  ),
  category: LibraryCategorySchema,
  content: v.pipe(v.string(), v.trim()),
  tags: v.array(v.string()),
});

export function categoryToGroup(category: LibraryCategory): LibraryGroup {
  if (category === "research") return "research";
  if (category === "critique" || category === "editorial") return "critiques";
  if (category === "tip") return "tips";
  return "story";
}

export function parseTagsInput(raw: string): string[] {
  return raw
    .split(",")
    .map((part) => part.trim().replace(/^#/, "").toLowerCase())
    .filter(Boolean)
    .slice(0, 6);
}

export function buildExcerptFromContent(content: string): string {
  const clean = content.replace(/\s+/g, " ").trim();
  if (!clean) return "Add notes, details, or references for your story.";
  if (clean.length <= 140) return clean;
  return `${clean.slice(0, 137)}...`;
}

export interface DraftPreview {
  title: string;
  excerpt: string;
  content: string;
  tags: string[];
}

export function synthesizeCardFromNotes(notes: string, category: LibraryCategory): DraftPreview {
  const trimmed = notes.trim();
  const firstSentence = trimmed.split(/[.!?\n]/)[0]?.trim() ?? "";
  const words = firstSentence.split(/\s+/).filter(Boolean);
  const title = words.slice(0, 5).join(" ") || `Untitled ${category}`;
  const content = trimmed;
  const excerpt = buildExcerptFromContent(content);
  const tags = [category, "ai-draft"];
  return { title, excerpt, content, tags };
}

export interface ExtractedCandidate {
  id: string;
  title: string;
  category: LibraryCategory;
  excerpt: string;
  content: string;
  tags: string[];
  selected: boolean;
}

export function extractCandidatesFromDraft(draftText: string): ExtractedCandidate[] {
  const trimmed = draftText.trim();
  if (!trimmed) return [];

  const paragraphs = trimmed
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 20)
    .slice(0, 4);

  if (paragraphs.length === 0) {
    return [
      {
        id: "extract-1",
        title: synthesizeCardFromNotes(trimmed, "story").title,
        category: "story",
        excerpt: buildExcerptFromContent(trimmed),
        content: trimmed,
        tags: ["extracted"],
        selected: true,
      },
    ];
  }

  return paragraphs.map((paragraph, index) => {
    const category: LibraryCategory = index === 0 ? "character" : "lore";
    return {
      id: `extract-${index + 1}`,
      title: synthesizeCardFromNotes(paragraph, category).title,
      category,
      excerpt: buildExcerptFromContent(paragraph),
      content: paragraph,
      tags: ["extracted", category],
      selected: true,
    };
  });
}
