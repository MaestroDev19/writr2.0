import { useSyncExternalStore } from "react";
import * as v from "valibot";

import { isTauri, settingsStore } from "@/lib/store";

export const THEME_STORAGE_KEY = "writr-theme";
const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)";

export const ThemePreferenceSchema = v.picklist(["system", "light", "dark"]);
export type ThemePreference = v.InferOutput<typeof ThemePreferenceSchema>;

export const ResolvedThemeSchema = v.picklist(["light", "dark"]);
export type ResolvedTheme = v.InferOutput<typeof ResolvedThemeSchema>;

export interface ThemeSnapshot {
  readonly preference: ThemePreference;
  readonly resolved: ResolvedTheme;
}

const SERVER_SNAPSHOT: ThemeSnapshot = {
  preference: "system",
  resolved: "light",
};

type ThemeListener = () => void;

const listeners = new Set<ThemeListener>();
let initialized = false;
let currentSnapshot: ThemeSnapshot = SERVER_SNAPSHOT;

function readSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia(DARK_MEDIA_QUERY).matches ? "dark" : "light";
}

export function parseThemePreference(raw: unknown): ThemePreference {
  const parsed = v.safeParse(ThemePreferenceSchema, raw);
  return parsed.success ? parsed.output : "system";
}

export function resolveTheme(
  preference: ThemePreference,
  systemTheme: ResolvedTheme,
): ResolvedTheme {
  return preference === "system" ? systemTheme : preference;
}

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    return parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

function writeStoredPreference(preference: ThemePreference): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Ignore storage quota or restricted context errors
    }
  }
  void settingsStore
    .set(THEME_STORAGE_KEY, preference)
    .then(() => settingsStore.save())
    .catch(() => {
      // Non-fatal persistence failure; localStorage holds the synchronous mirror
    });
}

let transitionUnlockFrame: number | null = null;

function applyDomTheme(resolved: ResolvedTheme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const nextDark = resolved === "dark";
  const changed = root.classList.contains("dark") !== nextDark;

  if (changed) {
    root.classList.toggle("theme-switching", true);
  }

  root.classList.toggle("dark", nextDark);
  root.style.colorScheme = resolved;

  if (!changed || typeof window === "undefined") return;

  if (typeof window.getComputedStyle === "function") {
    void window.getComputedStyle(root).color;
  }

  if (transitionUnlockFrame !== null && typeof window.cancelAnimationFrame === "function") {
    window.cancelAnimationFrame(transitionUnlockFrame);
  }

  if (typeof window.requestAnimationFrame === "function") {
    transitionUnlockFrame = window.requestAnimationFrame(() => {
      transitionUnlockFrame = null;
      root.classList.toggle("theme-switching", false);
    });
  } else {
    root.classList.toggle("theme-switching", false);
  }
}

function syncTauriWindowTheme(preference: ThemePreference): void {
  if (!isTauri) return;
  void import("@tauri-apps/api/window")
    .then(({ getCurrentWindow }) =>
      getCurrentWindow().setTheme(preference === "system" ? null : preference),
    )
    .catch(() => {
      // Ignore if running outside desktop window context
    });
}

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function updateSnapshot(preference: ThemePreference, systemTheme: ResolvedTheme): void {
  const resolved = resolveTheme(preference, systemTheme);
  if (currentSnapshot.preference === preference && currentSnapshot.resolved === resolved) {
    return;
  }
  currentSnapshot = { preference, resolved };
  applyDomTheme(resolved);
  notifyListeners();
}

function handleSystemThemeChange(nextSystem: ResolvedTheme): void {
  if (currentSnapshot.preference !== "system") return;
  updateSnapshot("system", nextSystem);
}

function attachExternalThemeListeners(): void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
  const media = window.matchMedia(DARK_MEDIA_QUERY);
  const onMediaChange = (event: MediaQueryListEvent) => {
    handleSystemThemeChange(event.matches ? "dark" : "light");
  };
  media.addEventListener("change", onMediaChange);

  if (isTauri) {
    void import("@tauri-apps/api/window")
      .then(({ getCurrentWindow }) =>
        getCurrentWindow().onThemeChanged(({ payload }) => {
          const parsed = v.safeParse(ResolvedThemeSchema, payload);
          if (parsed.success) {
            handleSystemThemeChange(parsed.output);
          }
        }),
      )
      .catch(() => {
        // Fallback to matchMedia listener already attached above
      });
  }
}

function ensureInitialized(): void {
  if (initialized) return;
  initialized = true;
  const preference = readStoredPreference();
  const resolved = resolveTheme(preference, readSystemTheme());
  currentSnapshot = { preference, resolved };
  applyDomTheme(resolved);
  syncTauriWindowTheme(preference);
  attachExternalThemeListeners();
}

export function setThemePreference(next: ThemePreference): void {
  ensureInitialized();
  const validated = parseThemePreference(next);
  writeStoredPreference(validated);
  updateSnapshot(validated, readSystemTheme());
  syncTauriWindowTheme(validated);
}

export function getThemeSnapshot(): ThemeSnapshot {
  ensureInitialized();
  return currentSnapshot;
}

export function subscribeTheme(listener: ThemeListener): () => void {
  ensureInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useThemePreference(): ThemeSnapshot {
  return useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => SERVER_SNAPSHOT);
}

/** @internal Reset module state between unit tests. */
export function resetThemeStoreForTests(): void {
  initialized = false;
  listeners.clear();
  currentSnapshot = SERVER_SNAPSHOT;
}
