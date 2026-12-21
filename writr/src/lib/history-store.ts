import { useSyncExternalStore } from "react";
import * as v from "valibot";

const WorkspacePathSchema = v.pipe(
  v.string(),
  v.check((val) => val.startsWith("/workspace"), "Workspace history accepts only /workspace paths"),
);

const MAX_HISTORY_ENTRIES = 50;

export interface WorkspaceHistorySnapshot {
  readonly entries: readonly string[];
  readonly index: number;
  readonly canGoBack: boolean;
  readonly canGoForward: boolean;
}

const DEFAULT_SNAPSHOT: WorkspaceHistorySnapshot = {
  entries: ["/workspace/write"],
  index: 0,
  canGoBack: false,
  canGoForward: false,
};

type HistoryListener = () => void;

const listeners = new Set<HistoryListener>();
let snapshot: WorkspaceHistorySnapshot = DEFAULT_SNAPSHOT;

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function buildSnapshot(entries: readonly string[], index: number): WorkspaceHistorySnapshot {
  return {
    entries,
    index,
    canGoBack: index > 0,
    canGoForward: index >= 0 && index < entries.length - 1,
  };
}

export function recordWorkspacePath(rawPath: string): void {
  const parsed = v.safeParse(WorkspacePathSchema, rawPath);
  if (!parsed.success) return;
  const nextPath = parsed.output === "/workspace" ? "/workspace/write" : parsed.output;

  if (snapshot.entries[snapshot.index] === nextPath) {
    return;
  }

  const head = snapshot.entries.slice(0, snapshot.index + 1);
  const appended = [...head, nextPath];
  const trimmed =
    appended.length > MAX_HISTORY_ENTRIES
      ? appended.slice(appended.length - MAX_HISTORY_ENTRIES)
      : appended;

  snapshot = buildSnapshot(trimmed, trimmed.length - 1);
  emit();
}

export function stepWorkspaceHistory(delta: -1 | 1): string | null {
  const nextIndex = snapshot.index + delta;
  if (nextIndex < 0 || nextIndex >= snapshot.entries.length) {
    return null;
  }
  const target = snapshot.entries[nextIndex];
  if (!target) return null;
  snapshot = buildSnapshot(snapshot.entries, nextIndex);
  emit();
  return target;
}

export function getWorkspaceHistorySnapshot(): WorkspaceHistorySnapshot {
  return snapshot;
}

export function subscribeWorkspaceHistory(listener: HistoryListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useWorkspaceHistory(): WorkspaceHistorySnapshot {
  return useSyncExternalStore(
    subscribeWorkspaceHistory,
    getWorkspaceHistorySnapshot,
    () => DEFAULT_SNAPSHOT,
  );
}

/** @internal Reset history store between unit tests. */
export function resetHistoryStoreForTests(initialPath = "/workspace/write"): void {
  listeners.clear();
  snapshot = buildSnapshot([initialPath], 0);
}
