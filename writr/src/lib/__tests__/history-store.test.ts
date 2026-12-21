import { beforeEach, describe, expect, it } from "bun:test";

import {
  getWorkspaceHistorySnapshot,
  recordWorkspacePath,
  resetHistoryStoreForTests,
  stepWorkspaceHistory,
} from "@/lib/history-store";

describe("history-store", () => {
  beforeEach(() => {
    resetHistoryStoreForTests("/workspace/write");
  });

  it("records unique workspace paths, steps back/forward, and truncates forward branch", () => {
    recordWorkspacePath("/login");
    expect(getWorkspaceHistorySnapshot().entries).toEqual(["/workspace/write"]);

    recordWorkspacePath("/workspace/library");
    recordWorkspacePath("/workspace/write/book-1/ch-1");
    expect(getWorkspaceHistorySnapshot().canGoBack).toBe(true);
    expect(getWorkspaceHistorySnapshot().canGoForward).toBe(false);

    expect(stepWorkspaceHistory(-1)).toBe("/workspace/library");
    expect(getWorkspaceHistorySnapshot().canGoForward).toBe(true);

    recordWorkspacePath("/workspace/settings");
    expect(getWorkspaceHistorySnapshot().entries).toEqual([
      "/workspace/write",
      "/workspace/library",
      "/workspace/settings",
    ]);
    expect(getWorkspaceHistorySnapshot().canGoForward).toBe(false);
  });
});
