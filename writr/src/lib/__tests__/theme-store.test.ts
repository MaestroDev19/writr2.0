import { beforeEach, describe, expect, it } from "bun:test";

import {
  getThemeSnapshot,
  parseThemePreference,
  resetThemeStoreForTests,
  resolveTheme,
  setThemePreference,
  subscribeTheme,
  THEME_STORAGE_KEY,
} from "@/lib/theme-store";

type MediaListener = (event: MediaQueryListEvent) => void;

const memoryStorage = new Map<string, string>();
let systemDark = false;
const mediaListeners = new Set<MediaListener>();
const classSet = new Set<string>();
const styleRecord: { colorScheme: string } = { colorScheme: "" };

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

function emitSystemDark(nextDark: boolean): void {
  systemDark = nextDark;
  const event = { matches: nextDark } as MediaQueryListEvent;
  for (const listener of mediaListeners) {
    listener(event);
  }
}

beforeEach(() => {
  memoryStorage.clear();
  mediaListeners.clear();
  classSet.clear();
  styleRecord.colorScheme = "";
  systemDark = false;
  resetThemeStoreForTests();

  Object.defineProperty(globalThis, "localStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });

  Object.defineProperty(globalThis, "window", {
    value: {
      localStorage: mockStorage,
      matchMedia: () => ({
        get matches() {
          return systemDark;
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

  Object.defineProperty(globalThis, "document", {
    value: {
      documentElement: {
        classList: {
          toggle: (cls: string, force?: boolean) => {
            if (force) classSet.add(cls);
            else classSet.delete(cls);
            return classSet.has(cls);
          },
          contains: (cls: string) => classSet.has(cls),
        },
        style: styleRecord,
      },
    },
    configurable: true,
    writable: true,
  });
});

describe("theme-store", () => {
  it("parses valid theme preferences and falls back to system", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("system")).toBe("system");
    expect(parseThemePreference("sepia")).toBe("system");
    expect(parseThemePreference(null)).toBe("system");
  });

  it("resolves system preference from OS dark mode and reacts to live OS switches", () => {
    systemDark = true;
    const changes: string[] = [];
    const unsubscribe = subscribeTheme(() => {
      changes.push(getThemeSnapshot().resolved);
    });

    expect(getThemeSnapshot()).toEqual({ preference: "system", resolved: "dark" });
    expect(classSet.has("dark")).toBe(true);
    expect(styleRecord.colorScheme).toBe("dark");

    emitSystemDark(false);
    expect(getThemeSnapshot()).toEqual({ preference: "system", resolved: "light" });
    expect(classSet.has("dark")).toBe(false);
    expect(styleRecord.colorScheme).toBe("light");
    expect(changes).toEqual(["light"]);

    unsubscribe();
  });

  it("ignores OS changes when user selects explicit light or dark override", () => {
    setThemePreference("dark");
    expect(memoryStorage.get(THEME_STORAGE_KEY)).toBe("dark");
    expect(getThemeSnapshot()).toEqual({ preference: "dark", resolved: "dark" });

    emitSystemDark(false);
    expect(getThemeSnapshot()).toEqual({ preference: "dark", resolved: "dark" });

    setThemePreference("system");
    expect(getThemeSnapshot()).toEqual({ preference: "system", resolved: "light" });
  });

  it("resolveTheme maps explicit values directly", () => {
    expect(resolveTheme("light", "dark")).toBe("light");
    expect(resolveTheme("dark", "light")).toBe("dark");
    expect(resolveTheme("system", "dark")).toBe("dark");
  });
});
