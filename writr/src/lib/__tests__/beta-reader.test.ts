import { describe, expect, it } from "bun:test";
import * as v from "valibot";

import {
  buildBetaShareUrl,
  ShareChapterInputSchema,
  ShareChapterResponseSchema,
} from "@/lib/beta-reader";

describe("beta-reader share helpers", () => {
  it("validates share input and defaults expiresInDays to 7", () => {
    const parsed = v.parse(ShareChapterInputSchema, {
      title: "  Chapter 1  ",
      content: "Mara crossed the bridge.",
    });
    expect(parsed).toEqual({
      title: "Chapter 1",
      content: "Mara crossed the bridge.",
      expiresInDays: 7,
    });
  });

  it("rejects empty title or empty chapter content", () => {
    expect(() => v.parse(ShareChapterInputSchema, { title: "   ", content: "Text" })).toThrow();
    expect(() => v.parse(ShareChapterInputSchema, { title: "Ch 1", content: "" })).toThrow();
  });

  it("builds canonical beta-reader share URLs and parses upload response", () => {
    const reply = v.parse(ShareChapterResponseSchema, {
      success: true,
      message: "Chapter uploaded",
      id: "share-1",
      token: "abcdefghijk",
      expires_at: "2027-01-06T00:00:00.000Z",
    });
    expect(buildBetaShareUrl(reply.token, "https://writr2-0.vercel.app/")).toBe(
      "https://writr2-0.vercel.app/api/beta-reader/share/abcdefghijk",
    );
  });
});
