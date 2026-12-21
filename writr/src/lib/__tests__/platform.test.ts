import { describe, expect, it } from "bun:test";

import {
  detectDesktopPlatform,
  formatBracketShortcut,
  formatShortcut,
  formatShortcutParts,
  parseDesktopPlatform,
} from "@/lib/platform";

describe("platform detection and shortcut formatting", () => {
  it("parses valid desktop platforms and defaults to windows", () => {
    expect(parseDesktopPlatform("macos")).toBe("macos");
    expect(parseDesktopPlatform("windows")).toBe("windows");
    expect(parseDesktopPlatform("linux")).toBe("linux");
    expect(parseDesktopPlatform("android")).toBe("windows");
  });

  it("detects macOS, Linux, and Windows from user-agent hints", () => {
    expect(detectDesktopPlatform("MacIntel Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4)")).toBe(
      "macos",
    );
    expect(detectDesktopPlatform("Linux x86_64 Mozilla/5.0 (X11; Ubuntu; Linux x86_64)")).toBe(
      "linux",
    );
    expect(detectDesktopPlatform("Win32 Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(
      "windows",
    );
  });

  it("formats Apple HIG glyphs on macOS and Ctrl/Alt/Shift labels on Windows/Linux", () => {
    expect(formatShortcutParts(["mod", "k"], "macos")).toEqual(["⌘", "K"]);
    expect(formatShortcut(["mod", "k"], "macos")).toBe("⌘K");
    expect(formatShortcut(["mod", "alt", "shift", "\\"], "macos")).toBe("⌘⌥⇧\\");
    expect(formatShortcut(["alt", "arrowleft"], "windows")).toBe("Alt+←");
    expect(formatShortcut(["mod", "["], "macos")).toBe("⌘[");

    expect(formatShortcutParts(["mod", "k"], "windows")).toEqual(["Ctrl", "K"]);
    expect(formatShortcut(["mod", "k"], "windows")).toBe("Ctrl+K");
    expect(formatShortcut(["mod", ","], "linux")).toBe("Ctrl+,");
    expect(formatShortcut(["/"], "windows")).toBe("/");
  });

  it("formats bracket shortcuts tightly on macOS and spaced uppercase on Windows/Linux", () => {
    expect(formatBracketShortcut(["mod", "2"], "macos")).toBe("⌘2");
    expect(formatBracketShortcut(["enter"], "macos")).toBe("↵");
    expect(formatBracketShortcut(["mod", "2"], "windows")).toBe("CTRL 2");
    expect(formatBracketShortcut(["enter"], "windows")).toBe("ENTER");
    expect(formatBracketShortcut(["mod", ","], "linux")).toBe("CTRL ,");
  });
});
