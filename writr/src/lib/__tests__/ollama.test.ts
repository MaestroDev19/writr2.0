import { describe, expect, it, mock } from "bun:test";

const mockFetch = mock(
  async () =>
    new Response(
      JSON.stringify({
        models: [{ name: "nomic-embed-text:latest" }, { name: "gemma4:e4b" }],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
);

void mock.module("@/lib/http", () => ({
  nativeFetch: mockFetch,
}));

import { checkOllamaStatus } from "@/lib/ollama";

describe("checkOllamaStatus", () => {
  it("reports online status with embed and chat model detection", async () => {
    const status = await checkOllamaStatus("http://127.0.0.1:11434", "nomic-embed-text");
    expect(status.online).toBe(true);
    expect(status.hasEmbed).toBe(true);
    expect(status.hasChat).toBe(true);
    expect(status.models).toEqual(["nomic-embed-text:latest", "gemma4:e4b"]);
  });

  it("rejects non-loopback Ollama URLs before fetching", async () => {
    await expect(checkOllamaStatus("https://example.com", "nomic-embed-text")).rejects.toThrow();
  });
});
