import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { User } from "@supabase/supabase-js";
import { Hono } from "hono";

import { parseEnv } from "../env.js";
import type { AppSupabaseClient } from "../middleware/auth.middleware.js";
import { authRoutes } from "../routes/auth.routes.js";
import { toAuthUserDto, toProfileDto } from "../services/auth.service.js";

function sampleUser(overrides: Partial<User> = {}): User {
  return {
    id: "u-123",
    aud: "authenticated",
    role: "authenticated",
    email: "mara@writr.app",
    created_at: "2026-12-25T00:00:00Z",
    updated_at: "2026-12-25T01:00:00Z",
    app_metadata: {},
    user_metadata: { full_name: "Mara Voss", avatar_url: "https://example.com/a.png" },
    ...overrides,
  };
}

function buildTestApp(authedUser: User | null) {
  const fakeSupabase = {
    auth: {
      getUser: async () => ({
        data: { user: authedUser },
        error: authedUser ? null : { message: "invalid token" },
      }),
      signInWithPassword: async ({ email }: { email: string }) => ({
        data: {
          user: sampleUser({ email }),
          session: { access_token: "at", refresh_token: "rt", expires_at: 999 },
        },
        error: null,
      }),
      refreshSession: async () => ({
        data: { session: { access_token: "at2", refresh_token: "rt2", expires_at: 1999 } },
        error: null,
      }),
    },
  } as unknown as AppSupabaseClient;

  const app = new Hono();
  app.use("*", async (c, next) => {
    c.set("supabase", fakeSupabase);
    c.set("bearerToken", authedUser ? "tok" : null);
    await next();
  });
  app.route("/api/auth", authRoutes);
  return app;
}

describe("backend env & DTO projections", () => {
  it("property: parseEnv validates required Supabase URL/key and rejects missing values", () => {
    const valid = parseEnv({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_pub_123",
      PORT: "4000",
    });
    assert.equal(valid.supabaseUrl, "https://example.supabase.co");
    assert.equal(valid.supabaseKey, "sb_pub_123");
    assert.equal(valid.port, 4000);

    assert.throws(() => parseEnv({}));
  });

  it("property: toAuthUserDto and toProfileDto prefer full_name -> name -> fallback", () => {
    const dto = toAuthUserDto(sampleUser({ user_metadata: {} }), "Fallback Author");
    assert.equal(dto.name, "Fallback Author");
    assert.equal(toProfileDto(sampleUser()).name, "Mara Voss");
  });
});

describe("authRoutes boundary validation & auth middleware", () => {
  it("property: rejects invalid JSON payloads with 400 before invoking Supabase", async () => {
    const app = buildTestApp(null);

    const badLogin = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "not-an-email", password: "" }),
    });
    assert.equal(badLogin.status, 400);

    const badRefresh = await app.request("/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: "   " }),
    });
    assert.equal(badRefresh.status, 400);
  });

  it("property: trims validated login email and returns typed user + session", async () => {
    const app = buildTestApp(null);
    const res = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "  mara@writr.app  ", password: "secret" }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      user: { email: string };
      session: { access_token: string };
    };
    assert.equal(body.user.email, "mara@writr.app");
    assert.equal(body.session.access_token, "at");
  });

  it("property: requireAuth blocks unauthenticated /me and allows authenticated user", async () => {
    const anonRes = await buildTestApp(null).request("/api/auth/me");
    assert.equal(anonRes.status, 401);

    const authedRes = await buildTestApp(sampleUser()).request("/api/auth/me");
    assert.equal(authedRes.status, 200);
    assert.equal(authedRes.headers.get("Cache-Control")?.includes("max-age=60"), true);
  });
});
