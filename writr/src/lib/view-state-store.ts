import { useSyncExternalStore } from "react";

import type { LibraryGroupFilter, LibraryViewMode } from "@/types/library";

export interface LibraryViewState {
  readonly query: string;
  readonly group: LibraryGroupFilter;
  readonly viewMode: LibraryViewMode;
  readonly selectedId: string | null;
}

const DEFAULT_LIBRARY_VIEW_STATE: LibraryViewState = {
  query: "",
  group: "all",
  viewMode: "grid",
  selectedId: null,
};

type Listener = () => void;

const listeners = new Set<Listener>();
let libraryState: LibraryViewState = DEFAULT_LIBRARY_VIEW_STATE;
const scrollPositions = new Map<string, number>();

function emitChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

function updateLibraryState(patch: Partial<LibraryViewState>): void {
  const next: LibraryViewState = {
    query: patch.query ?? libraryState.query,
    group: patch.group ?? libraryState.group,
    viewMode: patch.viewMode ?? libraryState.viewMode,
    selectedId: "selectedId" in patch ? (patch.selectedId ?? null) : libraryState.selectedId,
  };
  if (
    next.query === libraryState.query &&
    next.group === libraryState.group &&
    next.viewMode === libraryState.viewMode &&
    next.selectedId === libraryState.selectedId
  ) {
    return;
  }
  libraryState = next;
  emitChange();
}

export function getLibraryViewState(): LibraryViewState {
  return libraryState;
}

export function setLibraryQuery(query: string): void {
  updateLibraryState({ query });
}

export function setLibraryGroup(group: LibraryGroupFilter): void {
  updateLibraryState({ group });
}

export function setLibraryViewMode(viewMode: LibraryViewMode): void {
  updateLibraryState({ viewMode });
}

export function setLibrarySelectedId(selectedId: string | null): void {
  updateLibraryState({ selectedId });
}

export function resetLibraryFilters(): void {
  updateLibraryState({ query: "", group: "all" });
}

export function subscribeLibraryViewState(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLibraryViewState(): LibraryViewState {
  return useSyncExternalStore(
    subscribeLibraryViewState,
    getLibraryViewState,
    () => DEFAULT_LIBRARY_VIEW_STATE,
  );
}

export function recordScrollTop(key: string, scrollTop: number): void {
  if (!key || !Number.isFinite(scrollTop)) return;
  scrollPositions.set(key, Math.max(0, Math.round(scrollTop)));
}

export function getScrollTop(key: string): number {
  return scrollPositions.get(key) ?? 0;
}

/**
 * Scroll active workspace view containers back to the top.
 * Returns true if any container was scrolled down and got reset.
 */
export function scrollActiveWorkspaceToTop(reduceMotion: boolean): boolean {
  if (typeof document === "undefined") return false;
  const containers = document.querySelectorAll<HTMLElement>("[data-scroll-view]");
  let didScroll = false;

  for (const el of containers) {
    if (el.scrollTop > 0) {
      didScroll = true;
      el.scrollTo({
        top: 0,
        behavior: reduceMotion ? "auto" : "smooth",
      });
      const key = el.dataset.scrollKey;
      if (key) {
        recordScrollTop(key, 0);
      }
    }
  }

  return didScroll;
}

/** @internal Reset view state between unit tests. */
export function resetViewStateForTests(): void {
  libraryState = DEFAULT_LIBRARY_VIEW_STATE;
  scrollPositions.clear();
  listeners.clear();
}
