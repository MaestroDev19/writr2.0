import MarkdownIt from "markdown-it";
import * as v from "valibot";

import { randomBytes } from "node:crypto";

import type { BetaReaderResponse, BetaSharePublicView } from "../types/beta-reader.types.js";

const MAX_TITLE_CHARS = 200;
const MAX_CONTENT_CHARS = 200_000;
const DEFAULT_EXPIRES_DAYS = 7;
const MAX_EXPIRES_DAYS = 30;
const MS_PER_DAY = 86_400_000;

export const CreateBetaShareSchema = v.object({
  title: v.pipe(
    v.string("Title is required"),
    v.trim(),
    v.minLength(1, "Title cannot be empty"),
    v.maxLength(MAX_TITLE_CHARS, "Title must be 200 characters or less"),
  ),
  content: v.pipe(
    v.string("Chapter content is required"),
    v.minLength(1, "Chapter content cannot be empty"),
    v.maxLength(MAX_CONTENT_CHARS, "Chapter content exceeds 200,000 characters"),
  ),
  expiresInDays: v.optional(
    v.pipe(
      v.number("expiresInDays must be a number"),
      v.integer("expiresInDays must be a whole number"),
      v.minValue(1, "Link must stay active for at least 1 day"),
      v.maxValue(MAX_EXPIRES_DAYS, "Link cannot exceed 30 days"),
    ),
    DEFAULT_EXPIRES_DAYS,
  ),
});

const ShareTokenSchema = v.pipe(
  v.string("Share token is required"),
  v.trim(),
  v.minLength(11, "Invalid share token"),
  v.maxLength(128, "Invalid share token"),
);

export const ShareTokenParamSchema = v.object({
  token: ShareTokenSchema,
});

export const ShareIdParamSchema = v.object({
  id: v.pipe(v.string("Share ID is required"), v.uuid("Invalid share ID")),
});

export const SharedChapterLookupSchema = v.object({
  title: v.nullable(v.string()),
  content: v.nullable(v.string()),
  expires_at: v.string(),
});

export const BetaShareRowSchema = v.object({
  id: v.string(),
  owner_id: v.string(),
  token: v.string(),
  title: v.string(),
  content: v.string(),
  expires_at: v.string(),
  created_at: v.string(),
});

export type CreateBetaShareInput = v.InferOutput<typeof CreateBetaShareSchema>;
export type BetaShareRow = v.InferOutput<typeof BetaShareRowSchema>;

const UserIdSchema = v.pipe(v.string(), v.trim(), v.minLength(1));
const md = new MarkdownIt({ html: false, linkify: false, breaks: true });

export function computeExpiresAtIso(expiresInDays: number, now = new Date()): string {
  return new Date(now.getTime() + expiresInDays * MS_PER_DAY).toISOString();
}

export function generateShareToken(): string {
  return randomBytes(8).toString("base64url");
}

export function bundleBetaReaderInput(
  input: CreateBetaShareInput,
  ownerId: string,
): Omit<BetaReaderResponse, "id" | "created_at"> {
  return {
    owner_id: v.parse(UserIdSchema, ownerId),
    token: generateShareToken(),
    title: input.title,
    content: input.content,
    expires_at: computeExpiresAtIso(input.expiresInDays),
  };
}

export function markdownRenderChapter(input: Omit<BetaSharePublicView, "expires_at">): string {
  const chapter = { title: md.utils.escapeHtml(input.title), content: md.render(input.content) };
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>${chapter.title}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="/static/typeset.css" />
  </head>
  <body>
    <main class="chapter-shell typeset typeset-reading">
      <h1>${chapter.title}</h1>
      <article>${chapter.content}</article>
    </main>
  </body>
</html>`;
}
