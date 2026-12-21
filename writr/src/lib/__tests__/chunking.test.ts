import { describe, expect, it } from "bun:test";

import { CHUNK_SIZE_CHARS } from "@/constants/chunking";
import { chunkText } from "@/lib/chunking";

describe("chunkText", () => {
  it("returns empty array for empty or whitespace-only text", async () => {
    expect(await chunkText("   \n\r\n  ")).toEqual([]);
  });

  it("keeps separate headings and scene breaks in separate chunks with metadata", async () => {
    const doc = [
      "# Chapter 1",
      "Elena stepped onto the dock.",
      "***",
      "The harbor bell rang twice.",
      "## Harbourmaster's Office",
      "Maps covered every wall.",
    ].join("\n");

    const chunks = await chunkText(doc);
    expect(chunks.length).toBe(3);
    expect(chunks[0]?.sectionTitle).toBe("Chapter 1");
    expect(chunks[0]?.sectionIndex).toBe(0);
    expect(chunks[1]?.sectionTitle).toBeNull();
    expect(chunks[1]?.sectionIndex).toBe(1);
    expect(chunks[2]?.sectionTitle).toBe("Harbourmaster's Office");
    expect(chunks[2]?.chunkIndex).toBe(2);
  });

  it("splits unstructured wall-of-text imports without newlines within size budget", async () => {
    const sentence = "The treaty of Westmark changed trade across all five northern ports. ";
    const wallOfText = sentence.repeat(50);

    const chunks = await chunkText(wallOfText);
    expect(chunks.length).toBeGreaterThan(2);
    for (const chunk of chunks) {
      expect(chunk.content.length).toBeLessThanOrEqual(CHUNK_SIZE_CHARS);
      expect(chunk.sectionIndex).toBe(0);
      expect(chunk.sectionTitle).toBeNull();
      expect(chunk.content.includes(".")).toBe(true);
    }
    expect(chunks[chunks.length - 1]?.content.endsWith(".")).toBe(true);
  });
});
