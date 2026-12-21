import { beforeEach, describe, expect, it } from "bun:test";

import {
  clampSidebarWidth,
  getShellLayoutSnapshot,
  LAYOUT_STORAGE_KEY,
  parseSidebarPrefs,
  resetLayoutStoreForTests,
  SIDEBAR_DEFAULT_PX,
  SIDEBAR_MAX_PX,
  SIDEBAR_MIN_PX,
  setSidebarWidthPx,
  toggleWorkspaceSidebar,
} from "@/lib/layout-store";

type MediaListener = (event: MediaQueryListEvent) => void;

const memoryStorage = new Map<string, string>();
let narrowViewport = false;
const mediaListeners = new Set<MediaListener>();

const mockStorage: Storage = {
  get length() {
    return memoryStorage.size;
  },
  clear() {
    memoryStorage.clear();
  },
  getItem(key: string) {
    return memoryStorage.get(key) ?? null;
  },
  key(index: number) {
    return Array.from(memoryStorage.keys())[index] ?? null;
  },
  removeItem(key: string) {
    memoryStorage.delete(key);
  },
  setItem(key: string, value: string) {
    memoryStorage.set(key, value);
  },
};

beforeEach(() => {
  memoryStorage.clear();
  mediaListeners.clear();
  narrowViewport = false;
  resetLayoutStoreForTests();

  Object.defineProperty(globalThis, "window", {
    value: {
      localStorage: mockStorage,
      matchMedia: () => ({
        get matches() {
          return narrowViewport;
        },
        addEventListener: (_type: string, cb: MediaListener) => {
          mediaListeners.add(cb);
        },
        removeEventListener: (_type: string, cb: MediaListener) => {
          mediaListeners.delete(cb);
        },
      }),
    },
    configurable: true,
    writable: true,
  });
});

describe("layout-store", () => {
  it("clamps sidebar width within [228, 340] and rejects invalid JSON shapes", () => {
    expect(clampSidebarWidth(120)).toBe(SIDEBAR_MIN_PX);
    expect(clampSidebarWidth(500)).toBe(SIDEBAR_MAX_PX);
    expect(clampSidebarWidth(Number.NaN)).toBe(SIDEBAR_DEFAULT_PX);
    expect(parseSidebarPrefs({ open: false, widthPx: 999 })).toEqual({
      open: false,
      widthPx: SIDEBAR_MAX_PX,
    });
    expect(parseSidebarPrefs("corrupt")).toEqual({ open: true, widthPx: SIDEBAR_DEFAULT_PX });
  });

  it("toggles docked vs overlay state based on < 900px viewport mode", () => {
    setSidebarWidthPx(280);
    toggleWorkspaceSidebar();
    expect(getShellLayoutSnapshot().open).toBe(false);
    expect(memoryStorage.get(LAYOUT_STORAGE_KEY)).toBe('{"open":false,"widthPx":280}');

    narrowViewport = true;
    for (const cb of mediaListeners) {
      cb({ matches: true } as MediaQueryListEvent);
    }

    expect(getShellLayoutSnapshot().mode).toBe("overlay");
    toggleWorkspaceSidebar();
    expect(getShellLayoutSnapshot().overlayOpen).toBe(true);
    expect(getShellLayoutSnapshot().open).toBe(false);
  });
});
