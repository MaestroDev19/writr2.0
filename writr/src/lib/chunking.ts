import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import * as v from "valibot";

import {
  CHUNK_OVERLAP_CHARS,
  CHUNK_SIZE_CHARS,
  FIRST_HEADING_REGEX,
  SECTION_SPLIT_REGEX,
} from "@/constants/chunking";
import { sanitizeTextForRag } from "@/lib/sanitize";
import type { TextChunk, TextSection } from "@/types/chunking";
import { RawChunkTextSchema } from "@/validators/chunking";

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: CHUNK_SIZE_CHARS,
  chunkOverlap: CHUNK_OVERLAP_CHARS,
});

export function normalizeText(text: string): string {
  const valid = v.parse(RawChunkTextSchema, text);
  return sanitizeTextForRag(valid).trim();
}

export function splitIntoSections(cleanText: string): TextSection[] {
  return cleanText
    .split(SECTION_SPLIT_REGEX)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((body, sectionIndex) => ({
      sectionIndex,
      sectionTitle: FIRST_HEADING_REGEX.exec(body)?.[1]?.trim() ?? null,
      body,
    }));
}

export async function chunkText(text: string): Promise<TextChunk[]> {
  const sections = splitIntoSections(normalizeText(text));
  const splitPerSection = await Promise.all(
    sections.map(async (section) => {
      const pieces = await splitter.splitText(section.body);
      return pieces
        .map((piece) => piece.trim())
        .filter(Boolean)
        .map((content) => ({
          sectionIndex: section.sectionIndex,
          sectionTitle: section.sectionTitle,
          content,
        }));
    }),
  );

  return splitPerSection.flat().map((item, chunkIndex) => ({
    ...item,
    chunkIndex,
  }));
}
