import { Unzip, UnzipInflate, UnzipPassThrough } from "fflate";
import * as v from "valibot";

import {
  DOCX_CONTENT_TYPES_PATH,
  DOCX_DOCUMENT_PATH,
  MAX_DOCX_XML_BYTES,
  MAX_EXTRACTED_CHARS,
  STREAM_UNZIP_SLICE_BYTES,
  WORD_NS,
  ZIP_MAGIC,
} from "@/constants/filehandler";
import { normalizeIngestedText } from "@/lib/sanitize";
import type { FileOptions, ImportedFileSource, SupportedExtension } from "@/types/filehandler";
import { FileOptionsSchema } from "@/validators/filehandler";

function hasZipSignature(bytes: Uint8Array): boolean {
  if (bytes.length < ZIP_MAGIC.length) {
    return false;
  }

  return ZIP_MAGIC.every((byte, index) => bytes[index] === byte);
}

function extractParagraphText(paragraph: Element): string {
  const textNodes = paragraph.getElementsByTagNameNS(WORD_NS, "t");
  const parts: string[] = [];

  for (const node of textNodes) {
    if (node.textContent) {
      parts.push(node.textContent);
    }
  }

  return parts.join("");
}

function parseDocxXml(xml: string): string {
  const parsed = new DOMParser().parseFromString(xml, "application/xml");
  if (parsed.querySelector("parsererror")) {
    throw new Error("Invalid .docx file: malformed document XML.");
  }

  const paragraphs = parsed.getElementsByTagNameNS(WORD_NS, "p");
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const line = extractParagraphText(paragraph).trim();
    if (line.length > 0) {
      lines.push(line);
    }
  }

  return lines.join("\n\n");
}

function streamDocxDocumentXml(bytes: Uint8Array, maxXmlBytes: number): string {
  let hasContentTypes = false;
  let foundDocument = false;
  let totalBytes = 0;
  let streamError: Error | null = null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const parts: string[] = [];

  const unzipper = new Unzip((entry) => {
    if (entry.name === DOCX_CONTENT_TYPES_PATH) {
      hasContentTypes = true;
      return;
    }
    if (entry.name !== DOCX_DOCUMENT_PATH) {
      return;
    }
    foundDocument = true;
    if (entry.originalSize !== undefined && entry.originalSize > maxXmlBytes) {
      streamError = new Error("Invalid .docx file: document XML exceeds size limit.");
      return;
    }
    entry.ondata = (err, chunk, final) => {
      if (streamError) return;
      if (err) {
        streamError = new Error(`Invalid .docx file: ${err.message}`);
        return;
      }
      totalBytes += chunk.byteLength;
      if (totalBytes > maxXmlBytes) {
        entry.terminate();
        streamError = new Error("Invalid .docx file: document XML exceeds size limit.");
        return;
      }
      parts.push(decoder.decode(chunk, { stream: !final }));
    };
    entry.start();
  });

  unzipper.register(UnzipInflate);
  unzipper.register(UnzipPassThrough);

  for (let offset = 0; offset < bytes.length && !streamError; offset += STREAM_UNZIP_SLICE_BYTES) {
    const end = Math.min(offset + STREAM_UNZIP_SLICE_BYTES, bytes.length);
    unzipper.push(bytes.subarray(offset, end), end === bytes.length);
  }

  if (streamError) throw streamError;
  if (!hasContentTypes) throw new Error("Invalid .docx file: missing [Content_Types].xml.");
  if (!foundDocument) throw new Error("Invalid .docx file: missing word/document.xml.");
  return parts.join("");
}

async function readUtf8Text(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.includes(0x00)) {
    throw new Error("Invalid text file: binary content detected.");
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("Invalid text file: malformed UTF-8 encoding.");
  }
}

async function extractDocxText(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasZipSignature(bytes)) {
    throw new Error("Invalid .docx file: missing ZIP header.");
  }

  const xml = streamDocxDocumentXml(bytes, MAX_DOCX_XML_BYTES);
  return parseDocxXml(xml);
}

function extractTitle(fileName: string, extension: SupportedExtension): string {
  const suffix = `.${extension}`;
  const stripped = fileName.toLowerCase().endsWith(suffix)
    ? fileName.slice(0, -suffix.length)
    : fileName;
  return normalizeIngestedText(stripped, 200).trim() || "Untitled";
}

export async function importFile(fileOptions: FileOptions): Promise<ImportedFileSource> {
  const validated = v.parse(FileOptionsSchema, fileOptions);
  const raw =
    validated.extension === "docx"
      ? await extractDocxText(validated.file)
      : await readUtf8Text(validated.file);

  return {
    title: extractTitle(validated.file.name, validated.extension),
    content: normalizeIngestedText(raw, MAX_EXTRACTED_CHARS).trim(),
    extension: validated.extension,
  };
}
