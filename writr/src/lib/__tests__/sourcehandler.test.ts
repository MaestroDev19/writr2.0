import { describe, expect, it } from "bun:test";
import * as v from "valibot";

import { handleTextInput, isAllowedHtmlContentType } from "@/lib/sourcehandler";
import { SourceUrlSchema } from "@/validators/sourcehandler";

describe("SourceUrlSchema SSRF hardening", () => {
  it("accepts public https URLs", () => {
    expect(v.parse(SourceUrlSchema, "https://example.com/article")).toBe(
      "https://example.com/article",
    );
  });

  it("rejects credentialed URLs", () => {
    const withCreds = ["https://", "alice", ":", "pw", "@example.com"].join("");
    expect(() => v.parse(SourceUrlSchema, withCreds)).toThrow();
    expect(() => v.parse(SourceUrlSchema, "https://token@example.com")).toThrow();
  });

  it("rejects IPv6 loopback, ULA, link-local, and IPv4-mapped loopback", () => {
    const blocked = [
      "http://[::1]/",
      "http://[fc00::1]/",
      "http://[fd12:3456::1]/",
      "http://[fe80::1]/",
      "http://[::ffff:127.0.0.1]/",
      "http://127.0.0.1:11434/",
      "http://localhost:3000/",
      "http://169.254.169.254/latest/meta-data/",
    ];
    for (const url of blocked) {
      expect(() => v.parse(SourceUrlSchema, url)).toThrow();
    }
  });
});

describe("isAllowedHtmlContentType", () => {
  it("matches exact HTML MIME types before parameters", () => {
    expect(isAllowedHtmlContentType("text/html; charset=utf-8")).toBe(true);
    expect(isAllowedHtmlContentType("application/xhtml+xml")).toBe(true);
    expect(isAllowedHtmlContentType("image/svg+xml")).toBe(false);
    expect(isAllowedHtmlContentType("text/plain; note=text/html")).toBe(false);
    expect(isAllowedHtmlContentType(null)).toBe(false);
  });
});

describe("handleTextInput", () => {
  it("normalizes NFC and strips null bytes and bidi overrides", () => {
    expect(handleTextInput("  hello\u0000 \u202Eworld  ")).toBe("hello world");
  });
});
