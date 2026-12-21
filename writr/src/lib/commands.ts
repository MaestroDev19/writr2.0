import { useCallback, useSyncExternalStore } from "react";
import * as v from "valibot";

import { type DesktopPlatform, getDesktopPlatform } from "@/lib/platform";
import { setThemePreference } from "@/lib/theme-store";

export const CommandIdSchema = v.picklist([
  "toggle-command-palette",
  "toggle-sidebar",
  "history-back",
  "history-forward",
  "nav-home",
  "nav-write",
  "nav-library",
  "nav-settings",
  "focus-library-search",
  "new-story-doc",
  "theme-system",
  "theme-light",
  "theme-dark",
]);

export type CommandId = v.InferOutput<typeof CommandIdSchema>;

export type CommandGroup = "navigation" | "workspace" | "appearance";

export interface CommandDescriptor {
  readonly id: CommandId;
  readonly label: string;
  readonly group: CommandGroup;
  readonly keywords: readonly string[];
  readonly shortcut?: readonly string[];
  readonly showInPalette: boolean;
}

export const WORKSPACE_COMMANDS: readonly CommandDescriptor[] = [
  {
    id: "new-story-doc",
    label: "New Story Document",
    group: "workspace",
    keywords: ["create", "card", "character", "lore", "bible", "note"],
    shortcut: ["mod", "N"],
    showInPalette: true,
  },
  {
    id: "focus-library-search",
    label: "Search Library Archive",
    group: "workspace",
    keywords: ["find", "filter", "notes", "archive", "query"],
    shortcut: ["/"],
    showInPalette: true,
  },
  {
    id: "toggle-sidebar",
    label: "Toggle Drafts Sidebar",
    group: "workspace",
    keywords: ["panel", "binder", "collapse", "expand", "chapters"],
    shortcut: ["mod", "\\"],
    showInPalette: true,
  },
  {
    id: "nav-home",
    label: "Go to Studio Home",
    group: "navigation",
    keywords: ["home", "projects", "books", "dashboard", "launcher"],
    shortcut: ["mod", "0"],
    showInPalette: true,
  },
  {
    id: "nav-write",
    label: "Focus Active Chapter",
    group: "navigation",
    keywords: ["write", "editor", "draft", "manuscript", "tree", "chapter"],
    shortcut: ["mod", "1"],
    showInPalette: true,
  },
  {
    id: "nav-library",
    label: "Go to Library",
    group: "navigation",
    keywords: ["story", "bible", "cards", "characters", "lore", "sources", "research"],
    shortcut: ["mod", "2"],
    showInPalette: true,
  },
  {
    id: "nav-settings",
    label: "Open Settings",
    group: "navigation",
    keywords: ["preferences", "ai", "ollama", "api", "key", "export", "account"],
    shortcut: ["mod", ","],
    showInPalette: true,
  },
  {
    id: "theme-system",
    label: "Theme: Follow System",
    group: "appearance",
    keywords: ["os", "auto", "appearance", "color", "mode"],
    showInPalette: true,
  },
  {
    id: "theme-light",
    label: "Theme: Light Mode",
    group: "appearance",
    keywords: ["day", "bright", "appearance", "color"],
    showInPalette: true,
  },
  {
    id: "theme-dark",
    label: "Theme: Dark Mode",
    group: "appearance",
    keywords: ["night", "dim", "appearance", "color"],
    showInPalette: true,
  },
  {
    id: "toggle-command-palette",
    label: "Toggle Command Palette",
    group: "workspace",
    keywords: ["commands", "quick", "actions"],
    shortcut: ["mod", "K"],
    showInPalette: false,
  },
];

const MOD_KEY_COMMAND_MAP: Readonly<Record<string, CommandId>> = {
  k: "toggle-command-palette",
  "\\": "toggle-sidebar",
  "0": "nav-home",
  "1": "nav-write",
  "2": "nav-library",
  ",": "nav-settings",
  n: "new-story-doc",
};

const ROUTE_BY_COMMAND: Readonly<Partial<Record<CommandId, string>>> = {
  "nav-home": "/home",
  "nav-write": "/workspace/write",
  "nav-library": "/workspace/library",
  "nav-settings": "/workspace/settings",
};

export interface ShortcutEventLike {
  readonly key: string;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  readonly isComposing?: boolean;
  readonly defaultPrevented?: boolean;
  readonly target?: unknown;
}

interface ElementTargetLike {
  readonly tagName?: string;
  readonly isContentEditable?: boolean;
}

function isRichTextTarget(target: unknown): boolean {
  if (typeof target !== "object" || target === null) return false;
  return Boolean((target as ElementTargetLike).isContentEditable);
}

function isFormInputTarget(target: unknown): boolean {
  if (typeof target !== "object" || target === null) return false;
  const el = target as ElementTargetLike;
  if (el.isContentEditable) return true;
  const tag = el.tagName?.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function hasPrimaryModifier(event: ShortcutEventLike, platform: DesktopPlatform): boolean {
  return platform === "macos" ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
}

function matchUnmodifiedShortcut(event: ShortcutEventLike, pathname: string): CommandId | null {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return null;
  if (event.key !== "/" || !pathname.startsWith("/workspace/library")) return null;
  return isFormInputTarget(event.target) ? null : "focus-library-search";
}

function matchHistoryShortcut(
  event: ShortcutEventLike,
  platform: DesktopPlatform,
): CommandId | null {
  if (platform === "macos") {
    if (!event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return null;
    if (event.key === "[") return "history-back";
    if (event.key === "]") return "history-forward";
    return null;
  }

  if (event.metaKey || event.ctrlKey || !event.altKey || event.shiftKey) return null;
  if (event.key === "ArrowLeft") return "history-back";
  if (event.key === "ArrowRight") return "history-forward";
  return null;
}

export function getCommandShortcut(
  id: CommandId,
  platform: DesktopPlatform = getDesktopPlatform(),
): readonly string[] | undefined {
  if (id === "history-back") {
    return platform === "macos" ? ["mod", "["] : ["alt", "arrowleft"];
  }
  if (id === "history-forward") {
    return platform === "macos" ? ["mod", "]"] : ["alt", "arrowright"];
  }
  return WORKSPACE_COMMANDS.find((cmd) => cmd.id === id)?.shortcut;
}

export function getRenameShortcut(
  platform: DesktopPlatform = getDesktopPlatform(),
): readonly string[] {
  return platform === "macos" ? ["mod", "enter"] : ["F2"];
}

export function isRenameShortcut(
  event: ShortcutEventLike,
  platform: DesktopPlatform = getDesktopPlatform(),
): boolean {
  if (event.key === "F2" && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
    return true;
  }
  if (
    platform === "macos" &&
    event.key === "Enter" &&
    event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey
  ) {
    return true;
  }
  return false;
}

export function matchShortcutCommand(
  event: ShortcutEventLike,
  platform: DesktopPlatform,
  pathname: string,
): CommandId | null {
  if (event.isComposing || event.defaultPrevented) return null;

  const plainMatch = matchUnmodifiedShortcut(event, pathname);
  if (plainMatch) return plainMatch;

  const historyMatch = matchHistoryShortcut(event, platform);
  if (historyMatch) return historyMatch;

  if (!hasPrimaryModifier(event, platform) || event.altKey || event.shiftKey) {
    return null;
  }

  const normalizedKey = event.key.toLowerCase();
  if (normalizedKey === "b") {
    return isRichTextTarget(event.target) ? null : "toggle-sidebar";
  }

  return MOD_KEY_COMMAND_MAP[normalizedKey] ?? null;
}

export interface CommandStoreSnapshot {
  readonly paletteOpen: boolean;
  readonly newStoryDocOpen: boolean;
}

export interface WorkspaceCommandHandlers {
  readonly pathname: string;
  readonly navigate: (path: string) => void;
  readonly toggleSidebar: () => void;
  readonly stepHistory?: (delta: -1 | 1) => void;
}

const DEFAULT_SNAPSHOT: CommandStoreSnapshot = {
  paletteOpen: false,
  newStoryDocOpen: false,
};

type StoreListener = () => void;

const listeners = new Set<StoreListener>();
let snapshot: CommandStoreSnapshot = DEFAULT_SNAPSHOT;
let activeHandlers: WorkspaceCommandHandlers | null = null;
let keydownBindingCount = 0;

function emitChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

function setSnapshot(next: CommandStoreSnapshot): void {
  if (
    snapshot.paletteOpen === next.paletteOpen &&
    snapshot.newStoryDocOpen === next.newStoryDocOpen
  ) {
    return;
  }
  snapshot = next;
  emitChange();
}

export function setPaletteOpen(open: boolean): void {
  setSnapshot({ ...snapshot, paletteOpen: open });
}

export function setNewStoryDocOpen(open: boolean): void {
  setSnapshot({ ...snapshot, newStoryDocOpen: open });
}

function focusLibrarySearchInput(): void {
  if (typeof document === "undefined") return;
  const input = document.getElementById("library-search");
  if (input instanceof HTMLInputElement) {
    input.focus();
    input.select();
  }
}

function scheduleLibrarySearchFocus(): void {
  if (typeof window === "undefined") return;
  window.requestAnimationFrame(() => {
    focusLibrarySearchInput();
  });
}

function runFocusLibrarySearch(): void {
  if (!activeHandlers?.pathname.startsWith("/workspace/library")) {
    activeHandlers?.navigate("/workspace/library");
    scheduleLibrarySearchFocus();
    return;
  }
  focusLibrarySearchInput();
}

function runNewStoryDoc(): void {
  if (!activeHandlers?.pathname.startsWith("/workspace/library")) {
    activeHandlers?.navigate("/workspace/library");
  }
  setNewStoryDocOpen(true);
}

function runFocusActiveChapter(): void {
  if (typeof document !== "undefined") {
    const target =
      document.querySelector<HTMLElement>("[data-active-chapter]") ??
      document.querySelector<HTMLElement>("[data-tree-row]");
    target?.focus();
    if (target && document.activeElement === target) return;
  }
  activeHandlers?.navigate(ROUTE_BY_COMMAND["nav-write"] ?? "/workspace/write");
}

const COMMAND_RUNNERS: Readonly<Record<Exclude<CommandId, "toggle-command-palette">, () => void>> =
  {
    "nav-home": () => activeHandlers?.navigate(ROUTE_BY_COMMAND["nav-home"] ?? "/home"),
    "nav-write": runFocusActiveChapter,
    "nav-library": () =>
      activeHandlers?.navigate(ROUTE_BY_COMMAND["nav-library"] ?? "/workspace/library"),
    "nav-settings": () =>
      activeHandlers?.navigate(ROUTE_BY_COMMAND["nav-settings"] ?? "/workspace/settings"),
    "toggle-sidebar": () => activeHandlers?.toggleSidebar(),
    "history-back": () => activeHandlers?.stepHistory?.(-1),
    "history-forward": () => activeHandlers?.stepHistory?.(1),
    "focus-library-search": runFocusLibrarySearch,
    "new-story-doc": runNewStoryDoc,
    "theme-system": () => setThemePreference("system"),
    "theme-light": () => setThemePreference("light"),
    "theme-dark": () => setThemePreference("dark"),
  };

export function executeCommand(rawId: unknown): boolean {
  const parsed = v.safeParse(CommandIdSchema, rawId);
  if (!parsed.success) return false;
  const id = parsed.output;

  if (id === "toggle-command-palette") {
    setPaletteOpen(!snapshot.paletteOpen);
    return true;
  }

  setPaletteOpen(false);
  COMMAND_RUNNERS[id]();
  return true;
}

function onWindowKeyDown(event: KeyboardEvent): void {
  if (!activeHandlers) return;
  const matched = matchShortcutCommand(event, getDesktopPlatform(), activeHandlers.pathname);
  if (!matched) return;
  event.preventDefault();
  executeCommand(matched);
}

function attachKeydownListener(): void {
  if (typeof window === "undefined") return;
  if (keydownBindingCount === 0) {
    window.addEventListener("keydown", onWindowKeyDown);
  }
  keydownBindingCount += 1;
}

function detachKeydownListener(): void {
  if (typeof window === "undefined" || keydownBindingCount === 0) return;
  keydownBindingCount -= 1;
  if (keydownBindingCount === 0) {
    window.removeEventListener("keydown", onWindowKeyDown);
  }
}

export function getCommandSnapshot(): CommandStoreSnapshot {
  return snapshot;
}

export function subscribeCommands(listener: StoreListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCommandStore(): CommandStoreSnapshot {
  return useSyncExternalStore(subscribeCommands, getCommandSnapshot, () => DEFAULT_SNAPSHOT);
}

export function useWorkspaceCommandBinding(
  handlers: WorkspaceCommandHandlers,
): CommandStoreSnapshot {
  activeHandlers = handlers;

  const subscribeWithKeyboard = useCallback(
    (listener: StoreListener) => {
      activeHandlers = handlers;
      attachKeydownListener();
      const unsubscribeStore = subscribeCommands(listener);
      return () => {
        unsubscribeStore();
        detachKeydownListener();
      };
    },
    [handlers],
  );

  return useSyncExternalStore(subscribeWithKeyboard, getCommandSnapshot, () => DEFAULT_SNAPSHOT);
}

/** @internal Reset command store state between unit tests. */
export function resetCommandStoreForTests(handlers: WorkspaceCommandHandlers | null = null): void {
  snapshot = DEFAULT_SNAPSHOT;
  activeHandlers = handlers;
  listeners.clear();
}
