export interface KeyedDebouncer<T> {
  schedule(key: string, payload: T): void;
  flush(key: string): void;
  flushAll(): void;
  cancel(key: string): void;
  cancelAll(): void;
  hasPending(key: string): boolean;
}

interface PendingEntry<T> {
  timer: ReturnType<typeof setTimeout>;
  payload: T;
}

/**
 * Pure trailing debouncer keyed by document ID (zero `useEffect`).
 *
 * Preconditions:
 * - `delayMs >= 0`.
 * Postconditions:
 * - Rapid `schedule(k, v_1..v_n)` calls within `delayMs` fire `onFire(k, v_n)` once.
 * - Distinct keys `k1 !== k2` maintain independent timers so switching documents never drops work.
 */
export function createKeyedDebouncer<T>(
  delayMs: number,
  onFire: (key: string, payload: T) => void,
): KeyedDebouncer<T> {
  const safeDelay = Math.max(0, delayMs);
  const pending = new Map<string, PendingEntry<T>>();

  function cancel(key: string): void {
    const existing = pending.get(key);
    if (!existing) return;
    clearTimeout(existing.timer);
    pending.delete(key);
  }

  function flush(key: string): void {
    const existing = pending.get(key);
    if (!existing) return;
    clearTimeout(existing.timer);
    pending.delete(key);
    onFire(key, existing.payload);
  }

  function schedule(key: string, payload: T): void {
    cancel(key);
    const timer = setTimeout(() => {
      const entry = pending.get(key);
      if (!entry) return;
      pending.delete(key);
      onFire(key, entry.payload);
    }, safeDelay);
    pending.set(key, { timer, payload });
  }

  function flushAll(): void {
    for (const key of [...pending.keys()]) {
      flush(key);
    }
  }

  function cancelAll(): void {
    for (const key of [...pending.keys()]) {
      cancel(key);
    }
  }

  return {
    schedule,
    flush,
    flushAll,
    cancel,
    cancelAll,
    hasPending: (key: string) => pending.has(key),
  };
}
