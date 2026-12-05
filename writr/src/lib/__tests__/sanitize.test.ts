import { describe, expect, it } from "bun:test";

import { normalizeIngestedText, sanitizeExportFilename } from "@/lib/sanitize";

describe("normalizeIngestedText", () => {
  it("normalizes to NFC and strips null bytes and bidi overrides", () => {
    const decomposed = ["cafe\u0301", "\u0000", " ", "\u202E", "evil", "\u2066", "text"].join("");
    const result = normalizeIngestedText(decomposed, 100);
    expect(result).toBe("caf\u00E9 eviltext");
  });

  it("throws when normalized text exceeds maxChars", () => {
    expect(() => normalizeIngestedText("abcdef", 5)).toThrow("exceeds maximum length");
  });
});

describe("sanitizeExportFilename", () => {
  it("strips path traversal, forbidden Win32 chars, and trailing dots/spaces", () => {
    expect(sanitizeExportFilename("../my:<bad>|file?.txt...  ")).toBe("my_bad_file_.txt");
  });

  it("prefixes Windows reserved device names with and without extensions", () => {
    expect(sanitizeExportFilename("CON")).toBe("_CON");
    expect(sanitizeExportFilename("nul.txt")).toBe("_nul.txt");
    expect(sanitizeExportFilename("COM9.md")).toBe("_COM9.md");
  });

  it("caps length at 120 chars and falls back to untitled when empty", () => {
    expect(sanitizeExportFilename("a".repeat(200)).length).toBe(120);
    expect(sanitizeExportFilename("...   ///")).toBe("untitled");
  });
});
