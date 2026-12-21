import { beforeEach, describe, expect, it } from "bun:test";

import {
  executeCommand,
  getCommandShortcut,
  getCommandSnapshot,
  getRenameShortcut,
  isRenameShortcut,
  matchShortcutCommand,
  resetCommandStoreForTests,
  type ShortcutEventLike,
  setPaletteOpen,
} from "@/lib/commands";

function keyEvent(overrides: Partial<ShortcutEventLike> & { key: string }): ShortcutEventLike {
  return {
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    ...overrides,
  };
}

describe("matchShortcutCommand", () => {
  it("matches primary modifier shortcuts per platform", () => {
    expect(
      matchShortcutCommand(keyEvent({ key: "k", metaKey: true }), "macos", "/workspace/write"),
    ).toBe("toggle-command-palette");
    expect(
      matchShortcutCommand(keyEvent({ key: "k", ctrlKey: true }), "macos", "/workspace/write"),
    ).toBeNull();
    expect(
      matchShortcutCommand(keyEvent({ key: "k", ctrlKey: true }), "windows", "/workspace/write"),
    ).toBe("toggle-command-palette");
    expect(
      matchShortcutCommand(keyEvent({ key: "\\", ctrlKey: true }), "windows", "/workspace/write"),
    ).toBe("toggle-sidebar");
    expect(
      matchShortcutCommand(keyEvent({ key: "0", ctrlKey: true }), "windows", "/workspace/write"),
    ).toBe("nav-home");
    expect(
      matchShortcutCommand(keyEvent({ key: "2", ctrlKey: true }), "linux", "/workspace/write"),
    ).toBe("nav-library");
    expect(
      matchShortcutCommand(keyEvent({ key: ",", metaKey: true }), "macos", "/workspace/write"),
    ).toBe("nav-settings");
    expect(
      matchShortcutCommand(keyEvent({ key: "n", ctrlKey: true }), "windows", "/workspace/write"),
    ).toBe("new-story-doc");
  });

  it("suppresses Cmd/Ctrl+B inside contenteditable rich text while keeping Cmd/Ctrl+\\", () => {
    const richTarget = { tagName: "DIV", isContentEditable: true };
    expect(
      matchShortcutCommand(
        keyEvent({ key: "b", ctrlKey: true, target: richTarget }),
        "windows",
        "/workspace/write",
      ),
    ).toBeNull();
    expect(
      matchShortcutCommand(
        keyEvent({ key: "\\", ctrlKey: true, target: richTarget }),
        "windows",
        "/workspace/write",
      ),
    ).toBe("toggle-sidebar");
  });
});

describe("matchShortcutCommand unmodified and contextual keys", () => {
  it("matches / only on Library when focus is outside form inputs", () => {
    expect(matchShortcutCommand(keyEvent({ key: "/" }), "windows", "/workspace/write")).toBeNull();
    expect(matchShortcutCommand(keyEvent({ key: "/" }), "windows", "/workspace/library")).toBe(
      "focus-library-search",
    );
    expect(
      matchShortcutCommand(
        keyEvent({ key: "/", target: { tagName: "INPUT" } }),
        "windows",
        "/workspace/library",
      ),
    ).toBeNull();
  });
});

describe("OS-dependent history and rename shortcuts", () => {
  it("maps history back/forward to Cmd+[/] on macOS and Alt+Arrows on Windows/Linux", () => {
    expect(
      matchShortcutCommand(keyEvent({ key: "[", metaKey: true }), "macos", "/workspace/write"),
    ).toBe("history-back");
    expect(
      matchShortcutCommand(keyEvent({ key: "]", metaKey: true }), "macos", "/workspace/write"),
    ).toBe("history-forward");
    expect(
      matchShortcutCommand(
        keyEvent({ key: "ArrowLeft", altKey: true }),
        "macos",
        "/workspace/write",
      ),
    ).toBeNull();
    expect(
      matchShortcutCommand(
        keyEvent({ key: "ArrowLeft", altKey: true }),
        "windows",
        "/workspace/write",
      ),
    ).toBe("history-back");
    expect(
      matchShortcutCommand(
        keyEvent({ key: "ArrowRight", altKey: true }),
        "linux",
        "/workspace/write",
      ),
    ).toBe("history-forward");
    expect(
      matchShortcutCommand(keyEvent({ key: "[", ctrlKey: true }), "windows", "/workspace/write"),
    ).toBeNull();
  });

  it("exposes OS-dependent history and rename shortcut descriptors", () => {
    expect(getCommandShortcut("history-back", "macos")).toEqual(["mod", "["]);
    expect(getCommandShortcut("history-forward", "macos")).toEqual(["mod", "]"]);
    expect(getCommandShortcut("history-back", "windows")).toEqual(["alt", "arrowleft"]);
    expect(getCommandShortcut("history-forward", "linux")).toEqual(["alt", "arrowright"]);

    expect(getRenameShortcut("macos")).toEqual(["mod", "enter"]);
    expect(getRenameShortcut("windows")).toEqual(["F2"]);
    expect(isRenameShortcut(keyEvent({ key: "Enter", metaKey: true }), "macos")).toBe(true);
    expect(isRenameShortcut(keyEvent({ key: "Enter", ctrlKey: true }), "windows")).toBe(false);
    expect(isRenameShortcut(keyEvent({ key: "F2" }), "windows")).toBe(true);
  });
});

describe("executeCommand", () => {
  const navigated: string[] = [];
  let sidebarToggles = 0;

  beforeEach(() => {
    navigated.length = 0;
    sidebarToggles = 0;
    resetCommandStoreForTests({
      pathname: "/workspace/write",
      navigate: (path) => navigated.push(path),
      toggleSidebar: () => {
        sidebarToggles += 1;
      },
    });
  });

  it("executes validated commands, closes palette, and routes actions", () => {
    expect(executeCommand("invalid-command")).toBe(false);

    setPaletteOpen(true);
    expect(getCommandSnapshot().paletteOpen).toBe(true);

    expect(executeCommand("toggle-sidebar")).toBe(true);
    expect(sidebarToggles).toBe(1);
    expect(getCommandSnapshot().paletteOpen).toBe(false);

    expect(executeCommand("new-story-doc")).toBe(true);
    expect(navigated).toEqual(["/workspace/library"]);
    expect(getCommandSnapshot().newStoryDocOpen).toBe(true);

    expect(executeCommand("nav-home")).toBe(true);
    expect(navigated).toEqual(["/workspace/library", "/home"]);
  });
});
