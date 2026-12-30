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

export const BETA_READER_CSS = `:root{--bg:#f8f8f7;--fg:#18181b;--muted:#efeff0;--muted-fg:#615d59;--border:#e4e4e7;--accent:#1d4ed8;--radius:.5rem;--font-body:"Space Grotesk",system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;--font-mono:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;--typeset-size:1.0625rem;--typeset-leading:1.8;--typeset-flow:1.35em}
@media(prefers-color-scheme:dark){:root{--bg:#111113;--fg:#f4f4f5;--muted:#1c1c1f;--muted-fg:#a1a1aa;--border:#27272a;--accent:#60a5fa;--typeset-leading:1.85}}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0;min-height:100%;overflow-x:clip;background:var(--bg);color:var(--fg);font-family:var(--font-body);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.reader-bar{border-bottom:1px solid var(--border);background:var(--bg)}
.reader-bar-inner{max-width:66ch;margin-inline:auto;padding:.85rem 1.5rem;display:flex;align-items:center;justify-content:space-between;gap:1rem;font-size:.75rem;color:var(--muted-fg)}
.reader-brand{font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--fg)}
.chapter-shell{width:100%;max-width:66ch;margin-inline:auto;padding:clamp(2.5rem,7vw,4.75rem) 1.5rem 5rem}
.typeset{font-family:var(--font-body);font-size:var(--typeset-size);line-height:var(--typeset-leading);color:var(--fg)}
.typeset h1{font-size:clamp(1.875rem,4vw,2.625rem);font-weight:700;letter-spacing:-.03em;line-height:1.15;margin:0 0 2rem;text-wrap:balance;overflow-wrap:break-word}
.typeset h2{font-size:1.45em;font-weight:600;letter-spacing:-.02em;line-height:1.25;margin:2.2em 0 0}
.typeset h3{font-size:1.2em;font-weight:600;letter-spacing:-.015em;line-height:1.3;margin:1.8em 0 0}
.typeset h4,.typeset h5,.typeset h6{font-size:1.05em;font-weight:600;margin:1.4em 0 0}
.typeset p,.typeset ul,.typeset ol,.typeset blockquote,.typeset pre,.typeset table,.typeset hr{margin:var(--typeset-flow) 0 0}
.typeset article>:first-child{margin-top:0}
.typeset a{color:var(--accent);text-decoration:underline;text-underline-offset:.2em}
.typeset strong,.typeset b{font-weight:600}
.typeset ul,.typeset ol{padding-inline-start:1.5em}
.typeset li+li{margin-top:.45em}
.typeset blockquote{padding:.15em 0 .15em 1.25em;border-inline-start:3px solid var(--border);color:var(--muted-fg);font-style:italic}
.typeset hr{border:0;border-top:1px solid var(--border);margin:2.25em 0}
.typeset code{font-family:var(--font-mono);font-size:.875em;background:var(--muted);padding:.15em .4em;border-radius:4px}
.typeset pre{font-family:var(--font-mono);font-size:.875em;line-height:1.65;background:var(--muted);padding:1rem 1.2rem;border-radius:var(--radius);overflow-x:auto}
.typeset pre code{background:transparent;padding:0}
.typeset table{width:100%;border-collapse:collapse;font-size:.9375em}
.typeset th,.typeset td{text-align:start;padding:.65em .8em;border-top:1px solid var(--border)}
.typeset th{font-weight:600;border-top:0;border-bottom:1px solid var(--border)}
.reader-footer{margin-top:4rem;padding-top:1.5rem;border-top:1px solid var(--border);font-size:.75rem;color:var(--muted-fg)}
@media(max-width:640px){.typeset{--typeset-size:1rem;--typeset-leading:1.72}}`;

function countChapterWords(content: string): number {
  return content.match(/\S+/g)?.length ?? 0;
}

export function markdownRenderChapter(input: Omit<BetaSharePublicView, "expires_at">): string {
  const chapter = { title: md.utils.escapeHtml(input.title), content: md.render(input.content) };
  const words = countChapterWords(input.content);
  const minutes = Math.max(1, Math.ceil(words / 230));
  const wordLabel = words === 1 ? "1 word" : `${words.toLocaleString("en-US")} words`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>${chapter.title} — Writr Beta Reader</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="/static/typeset.css" />
    <style>${BETA_READER_CSS}</style>
  </head>
  <body>
    <header class="reader-bar">
      <div class="reader-bar-inner">
        <span class="reader-brand">Writr · Beta Reader</span>
        <span>${wordLabel} · ${minutes} min read</span>
      </div>
    </header>
    <main class="chapter-shell typeset typeset-reading">
      <h1>${chapter.title}</h1>
      <article>${chapter.content}</article>
      <footer class="reader-footer">
        Private beta-reader snapshot shared with Writr.
      </footer>
    </main>
  </body>
</html>`;
}
