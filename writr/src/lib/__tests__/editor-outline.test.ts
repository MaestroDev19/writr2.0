import { describe, expect, it } from "bun:test";

import { extractDocumentOutline } from "@/lib/editor-outline";

describe("extractDocumentOutline", () => {
  it("returns empty array for empty or plain prose without headings", () => {
    expect(extractDocumentOutline("")).toEqual([]);
    expect(extractDocumentOutline("Just a quiet paragraph.\nAnother line.")).toEqual([]);
  });

  it("property: preserves document order, level bounds, non-empty text, and exact charOffset", () => {
    const markdown = [
      "# Act I: The Harbor",
      "Opening prose here.",
      "## Scene 1 — Dawn ##",
      "```md",
      "# Not a heading inside a code fence",
      "```",
      "### Notes on Mara",
      "#### Ignored H4",
      "## Scene 2",
    ].join("\n");

    const outline = extractDocumentOutline(markdown);
    expect(outline.map((h) => ({ level: h.level, text: h.text }))).toEqual([
      { level: 1, text: "Act I: The Harbor" },
      { level: 2, text: "Scene 1 — Dawn" },
      { level: 3, text: "Notes on Mara" },
      { level: 2, text: "Scene 2" },
    ]);

    let prevOffset = -1;
    let prevLine = 0;
    for (const item of outline) {
      expect(item.charOffset).toBeGreaterThan(prevOffset);
      expect(item.lineNumber).toBeGreaterThan(prevLine);
      expect(item.text.length).toBeGreaterThan(0);
      expect([1, 2, 3]).toContain(item.level);
      expect(markdown.slice(item.charOffset).startsWith("#".repeat(item.level))).toBe(true);
      prevOffset = item.charOffset;
      prevLine = item.lineNumber;
    }
  });
});
