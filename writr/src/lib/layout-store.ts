import { useSyncExternalStore } from "react";
import * as v from "valibot";

import { settingsStore } from "@/lib/store";

export const LAYOUT_STORAGE_KEY = "writr-sidebar-prefs-v3";
const OVERLAY_MEDIA_QUERY = "(max-width: 899px)";

export const SIDEBAR_DEFAULT_PX = 256;
export const SIDEBAR_MIN_PX = 228;
export const SIDEBAR_MAX_PX = 340;

export const SidebarPrefsSchema = v.object({
  open: v.boolean(),
  widthPx: v.number(),
});

export type SidebarPrefs = v.InferOutput<typeof SidebarPrefsSchema>;
export type ShellLayoutMode = "docked" | "overlay";

export interface ShellLayoutSnapshot {
  readonly open: boolean;
  readonly overlayOpen: boolean;
  readonly widthPx: number;
  readonly mode: ShellLayoutMode;
}

const DEFAULT_SNAPSHOT: ShellLayoutSnapshot = {
  open: true,
  overlayOpen: false,
  widthPx: SIDEBAR_DEFAULT_PX,
  mode: "docked",
};

type LayoutListener = () => void;

const listeners = new Set<LayoutListener>();
let initialized = false;
let snapshot: ShellLayoutSnapshot = DEFAULT_SNAPSHOT;

export function clampSidebarWidth(rawPx: number): number {
  if (!Number.isFinite(rawPx)) return SIDEBAR_DEFAULT_PX;
  return Math.min(SIDEBAR_MAX_PX, Math.max(SIDEBAR_MIN_PX, Math.round(rawPx)));
}

export function parseSidebarPrefs(raw: unknown): SidebarPrefs {
  const parsed = v.safeParse(SidebarPrefsSchema, raw);
  if (!parsed.success) {
    return { open: true, widthPx: SIDEBAR_DEFAULT_PX };
  }
  return {
    open: parsed.output.open,
    widthPx: clampSidebarWidth(parsed.output.widthPx),
  };
}

function readLayoutMode(): ShellLayoutMode {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "docked";
  }
  return window.matchMedia(OVERLAY_MEDIA_QUERY).matches ? "overlay" : "docked";
}

function readStoredPrefs(): SidebarPrefs {
  if (typeof window === "undefined") {
    return { open: true, widthPx: SIDEBAR_DEFAULT_PX };
  }
  try {
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return { open: true, widthPx: SIDEBAR_DEFAULT_PX };
    return parseSidebarPrefs(JSON.parse(raw));
  } catch {
    return { open: true, widthPx: SIDEBAR_DEFAULT_PX };
  }
}

function persistPrefs(prefs: SidebarPrefs): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore quota or restricted storage errors
    }
  }
  void settingsStore
    .set(LAYOUT_STORAGE_KEY, prefs)
    .then(() => settingsStore.save())
    .catch(() => {
      // Non-fatal store mirror failure
    });
}

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function attachModeListener(): void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
  const media = window.matchMedia(OVERLAY_MEDIA_QUERY);
  const onChange = (event: MediaQueryListEvent) => {
    const nextMode: ShellLayoutMode = event.matches ? "overlay" : "docked";
    if (snapshot.mode === nextMode) return;
    snapshot = {
      ...snapshot,
      mode: nextMode,
      overlayOpen: false,
    };
    emit();
  };
  media.addEventListener("change", onChange);
}

function ensureInitialized(): void {
  if (initialized) return;
  initialized = true;
  const prefs = readStoredPrefs();
  snapshot = {
    open: prefs.open,
    overlayOpen: false,
    widthPx: prefs.widthPx,
    mode: readLayoutMode(),
  };
  attachModeListener();
}

export function setDockedSidebarOpen(open: boolean): void {
  ensureInitialized();
  if (snapshot.open === open) return;
  snapshot = { ...snapshot, open };
  persistPrefs({ open: snapshot.open, widthPx: snapshot.widthPx });
  emit();
}

export function setOverlaySidebarOpen(overlayOpen: boolean): void {
  ensureInitialized();
  if (snapshot.overlayOpen === overlayOpen) return;
  snapshot = { ...snapshot, overlayOpen };
  emit();
}

export function toggleWorkspaceSidebar(): void {
  ensureInitialized();
  if (snapshot.mode === "overlay") {
    setOverlaySidebarOpen(!snapshot.overlayOpen);
    return;
  }
  setDockedSidebarOpen(!snapshot.open);
}

export function setSidebarWidthPx(rawPx: number): void {
  ensureInitialized();
  const clamped = clampSidebarWidth(rawPx);
  if (snapshot.widthPx === clamped) return;
  snapshot = { ...snapshot, widthPx: clamped };
  persistPrefs({ open: snapshot.open, widthPx: clamped });
  emit();
}

export function getShellLayoutSnapshot(): ShellLayoutSnapshot {
  ensureInitialized();
  return snapshot;
}

export function subscribeShellLayout(listener: LayoutListener): () => void {
  ensureInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useShellLayout(): ShellLayoutSnapshot {
  return useSyncExternalStore(subscribeShellLayout, getShellLayoutSnapshot, () => DEFAULT_SNAPSHOT);
}

/** @internal Reset store between unit tests. */
export function resetLayoutStoreForTests(): void {
  initialized = false;
  listeners.clear();
  snapshot = DEFAULT_SNAPSHOT;
}
