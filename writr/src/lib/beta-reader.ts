import { useMutation } from "@tanstack/react-query";
import * as v from "valibot";

import { request } from "@/lib/http";

export const BETA_READER_BASE_URL = (
  import.meta.env.VITE_API_URL || "https://writr2-0.vercel.app"
).replace(/\/+$/, "");

export const ShareChapterInputSchema = v.object({
  title: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Add a chapter title before sharing."),
    v.maxLength(200, "Title must be 200 characters or less."),
  ),
  content: v.pipe(
    v.string(),
    v.minLength(1, "Write some text before sharing this chapter."),
    v.maxLength(200_000, "Chapter exceeds the 200,000 character share limit."),
  ),
  expiresInDays: v.optional(
    v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(30)),
    7,
  ),
});

export const ShareChapterResponseSchema = v.object({
  success: v.boolean(),
  message: v.string(),
  id: v.pipe(v.string(), v.trim(), v.minLength(1)),
  token: v.pipe(v.string(), v.trim(), v.minLength(11)),
  expires_at: v.string(),
});

export type ShareChapterInput = v.InferInput<typeof ShareChapterInputSchema>;

export interface SharedChapterLink {
  readonly id: string;
  readonly token: string;
  readonly expiresAt: string;
  readonly shareUrl: string;
}

export function buildBetaShareUrl(token: string, baseUrl = BETA_READER_BASE_URL): string {
  return `${baseUrl.replace(/\/+$/, "")}/api/beta-reader/share/${encodeURIComponent(token)}`;
}

export async function uploadChapterShare(input: ShareChapterInput): Promise<SharedChapterLink> {
  const payload = v.parse(ShareChapterInputSchema, input);
  const raw = await request<unknown>("/api/beta-reader/share/upload", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const parsed = v.parse(ShareChapterResponseSchema, raw);
  return {
    id: parsed.id,
    token: parsed.token,
    expiresAt: parsed.expires_at,
    shareUrl: buildBetaShareUrl(parsed.token),
  };
}

export function useShareChapterMutation() {
  return useMutation({
    mutationFn: uploadChapterShare,
  });
}
