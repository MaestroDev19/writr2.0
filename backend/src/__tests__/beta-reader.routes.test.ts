import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";
import { Hono } from "hono";

import type { AppSupabaseClient } from "../middleware/auth.middleware.js";
import { reader, renderShareHtml } from "../routes/beta-reader.routes.js";

const SAMPLE_USER = {
  id: "306ceac9-80cd-4cbc-a95d-165b3c4f6055",
  aud: "authenticated",
  role: "authenticated",
  email: "author@writr.app",
  created_at: "2026-12-25T00:00:00Z",
  app_metadata: {},
  user_metadata: {},
} as User;

function buildApp(authed: boolean, shareRow: Record<string, unknown> | null = null) {
  const fakeSupabase = {
    auth: {
      getUser: async () => ({
        data: { user: authed ? SAMPLE_USER : null },
        error: authed ? null : { message: "unauthenticated" },
      }),
    },
    from: () => ({
      insert: (payload: Record<string, unknown>) => ({
        select: () => ({
          single: async () => ({
            data: {
              id: "11111111-1111-4111-8111-111111111111",
              created_at: "2026-12-25T10:00:00Z",
              ...payload,
            },
            error: null,
          }),
        }),
      }),
      select: () => ({
        eq: () => ({
          gt: () => ({
            maybeSingle: async () => ({ data: shareRow, error: null }),
          }),
        }),
      }),
      delete: () => ({
        eq: () => ({
          eq: async () => ({ error: null }),
        }),
      }),
    }),
  } as unknown as AppSupabaseClient;

  const app = new Hono();
  app.use("*", async (c, next) => {
    c.set("supabase", fakeSupabase);
    c.set("bearerToken", authed ? "tok" : null);
    await next();
  });
  app.route("/", reader);
  return app;
}

describe("beta-reader routes & HTML escaping", () => {
  it("property: renderShareHtml escapes script/HTML injection in title and content", () => {
    const html = renderShareHtml("<script>x</script>", "Line 1\n\n<img onerror=alert(1)>");
    assert.equal(html.includes("<script>"), false);
    assert.equal(html.includes("<img"), false);
    assert.equal(html.includes("&lt;script&gt;x&lt;/script&gt;"), true);
  });

  it("property: POST /share requires auth (401), validates body (400), and creates link (201)", async () => {
    const unauth = await buildApp(false).request("/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Ch 1", content: "Hello" }),
    });
    assert.equal(unauth.status, 401);

    const bad = await buildApp(true).request("/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "   ", content: "" }),
    });
    assert.equal(bad.status, 400);

    const ok = await buildApp(true).request("/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Chapter 1", content: "Mara crossed the bridge." }),
    });
    assert.equal(ok.status, 201);
    const body = (await ok.json()) as { owner_id: string; token: string };
    assert.equal(body.owner_id, SAMPLE_USER.id);
    assert.equal(body.token.length, 11);
  });

  it("property: GET /share/:token rejects short token (400), returns 404 when missing, 200 HTML when found", async () => {
    const bad = await buildApp(false).request("/share/short");
    assert.equal(bad.status, 400);

    const missing = await buildApp(false, null).request("/share/validtoken12");
    assert.equal(missing.status, 404);

    const found = await buildApp(false, {
      title: "Chapter 1",
      content: "Paragraph one.\n\nParagraph two.",
      expires_at: "2099-01-01T00:00:00Z",
    }).request("/share/validtoken12");
    assert.equal(found.status, 200);
    assert.equal(found.headers.get("X-Robots-Tag"), "noindex, nofollow");
    const html = await found.text();
    assert.equal(html.includes("<p>Paragraph one.</p><p>Paragraph two.</p>"), true);
  });

  it("property: DELETE /share/:id requires auth (401), validates UUID (400), and deletes (200)", async () => {
    const unauth = await buildApp(false).request("/share/11111111-1111-4111-8111-111111111111", {
      method: "DELETE",
    });
    assert.equal(unauth.status, 401);

    const badId = await buildApp(true).request("/share/not-a-uuid", { method: "DELETE" });
    assert.equal(badId.status, 400);

    const ok = await buildApp(true).request("/share/11111111-1111-4111-8111-111111111111", {
      method: "DELETE",
    });
    assert.equal(ok.status, 200);
  });
});
