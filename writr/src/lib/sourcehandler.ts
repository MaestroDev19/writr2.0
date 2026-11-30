import * as v from "valibot";

import {
  ALLOWED_PROTOCOLS,
  BLOCKED_HOST_REGEXES,
  BLOCK_TAGS,
  MAX_WEB_BYTES,
  WEB_FETCH_TIMEOUT_MS,
} from "@/constants/sourcehandler";
import { SourceUrlSchema } from "@/validators/sourcehandler";

import { Readability } from "@mozilla/readability";
import { fetch } from "@tauri-apps/plugin-http";

import { ImportedWebSource, SourceFetchOptions } from "../types/sourcehandler";

async function readBodyWithLimit(
  response: Response,
  maxBytes: number,
  signal: AbortSignal,
): Promise<string> {
  const contentByte = Number(response.headers.get("content-length"));
  if (contentByte > maxBytes) {
    throw new Error(`Response body exceeds maximum allowed size of ${maxBytes} bytes.`);
  }
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Response body is not readable.");
  }
  const decoder = new TextDecoder("utf-8");
  const chunks: string[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      if (signal.aborted) {
        await reader.cancel();
        throw signal.reason || new Error("Operation aborted.");
      }
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.length;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new Error(`Response body exceeds maximum allowed size of ${maxBytes} bytes.`);
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return chunks.join("");
  } finally {
    reader.releaseLock();
  }
}

async function fetchHtml(url: string, signal: AbortSignal): Promise<string> {
  const res = await fetch(url, {
    method: "GET",
    credentials: "omit",
    maxRedirections: 0,
    connectTimeout: WEB_FETCH_TIMEOUT_MS,
    signal,
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  const contentType = res.headers.get("content-type");
  if (
    !contentType ||
    (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml"))
  ) {
    throw new Error(`Invalid content type for ${url}: ${contentType}`);
  }
  return readBodyWithLimit(res, MAX_WEB_BYTES, signal);
}

function formatBlock(el: Element): string {
  const text = el.textContent?.trim() ?? "";
  if (!text) return "";
  if (el.tagName.startsWith("H")) {
    return `${"#".repeat(Number(el.tagName[1]))} ${text}\n\n`;
  }
  if (el.tagName === "LI") return `- ${text}\n`;
  if (el.tagName === "BLOCKQUOTE") return `> ${text}\n\n`;
  if (el.tagName === "PRE") return `\`\`\`\n${text}\n\`\`\`\n\n`;
  return `${text}\n\n`;
}

function htmlToMarkdown(contentHtml: string): string {
  const doc = new DOMParser().parseFromString(contentHtml, "text/html");
  for (const el of doc.querySelectorAll(
    "script, style, noscript, iframe, [hidden], [aria-hidden='true']",
  )) {
    el.remove();
  }

  const parts: string[] = [];
  for (const el of doc.body.querySelectorAll("*")) {
    if (BLOCK_TAGS.has(el.tagName)) {
      parts.push(formatBlock(el));
    }
  }

  return parts
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractReadableContent(html: string, url: string): { title: string; content: string } {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const article = new Readability(doc).parse();
  if (!article || !article.content) {
    throw new Error(`Failed to extract readable content from ${url}`);
  }
  return {
    title: article.title?.trim() || new URL(url).hostname,
    content: htmlToMarkdown(article.content),
  };
}

export async function fetchWebSource(options: SourceFetchOptions): Promise<ImportedWebSource> {
  const { url, signal } = options;
  const validatedUrl = v.parse(SourceUrlSchema, url);
  const timeoutSignal = AbortSignal.timeout(WEB_FETCH_TIMEOUT_MS);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
  const parsedUrl = new URL(validatedUrl);
  const html = await fetchHtml(parsedUrl.toString(), requestSignal);
  const { title, content } = extractReadableContent(html, parsedUrl.toString());
  return {
    title,
    content,
    metadata: {
      sourceUrl: parsedUrl.toString(),
      fetchedAt: new Date().toISOString(),
    },
  };
}

export function handleTextInput(input: string): string {
  return input.trim();
}
