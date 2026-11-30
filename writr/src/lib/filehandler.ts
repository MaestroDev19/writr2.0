import { strFromU8, unzipSync } from "fflate";
import * as v from "valibot";

import { DOCX_DOCUMENT_PATH, WORD_NS, ZIP_MAGIC } from "@/constants/filehandler";
import type { FileOptions } from "@/types/filehandler";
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

async function extractDocxText(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasZipSignature(bytes)) {
    throw new Error("Invalid .docx file: missing ZIP header.");
  }

  const unzipped = unzipSync(bytes, {
    filter: (entry) => entry.name === DOCX_DOCUMENT_PATH,
  });

  const documentBytes = unzipped[DOCX_DOCUMENT_PATH];
  if (!documentBytes) {
    throw new Error("Invalid .docx file: missing word/document.xml.");
  }

  return parseDocxXml(strFromU8(documentBytes));
}

export async function importFile(fileOptions: FileOptions): Promise<string> {
  const validated = v.parse(FileOptionsSchema, fileOptions);

  if (validated.extension === "txt" || validated.extension === "md") {
    const text = await validated.file.text();
    return text.trim();
  }

  return extractDocxText(validated.file);
}
