import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  getLibraryViewState,
  getScrollTop,
  recordScrollTop,
  resetLibraryFilters,
  resetViewStateForTests,
  setLibraryGroup,
  setLibraryQuery,
  setLibrarySelectedId,
  setLibraryViewMode,
  subscribeLibraryViewState,
} from "../view-state-store.ts";

describe("view-state-store", () => {
  beforeEach(() => {
    resetViewStateForTests();
  });

  it("remembers library query, group, view mode, and selected entry", () => {
    let notifications = 0;
    const unsubscribe = subscribeLibraryViewState(() => {
      notifications += 1;
    });

    setLibraryQuery("harbor");
    setLibraryGroup("research");
    setLibraryViewMode("list");
    setLibrarySelectedId("entry-42");

    assert.deepEqual(getLibraryViewState(), {
      query: "harbor",
      group: "research",
      viewMode: "list",
      selectedId: "entry-42",
    });
    assert.equal(notifications, 4);

    // Identical updates do not emit duplicate notifications
    setLibraryQuery("harbor");
    assert.equal(notifications, 4);

    resetLibraryFilters();
    assert.deepEqual(getLibraryViewState(), {
      query: "",
      group: "all",
      viewMode: "list",
      selectedId: "entry-42",
    });

    unsubscribe();
  });

  it("clamps and remembers per-view scroll positions", () => {
    assert.equal(getScrollTop("/workspace/library"), 0);

    recordScrollTop("/workspace/library", 320.7);
    assert.equal(getScrollTop("/workspace/library"), 321);

    recordScrollTop("/workspace/library", -15);
    assert.equal(getScrollTop("/workspace/library"), 0);

    recordScrollTop("/workspace/library", Number.NaN);
    assert.equal(getScrollTop("/workspace/library"), 0);
  });
});
