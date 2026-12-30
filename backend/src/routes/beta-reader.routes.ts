import { Hono } from "hono";

import { getSupabase, requireAuth } from "../middleware/auth.middleware.js";
import { generalIpLimiter } from "../middleware/rate-limiter.js";
import { type ErrorResponse, type MessageResponse, vJson, vParam } from "../middleware/validate.js";
import {
  CreateBetaShareSchema,
  ShareTokenParamSchema,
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
    .from("shared_chapters")
    .select("title, content, expires_at")
    .eq("token", token)
    .maybeSingle();

  if (error) {
    console.error("[beta-reader] fetch failed:", error);
    return c.json<ErrorResponse>({ error: "Failed to load chapter" }, 500);
  }

  if (!data) {
    return c.json<ErrorResponse>({ error: "Share link not found" }, 404);
  }

  if (Date.parse(data.expires_at) <= Date.now()) {
    return c.json<ErrorResponse>({ error: "Share link has expired" }, 410);
  }

  c.header("X-Robots-Tag", "noindex, nofollow");
  return c.html(markdownRenderChapter({ title: data.title, content: data.content }), 200);
});
