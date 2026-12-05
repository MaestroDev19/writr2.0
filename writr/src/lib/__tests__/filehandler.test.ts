import { describe, expect, it } from "bun:test";
import { strToU8, zipSync } from "fflate";

import { importFile } from "@/lib/filehandler";

function makeFile(data: Uint8Array | string, name: string, type = ""): File {
  const bytes = typeof data === "string" ? strToU8(data) : data;
  return new File([new Uint8Array(bytes)], name, { type });
}

describe("importFile security checks", () => {
  it("rejects binary files containing null bytes disguised as .txt", async () => {
    const file = makeFile(new Uint8Array([0x4d, 0x5a, 0x00, 0x90]), "fake.txt", "text/plain");
    await expect(importFile({ file, extension: "txt" })).rejects.toThrow("binary");
  });

  it("rejects invalid UTF-8 bytes disguised as .md", async () => {
    const file = makeFile(new Uint8Array([0xff, 0xfe, 0xfd]), "bad.md", "");
    await expect(importFile({ file, extension: "md" })).rejects.toThrow("UTF-8");
  });

  it("allows empty MIME on .md, returns title and extension, and strips bidi overrides", async () => {
    const file = makeFile("# Title\n\nHello \u202Eworld", "note.md", "");
    const result = await importFile({ file, extension: "md" });
    expect(result).toEqual({
      title: "note",
      content: "# Title\n\nHello world",
      extension: "md",
    });
  });

  it("rejects disallowed MIME types on .txt", async () => {
    const file = makeFile("hello", "note.txt", "application/x-msdownload");
    await expect(importFile({ file, extension: "txt" })).rejects.toThrow();
  });

  it("rejects a .docx ZIP that is missing [Content_Types].xml", async () => {
    const zipBytes = zipSync({
      "word/document.xml": strToU8("<w:document/>"),
    });
    const file = makeFile(zipBytes, "not-ooxml.docx");
    await expect(importFile({ file, extension: "docx" })).rejects.toThrow("[Content_Types].xml");
  });

  it("rejects a .docx zip bomb exceeding uncompressed XML limit", async () => {
    const hugeXml = `<w:document>${"a".repeat(21 * 1024 * 1024)}</w:document>`;
    const zipBytes = zipSync(
      {
        "[Content_Types].xml": strToU8("<Types/>"),
        "word/document.xml": strToU8(hugeXml),
      },
      { level: 9 },
    );
    const file = makeFile(zipBytes, "bomb.docx");
    await expect(importFile({ file, extension: "docx" })).rejects.toThrow("exceeds");
  });
});
