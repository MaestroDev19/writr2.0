import { describe, expect, it } from "bun:test";

import { parseOwnerIdFromToken } from "@/lib/store";

function makeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.sig`;
}

describe("owner id extraction", () => {
  it("property: extracts trimmed top-level sub claim from valid Supabase JWT", () => {
    const uid = "550e8400-e29b-41d4-a716-446655440000";
    expect(parseOwnerIdFromToken(makeJwt({ sub: `  ${uid}  `, email: "a@b.com" }))).toBe(uid);
  });

  it("property: returns null for missing, blank, malformed, or user_metadata-only sub", () => {
    expect(parseOwnerIdFromToken(null)).toBeNull();
    expect(parseOwnerIdFromToken("")).toBeNull();
    expect(parseOwnerIdFromToken("not-a-jwt")).toBeNull();
    expect(parseOwnerIdFromToken(makeJwt({ sub: "   " }))).toBeNull();
    expect(parseOwnerIdFromToken(makeJwt({ user_metadata: { sub: "spoofed-id" } }))).toBeNull();
  });
});
