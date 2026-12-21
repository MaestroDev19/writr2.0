import * as v from "valibot";

import {
  ALLOWED_HTML_MIME_TYPES,
  BLOCK_TAGS,
  MAX_EXTRACTED_CHARS,
  MAX_WEB_BYTES,
  WEB_FETCH_TIMEOUT_MS,
} from "@/constants/sourcehandler";
import { normalizeIngestedText } from "@/lib/sanitize";
import { isTauri } from "@/lib/store";
import type { ImportedWebSource, SourceFetchOptions } from "@/types/sourcehandler";
import { SourceUrlSchema } from "@/validators/sourcehandler";

import { Readability } from "@mozilla/readability";
import { invoke } from "@tauri-apps/api/core";
import { fetch } from "@tauri-apps/plugin-http";

export function isAllowedHtmlContentType(header: string | null): boolean {
  if (!header) {
    return false;
  }
  const mime = header.split(";")[0]?.trim().toLowerCase() ?? "";
  return ALLOWED_HTML_MIME_TYPES.has(mime);
}

async function readBodyWithLimit(
  response: Response,
  maxBytes: number,
  signal: AbortSignal,
): Promise<string> {
  const declaredBytes = Number(response.headers.get("content-length") ?? "0");
  if (declaredBytes > maxBytes) {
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
    const pump = async (): Promise<void> => {
      if (signal.aborted) {
        await reader.cancel();
        throw signal.reason || new Error("Operation aborted.");
      }
      const { done, value } = await reader.read();
      if (done) return;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new Error(`Response body exceeds maximum allowed size of ${maxBytes} bytes.`);
      }
      chunks.push(decoder.decode(value, { stream: true }));
      return pump();
    };
    await pump();
    chunks.push(decoder.decode());
    return chunks.join("");
  } finally {
    reader.releaseLock();
  }
}

function withAbortSignal<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(signal.reason || new Error("Operation aborted."));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason || new Error("Operation aborted."));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

async function fetchHtml(url: string, signal: AbortSignal): Promise<string> {
  if (isTauri) {
    return withAbortSignal(invoke<string>("fetch_web_html", { url }), signal);
  }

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
  if (!isAllowedHtmlContentType(contentType)) {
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
    "script, style, noscript, iframe, [hidden], [aria-hidden='true'], [style*='display:none'], [style*='display: none']",
  )) {
    el.remove();
  }

  const parts: string[] = [];
  for (const el of doc.body.querySelectorAll("*")) {
    if (el.tagName === "P" && el.closest("li, blockquote")) {
      continue;
    }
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
  if (!article?.content) {
    throw new Error(`Failed to extract readable content from ${url}`);
  }
  return {
    title: normalizeIngestedText(article.title?.trim() || new URL(url).hostname, 500),
    content: normalizeIngestedText(htmlToMarkdown(article.content), MAX_EXTRACTED_CHARS),
  };
}

export async function fetchWebSource(options: SourceFetchOptions): Promise<ImportedWebSource> {
  const { url, signal } = options;
  const validatedUrl = v.parse(SourceUrlSchema, url);
  const timeoutSignal = AbortSignal.timeout(WEB_FETCH_TIMEOUT_MS);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
  const html = await fetchHtml(validatedUrl, requestSignal);
  const { title, content } = extractReadableContent(html, validatedUrl);

  return {
    title,
    content,
    metadata: {
      sourceUrl: validatedUrl,
      fetchedAt: new Date().toISOString(),
    },
  };
}

export function handleTextInput(input: string): string {
  return normalizeIngestedText(input, MAX_EXTRACTED_CHARS).trim();
}
