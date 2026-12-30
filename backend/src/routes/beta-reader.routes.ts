import { Hono } from "hono";
import * as v from "valibot";

import { getSupabase, requireAuth } from "../middleware/auth.middleware.js";
import { generalIpLimiter } from "../middleware/rate-limiter.js";
import { type ErrorResponse, type MessageResponse, vJson, vParam } from "../middleware/validate.js";
import {
  CreateBetaShareSchema,
  ShareIdParamSchema,
  ShareTokenParamSchema,
  SharedChapterLookupSchema,
  bundleBetaReaderInput,
  markdownRenderChapter,
} from "../services/beta_reader.service.js";

export const reader = new Hono();

reader.use("*", generalIpLimiter);

reader.post("/share/upload", requireAuth, vJson(CreateBetaShareSchema), async (c) => {
  const payload = bundleBetaReaderInput(c.req.valid("json"), c.get("user").id);
  const { data, error } = await getSupabase(c)
    .from("shared_chapters")
    .insert(payload)
    .select("id, token, expires_at")
    .single();

  if (error || !data) {
    console.error("[beta-reader] upload failed:", error);
    return c.json<ErrorResponse>({ error: "Failed to upload chapter" }, 500);
  }
  return c.json(
    {
      success: true,
      message: "Chapter uploaded",
      id: data.id,
      token: data.token,
      expires_at: data.expires_at,
    },
    201,
  );
});
reader.get("/share/:token", vParam(ShareTokenParamSchema), async (c) => {
  const { token } = c.req.valid("param");
  const { data, error } = await getSupabase(c)
    .rpc("get_shared_chapter_by_token", { p_token: token })
    .maybeSingle();

  if (error) {
    console.error("[beta-reader] fetch failed:", error);
    return c.json<ErrorResponse>({ error: "Failed to load chapter" }, 500);
  }

  if (!data) {
    return c.json<ErrorResponse>({ error: "Share link not found" }, 404);
  }

  const parsed = v.safeParse(SharedChapterLookupSchema, data);
  if (!parsed.success) {
    console.error("[beta-reader] malformed lookup row:", parsed.issues);
    return c.json<ErrorResponse>({ error: "Failed to load chapter" }, 500);
  }

  const row = parsed.output;
  if (Date.parse(row.expires_at) <= Date.now() || row.title === null || row.content === null) {
    return c.json<ErrorResponse>({ error: "Share link has expired" }, 410);
  }

  c.header("X-Robots-Tag", "noindex, nofollow");
  return c.html(markdownRenderChapter({ title: row.title, content: row.content }), 200);
});

reader.delete("/share/:id", requireAuth, vParam(ShareIdParamSchema), async (c) => {
  const { id } = c.req.valid("param");
  const { error } = await getSupabase(c)
    .from("shared_chapters")
    .delete()
    .eq("id", id)
    .eq("owner_id", c.get("user").id);

  if (error) {
    console.error("[beta-reader] revoke failed:", error);
    return c.json<ErrorResponse>({ error: "Failed to revoke share link" }, 500);
  }

  return c.json<MessageResponse>({ success: true, message: "Share link revoked" }, 200);
});
