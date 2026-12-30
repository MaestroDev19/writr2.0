import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";
import { Hono } from "hono";

import type { AppSupabaseClient } from "../middleware/auth.middleware.js";
import { reader } from "../routes/beta-reader.routes.js";
import { markdownRenderChapter } from "../services/beta_reader.service.js";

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
  const deleteFilters: Array<[string, string]> = [];
  const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const fakeSupabase = {
    auth: {
      getUser: async () => ({
        data: { user: authed ? SAMPLE_USER : null },
        error: authed ? null : { message: "unauthenticated" },
      }),
    },
    rpc: (fn: string, args: Record<string, unknown>) => {
      rpcCalls.push({ fn, args });
      return {
        maybeSingle: async () => ({ data: shareRow, error: null }),
      };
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
      delete: () => ({
        eq: (col1: string, val1: string) => {
          deleteFilters.push([col1, val1]);
          return {
            eq: async (col2: string, val2: string) => {
              deleteFilters.push([col2, val2]);
              return { error: null };
            },
          };
        },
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
  return { app, deleteFilters, rpcCalls };
}

describe("markdownRenderChapter", () => {
  it("property: escapes script/HTML injection and links Space Grotesk + typeset.css", () => {
    const html = markdownRenderChapter({
      title: "<script>x</script>",
      content: "Line 1\n\n<img onerror=alert(1)>",
    });
    assert.equal(html.includes("<script>"), false);
    assert.equal(html.includes("<img"), false);
    assert.equal(html.includes("&lt;script&gt;x&lt;/script&gt;"), true);
    assert.equal(html.includes("/static/typeset.css"), true);
    assert.equal(html.includes("Space+Grotesk"), true);
  });
});

describe("beta-reader upload & read routes", () => {
  it("property: POST /share/upload requires auth (401), validates body (400), and creates link (201)", async () => {
    const unauth = await buildApp(false).app.request("/share/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Ch 1", content: "Hello" }),
    });
    assert.equal(unauth.status, 401);

    const bad = await buildApp(true).app.request("/share/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "   ", content: "" }),
    });
    assert.equal(bad.status, 400);

    const ok = await buildApp(true).app.request("/share/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Chapter 1", content: "Mara crossed the bridge." }),
    });
    assert.equal(ok.status, 201);
    const body = (await ok.json()) as { id: string; token: string; expires_at: string };
    assert.equal(body.id, "11111111-1111-4111-8111-111111111111");
    assert.equal(body.token.length, 11);
    assert.equal(Number.isNaN(Date.parse(body.expires_at)), false);
  });

  it("property: GET /share/:token validates token (400), handles missing (404), expired (410), and found (200 HTML)", async () => {
    const bad = await buildApp(false).app.request("/share/short");
    assert.equal(bad.status, 400);

    const missing = await buildApp(false, null).app.request("/share/validtoken12");
    assert.equal(missing.status, 404);

    const expired = await buildApp(false, {
      title: "Old Chapter",
      content: "Expired content.",
      expires_at: "2000-01-01T00:00:00Z",
    }).app.request("/share/validtoken12");
    assert.equal(expired.status, 410);

    const found = await buildApp(false, {
      title: "Chapter 1",
      content: "Paragraph one.\n\nParagraph two.",
      expires_at: "2099-01-01T00:00:00Z",
    }).app.request("/share/validtoken12");
    assert.equal(found.status, 200);
    assert.equal(found.headers.get("X-Robots-Tag"), "noindex, nofollow");
    const html = await found.text();
    assert.equal(html.includes("<p>Paragraph one.</p>"), true);
    assert.equal(html.includes("<p>Paragraph two.</p>"), true);
  });
});

describe("beta-reader revoke route", () => {
  it("property: DELETE /share/:id requires auth (401), validates UUID (400), and deletes scoped to owner (200)", async () => {
    const unauth = await buildApp(false).app.request("/share/11111111-1111-4111-8111-111111111111", {
      method: "DELETE",
    });
    assert.equal(unauth.status, 401);

    const badId = await buildApp(true).app.request("/share/not-a-uuid", { method: "DELETE" });
    assert.equal(badId.status, 400);

    const { app, deleteFilters } = buildApp(true);
    const ok = await app.request("/share/11111111-1111-4111-8111-111111111111", {
      method: "DELETE",
    });
    assert.equal(ok.status, 200);
    assert.deepEqual(deleteFilters, [
      ["id", "11111111-1111-4111-8111-111111111111"],
      ["owner_id", SAMPLE_USER.id],
    ]);
  });
});
