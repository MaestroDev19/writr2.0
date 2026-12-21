import { useSyncExternalStore } from "react";
import * as v from "valibot";

import type { ShellLayoutMode } from "@/lib/layout-store";
import { settingsStore } from "@/lib/store";
import type { LibraryEntry } from "@/types/library";

export const SOURCES_STORAGE_KEY = "writr-sources-pane-prefs-v2";
const SOURCES_OVERLAY_QUERY = "(max-width: 1023px)";

export const SOURCES_PANE_DEFAULT_PX = 360;
export const SOURCES_PANE_MIN_PX = 300;
export const SOURCES_PANE_MAX_PX = 480;

export type SourceKind = "web" | "docx" | "md" | "txt" | "research";

export const SOURCE_KIND_LABELS: Readonly<Record<SourceKind, string>> = {
  web: "Web page",
  docx: "Word document",
  md: "Markdown file",
  txt: "Text file",
  research: "Research note",
};

export const SourcesPanePrefsSchema = v.object({
  open: v.boolean(),
  widthPx: v.number(),
});

export type SourcesPanePrefs = v.InferOutput<typeof SourcesPanePrefsSchema>;

export interface SourcesPaneSnapshot {
  readonly open: boolean;
  readonly overlayOpen: boolean;
  readonly widthPx: number;
  readonly mode: ShellLayoutMode;
}

export interface LibraryArchiveSnapshot {
  readonly entries: readonly LibraryEntry[];
  readonly sourceEntries: readonly LibraryEntry[];
}

const LOCAL_OWNER_ID = "local";

export const INITIAL_LIBRARY_ENTRIES: readonly LibraryEntry[] = [
  {
    id: "lib-ferryman",
    ownerId: LOCAL_OWNER_ID,
    title: "The Ferryman",
    category: "character",
    excerpt:
      "Speaks only in tide-bell intervals; keeps a brass tally-slate under his oilskin coat for passengers.",
    content:
      "Speaks only in tide-bell intervals; keeps a brass tally-slate under his oilskin coat for passengers who cannot pay in silver.",
    tags: ["harbor", "act-1"],
    group: "story",
    assistantStatus: "ready",
    chunkCount: 4,
    updatedAt: "Today",
  },
  {
    id: "lib-pacing-critique",
    ownerId: LOCAL_OWNER_ID,
    title: "Ch. 3 Pacing Notes",
    category: "critique",
    excerpt:
      "Middle act drags after the dockyard confrontation; trim two exposition paragraphs before the crossing.",
    content:
      "Middle act drags after the dockyard confrontation; trim two exposition paragraphs before the crossing so the arrival at Lock Nine lands with urgency.",
    tags: ["revision", "pacing"],
    group: "critiques",
    assistantStatus: "ready",
    chunkCount: 2,
    updatedAt: "Yesterday",
  },
  {
    id: "lib-subtext-tip",
    ownerId: LOCAL_OWNER_ID,
    title: "Subtext Over Explanation",
    category: "tip",
    excerpt:
      "Never state in dialogue what a prop, gesture, or hesitation can carry for the reader.",
    content:
      "Never state in dialogue what a prop, gesture, or hesitation can carry for the reader. Let characters talk around the real tension.",
    tags: ["craft", "dialogue"],
    group: "tips",
    assistantStatus: "ready",
    chunkCount: 1,
    updatedAt: "Nov 26",
  },
  {
    id: "lib-sealed-ledger",
    ownerId: LOCAL_OWNER_ID,
    title: "The Sealed Ledger",
    category: "lore",
    excerpt:
      "Bound in oiled calfskin with seven names struck out in red wax, recovered from the lower archive.",
    content:
      "Bound in oiled calfskin with seven names struck out in red wax, recovered from the lower archive after the flood of '42.",
    tags: ["archive", "mystery"],
    group: "story",
    assistantStatus: "ready",
    chunkCount: 3,
    updatedAt: "Nov 25",
  },
  {
    id: "lib-mourning-crape",
    ownerId: LOCAL_OWNER_ID,
    title: "Mourning Crape Customs",
    category: "research",
    excerpt:
      "Dull black bombazine and heavy crape veils worn for a year and a day before lightening to half-mourning.",
    content:
      "Dull black bombazine and heavy crape veils worn for a year and a day before lightening to slate grey and lavender in half-mourning.",
    tags: ["historical", "wardrobe"],
    group: "research",
    assistantStatus: "ready",
    metadata: {
      source: "web",
      sourceUrl: "https://victorian-customs.example/mourning-crape",
      fetchedAt: "2026-11-24T09:00:00Z",
      createdAt: "2026-11-24T09:00:00Z",
    },
    chunkCount: 5,
    updatedAt: "Nov 24",
  },
  {
    id: "lib-act-one-outline",
    ownerId: LOCAL_OWNER_ID,
    title: "Act I Outline",
    category: "story",
    excerpt:
      "Three-beat opening structure moving from the foundry mark discovery to the midnight sluice crossing.",
    content:
      "Three-beat opening structure moving from the foundry mark discovery to the midnight sluice crossing. Ends on the broken lantern signal.",
    tags: ["outline", "act-1"],
    group: "story",
    assistantStatus: "ready",
    chunkCount: 6,
    updatedAt: "Nov 23",
  },
  {
    id: "lib-maras-sword",
    ownerId: LOCAL_OWNER_ID,
    title: "Mara's Sword",
    category: "artifact",
    excerpt:
      "A short river-steel blade stamped with the Lock Nine foundry mark, its shagreen grip darkened by salt.",
    content:
      "A short river-steel blade stamped with the Lock Nine foundry mark, its shagreen grip darkened by salt and lamp oil.",
    tags: ["prop", "mara"],
    group: "story",
    assistantStatus: "ready",
    chunkCount: 2,
    updatedAt: "Nov 22",
  },
  {
    id: "lib-canal-lock-survey",
    ownerId: LOCAL_OWNER_ID,
    title: "1842 Canal Lock Survey",
    category: "research",
    excerpt:
      "Masonry sluice dimensions, mitre-gate oak thicknesses, and night-watch lantern clearances for Lock Nine.",
    content:
      "Masonry sluice dimensions, mitre-gate oak thicknesses, and night-watch lantern clearances recorded during the 1842 municipal canal survey.",
    tags: ["engineering", "canal"],
    group: "research",
    assistantStatus: "ready",
    metadata: {
      source: "manual",
      fileName: "1842-canal-lock-survey.docx",
      extension: "docx",
      createdAt: "2026-11-21T14:00:00Z",
    },
    chunkCount: 4,
    updatedAt: "Nov 21",
  },
  {
    id: "lib-lock-nine",
    ownerId: LOCAL_OWNER_ID,
    title: "Lock Nine Sluice",
    category: "location",
    excerpt:
      "Granite chamber where the brackish outer canal meets the freshwater cisterns beneath the guildhall.",
    content:
      "Granite chamber where the brackish outer canal meets the freshwater cisterns beneath the guildhall. Echoes carry across the upper catwalk.",
    tags: ["setting", "canal"],
    group: "story",
    assistantStatus: "ready",
    chunkCount: 3,
    updatedAt: "Nov 20",
  },
  {
    id: "lib-tide-bell-signals",
    ownerId: LOCAL_OWNER_ID,
    title: "Harbor Tide-Bell Signals",
    category: "research",
    excerpt:
      "Three strikes mark slack water at the outer bar; double rapid rings warn barges of fog lock-closure.",
    content:
      "Three strikes mark slack water at the outer bar; double rapid rings warn barges of fog lock-closure along the lower estuary.",
    tags: ["maritime", "harbor"],
    group: "research",
    assistantStatus: "ready",
    metadata: {
      source: "manual",
      fileName: "tide-bell-signals.md",
      extension: "md",
      createdAt: "2026-11-19T11:30:00Z",
    },
    chunkCount: 2,
    updatedAt: "Nov 19",
  },
];

export function isSavedSourceEntry(entry: LibraryEntry): boolean {
  if (entry.metadata?.source === "web" || entry.metadata?.sourceUrl) {
    return true;
  }
  if (entry.metadata?.extension !== undefined) {
    return true;
  }
  return entry.group === "research" || entry.category === "research";
}

export function resolveSourceKind(entry: LibraryEntry): SourceKind {
  if (entry.metadata?.source === "web" || entry.metadata?.sourceUrl) {
    return "web";
  }
  const ext = entry.metadata?.extension;
  if (ext === "docx" || ext === "md" || ext === "txt") {
    return ext;
  }
  return "research";
}

export function clampSourcesPaneWidth(rawPx: number): number {
  if (!Number.isFinite(rawPx)) return SOURCES_PANE_DEFAULT_PX;
  return Math.min(SOURCES_PANE_MAX_PX, Math.max(SOURCES_PANE_MIN_PX, Math.round(rawPx)));
}

export function parseSourcesPanePrefs(raw: unknown): SourcesPanePrefs {
  const parsed = v.safeParse(SourcesPanePrefsSchema, raw);
  if (!parsed.success) {
    return { open: true, widthPx: SOURCES_PANE_DEFAULT_PX };
  }
  return {
    open: parsed.output.open,
    widthPx: clampSourcesPaneWidth(parsed.output.widthPx),
  };
}

function buildArchiveSnapshot(entries: readonly LibraryEntry[]): LibraryArchiveSnapshot {
  return {
    entries,
    sourceEntries: entries.filter(isSavedSourceEntry),
  };
}

const DEFAULT_ARCHIVE_SNAPSHOT = buildArchiveSnapshot(INITIAL_LIBRARY_ENTRIES);

const DEFAULT_PANE_SNAPSHOT: SourcesPaneSnapshot = {
  open: true,
  overlayOpen: false,
  widthPx: SOURCES_PANE_DEFAULT_PX,
  mode: "docked",
};

type StoreListener = () => void;

const archiveListeners = new Set<StoreListener>();
const paneListeners = new Set<StoreListener>();

let archiveSnapshot: LibraryArchiveSnapshot = DEFAULT_ARCHIVE_SNAPSHOT;
let paneSnapshot: SourcesPaneSnapshot = DEFAULT_PANE_SNAPSHOT;
let paneInitialized = false;

function emitArchive(): void {
  for (const listener of archiveListeners) {
    listener();
  }
}

function emitPane(): void {
  for (const listener of paneListeners) {
    listener();
  }
}

function readPaneMode(): ShellLayoutMode {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "docked";
  }
  return window.matchMedia(SOURCES_OVERLAY_QUERY).matches ? "overlay" : "docked";
}

function readStoredPanePrefs(): SourcesPanePrefs {
  if (typeof window === "undefined") {
    return { open: true, widthPx: SOURCES_PANE_DEFAULT_PX };
  }
  try {
    const raw = window.localStorage.getItem(SOURCES_STORAGE_KEY);
    if (!raw) return { open: true, widthPx: SOURCES_PANE_DEFAULT_PX };
    return parseSourcesPanePrefs(JSON.parse(raw));
  } catch {
    return { open: true, widthPx: SOURCES_PANE_DEFAULT_PX };
  }
}

function persistPanePrefs(prefs: SourcesPanePrefs): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SOURCES_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore quota or restricted storage errors
    }
  }
  void settingsStore
    .set(SOURCES_STORAGE_KEY, prefs)
    .then(() => settingsStore.save())
    .catch(() => {
      // Non-fatal store mirror failure
    });
}

function attachPaneModeListener(): void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
  const media = window.matchMedia(SOURCES_OVERLAY_QUERY);
  const onChange = (event: MediaQueryListEvent) => {
    const nextMode: ShellLayoutMode = event.matches ? "overlay" : "docked";
    if (paneSnapshot.mode === nextMode) return;
    paneSnapshot = { ...paneSnapshot, mode: nextMode, overlayOpen: false };
    emitPane();
  };
  media.addEventListener("change", onChange);
}

function ensurePaneInitialized(): void {
  if (paneInitialized) return;
  paneInitialized = true;
  const prefs = readStoredPanePrefs();
  paneSnapshot = {
    open: prefs.open,
    overlayOpen: false,
    widthPx: prefs.widthPx,
    mode: readPaneMode(),
  };
  attachPaneModeListener();
}

export function prependLibraryEntries(nextEntries: readonly LibraryEntry[]): void {
  if (nextEntries.length === 0) return;
  archiveSnapshot = buildArchiveSnapshot([...nextEntries, ...archiveSnapshot.entries]);
  emitArchive();
}

export function getLibraryArchiveSnapshot(): LibraryArchiveSnapshot {
  return archiveSnapshot;
}

export function subscribeLibraryArchive(listener: StoreListener): () => void {
  archiveListeners.add(listener);
  return () => {
    archiveListeners.delete(listener);
  };
}

export function useLibraryArchive(): LibraryArchiveSnapshot {
  return useSyncExternalStore(
    subscribeLibraryArchive,
    getLibraryArchiveSnapshot,
    () => DEFAULT_ARCHIVE_SNAPSHOT,
  );
}

export function setDockedSourcesPaneOpen(open: boolean): void {
  ensurePaneInitialized();
  if (paneSnapshot.open === open) return;
  paneSnapshot = { ...paneSnapshot, open };
  persistPanePrefs({ open: paneSnapshot.open, widthPx: paneSnapshot.widthPx });
  emitPane();
}

export function setOverlaySourcesPaneOpen(overlayOpen: boolean): void {
  ensurePaneInitialized();
  if (paneSnapshot.overlayOpen === overlayOpen) return;
  paneSnapshot = { ...paneSnapshot, overlayOpen };
  emitPane();
}

export function toggleSourcesPane(): void {
  ensurePaneInitialized();
  if (paneSnapshot.mode === "overlay") {
    setOverlaySourcesPaneOpen(!paneSnapshot.overlayOpen);
    return;
  }
  setDockedSourcesPaneOpen(!paneSnapshot.open);
}

export function setSourcesPaneWidthPx(rawPx: number): void {
  ensurePaneInitialized();
  const clamped = clampSourcesPaneWidth(rawPx);
  if (paneSnapshot.widthPx === clamped) return;
  paneSnapshot = { ...paneSnapshot, widthPx: clamped };
  persistPanePrefs({ open: paneSnapshot.open, widthPx: clamped });
  emitPane();
}

export function getSourcesPaneSnapshot(): SourcesPaneSnapshot {
  ensurePaneInitialized();
  return paneSnapshot;
}

export function subscribeSourcesPane(listener: StoreListener): () => void {
  ensurePaneInitialized();
  paneListeners.add(listener);
  return () => {
    paneListeners.delete(listener);
  };
}

export function useSourcesPane(): SourcesPaneSnapshot {
  return useSyncExternalStore(
    subscribeSourcesPane,
    getSourcesPaneSnapshot,
    () => DEFAULT_PANE_SNAPSHOT,
  );
}

/** @internal Reset shared library and sources pane stores between unit tests. */
export function resetLibraryStoreForTests(): void {
  archiveSnapshot = DEFAULT_ARCHIVE_SNAPSHOT;
  archiveListeners.clear();
  paneInitialized = false;
  paneListeners.clear();
  paneSnapshot = DEFAULT_PANE_SNAPSHOT;
}
