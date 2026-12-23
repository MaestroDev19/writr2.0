import * as v from "valibot";

import type { AuthSession, Book, Page } from "@/types";

import { appDataDir, join } from "@tauri-apps/api/path";
import { LazyStore } from "@tauri-apps/plugin-store";
import { type Store, Stronghold } from "@tauri-apps/plugin-stronghold";

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
const ActiveWorkspaceStateSchema = v.object({
  currentBookId: v.nullable(v.string()),
  currentPageId: v.nullable(v.string()),
  // Optional: remembers the last open chapter per book when switching books
  lastPageByBook: v.optional(v.record(v.string(), v.string()), {}),
});
interface SettingsStoreInterface {
  get<T>(key: string): Promise<T | null | undefined>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<boolean>;
  save(): Promise<void>;
}
export type ActiveWorkspaceState = v.InferOutput<typeof ActiveWorkspaceStateSchema>;
export interface ActiveBookContext {
  books: readonly Book[];
  currentBook: Book | null;
  currentPage: Page | null;
}
export interface CurrentWorkspaceStoreInterface {
  get(): Promise<ActiveWorkspaceState>;
  set(selection: { bookId: string; pageId?: string | null }): Promise<void>;
  clear(): Promise<void>;
}
// Settings store for non-sensitive data (theme, flags, preferences)
export const settingsStore: SettingsStoreInterface = isTauri
  ? new LazyStore("settings.json")
  : {
      get: async <T>(key: string): Promise<T | null> => {
        try {
          const raw = localStorage.getItem(`writr_settings_${key}`);
          return raw ? (JSON.parse(raw) as T) : null;
        } catch {
          return null;
        }
      },
      set: async (key: string, value: unknown): Promise<void> => {
        try {
          localStorage.setItem(`writr_settings_${key}`, JSON.stringify(value));
        } catch {
          // ignore
        }
      },
      delete: async (key: string): Promise<boolean> => {
        try {
          localStorage.removeItem(`writr_settings_${key}`);
          return true;
        } catch {
          return false;
        }
      },
      save: async (): Promise<void> => {
        // no-op in browser storage
      },
    };

const VAULT_FILE = "vault.hold";
const VAULT_CLIENT = "writr-client";
const VAULT_PASSWORD = "writr-local-vault";

// Cached vault instance (avoids reloading snapshot on every call)
let vaultPromise: Promise<{ stronghold: Stronghold; store: Store }> | null = null;

async function getVault() {
  if (!isTauri) {
    throw new Error("Vault is only available in Tauri desktop environment");
  }
  if (!vaultPromise) {
    vaultPromise = (async () => {
      const vaultPath = await join(await appDataDir(), VAULT_FILE);
      let stronghold: Stronghold;
      try {
        stronghold = await Stronghold.load(vaultPath, VAULT_PASSWORD);
      } catch {
        try {
          const { remove } = await import("@tauri-apps/plugin-fs");
          await remove(vaultPath);
        } catch {
          // ignore if remove fails or file does not exist
        }
        stronghold = await Stronghold.load(vaultPath, VAULT_PASSWORD);
      }

      let client: Awaited<ReturnType<Stronghold["loadClient"]>> | null = null;
      try {
        client = await stronghold.loadClient(VAULT_CLIENT);
      } catch {
        client = await stronghold.createClient(VAULT_CLIENT);
      }

      if (!client) {
        throw new Error("Failed to initialize Stronghold client");
      }

      return { stronghold, store: client.getStore() };
    })();
  }
  return vaultPromise;
}

/* -------------------------------------------------------------
 * Secrets (Tauri Stronghold Vault on desktop, sessionStorage in browser)
 * ------------------------------------------------------------- */

export async function saveSecret(key: string, value: string): Promise<void> {
  if (!isTauri) {
    try {
      sessionStorage.setItem(`writr_vault_${key}`, value);
    } catch {
      // ignore
    }
    return;
  }
  const { stronghold, store } = await getVault();
  const data = Array.from(new TextEncoder().encode(value));
  await store.insert(key, data);
  await stronghold.save();
}

export async function getSecret(key: string): Promise<string | null> {
  if (!isTauri) {
    try {
      return sessionStorage.getItem(`writr_vault_${key}`);
    } catch {
      return null;
    }
  }
  const { store } = await getVault();
  const data = await store.get(key);
  return data?.length ? new TextDecoder().decode(new Uint8Array(data)) : null;
}

export async function deleteSecret(key: string): Promise<void> {
  if (!isTauri) {
    try {
      sessionStorage.removeItem(`writr_vault_${key}`);
    } catch {
      // ignore
    }
    return;
  }
  const { stronghold, store } = await getVault();
  await store.remove(key);
  await stronghold.save();
}

/* -------------------------------------------------------------
 * Auth Tokens (Access Token in Store, Refresh Token in Vault)
 * ------------------------------------------------------------- */

export async function getStoredAccessToken(): Promise<string | null> {
  const val = await settingsStore.get<string | { value?: string }>("access_token");
  if (typeof val === "string") return val;
  return val?.value ?? null;
}

export async function setStoredAccessToken(token: string | null): Promise<void> {
  if (token) await settingsStore.set("access_token", token);
  else await settingsStore.delete("access_token");
  await settingsStore.save();
}

export const getStoredRefreshToken = () => getSecret("refresh_token");

export const setStoredRefreshToken = (token: string | null) =>
  token ? saveSecret("refresh_token", token) : deleteSecret("refresh_token");

export async function saveAuthSession(session: AuthSession): Promise<void> {
  if (session.access_token) await setStoredAccessToken(session.access_token);
  if (session.refresh_token) await setStoredRefreshToken(session.refresh_token);
}

export async function clearAuthSession(): Promise<void> {
  await setStoredAccessToken(null);
  await setStoredRefreshToken(null);
  await settingsStore.delete("user_profile");
  await settingsStore.save();
}

const UserProfileSchema = v.object({
  name: v.string(),
  email: v.string(),
  avatar: v.optional(v.string(), ""),
});

export type StoredUserProfile = v.InferOutput<typeof UserProfileSchema>;

const JwtUserPayloadSchema = v.object({
  sub: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1))),
  email: v.optional(v.string()),
  name: v.optional(v.string()),
  user_metadata: v.optional(
    v.object({
      name: v.optional(v.string()),
      full_name: v.optional(v.string()),
      avatar_url: v.optional(v.string()),
    }),
  ),
});

export async function saveUserProfile(user: {
  email: string;
  name?: string;
  avatar?: string;
}): Promise<void> {
  const name = user.name?.trim() || user.email.split("@")[0] || "Author";
  await settingsStore.set("user_profile", {
    name,
    email: user.email,
    avatar: user.avatar ?? "",
  });
  await settingsStore.save();
}

export async function getCachedUserProfile(): Promise<StoredUserProfile | null> {
  const stored = await settingsStore.get<unknown>("user_profile");
  const parsed = v.safeParse(UserProfileSchema, stored);
  return parsed.success ? parsed.output : null;
}

function decodeJwtUserPayload(token: string): v.InferOutput<typeof JwtUserPayloadSchema> | null {
  try {
    const segment = token.split(".")[1];
    if (!segment) return null;
    const raw: unknown = JSON.parse(decodeBase64Url(segment));
    const parsed = v.safeParse(JwtUserPayloadSchema, raw);
    return parsed.success ? parsed.output : null;
  } catch {
    return null;
  }
}

/**
 * Extracts the Supabase user UUID from the top-level JWT `sub` claim (`auth.uid()`).
 * Never reads `user_metadata`, which is user-editable in Supabase.
 */
export function parseOwnerIdFromToken(token: string | null): string | null {
  if (!token) return null;
  return decodeJwtUserPayload(token)?.sub ?? null;
}

export async function getOwnerId(): Promise<string> {
  const token = await getStoredAccessToken();
  const ownerId = parseOwnerIdFromToken(token);
  if (!ownerId) {
    throw new Error("Signed-in Supabase user id (sub) is missing from access token");
  }
  return ownerId;
}

export async function getStoredUserProfile(): Promise<StoredUserProfile> {
  const cached = await getCachedUserProfile();
  if (cached) return cached;

  const token = await getStoredAccessToken();
  const jwt = token ? decodeJwtUserPayload(token) : null;
  if (jwt?.email) {
    const email = jwt.email;
    const name =
      jwt.user_metadata?.full_name ||
      jwt.user_metadata?.name ||
      jwt.name ||
      email.split("@")[0] ||
      "Author";
    return {
      name,
      email,
      avatar: jwt.user_metadata?.avatar_url ?? "",
    };
  }

  return { name: "Local Author", email: "local@writr.app", avatar: "" };
}

const StoredSetupConfigSchema = v.object({
  chat_mode: v.picklist(["local", "byok"]),
  chat_model: v.string(),
  updated_at: v.optional(v.string()),
});

export type StoredSetupConfig = v.InferOutput<typeof StoredSetupConfigSchema>;

export async function getStoredSetupConfig(): Promise<StoredSetupConfig | null> {
  const raw = await settingsStore.get<unknown>("setup_config");
  const parsed = v.safeParse(StoredSetupConfigSchema, raw);
  return parsed.success ? parsed.output : null;
}

function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
  return atob(padded);
}

/**
 * Decode JWT exp locally with 60s buffer (0ms latency, zero network call, offline-safe)
 */
export function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  try {
    const segment = token.split(".")[1];
    if (!segment) return false;
    const payload = JSON.parse(decodeBase64Url(segment));
    return typeof payload.exp === "number" && payload.exp * 1000 > Date.now() + 60_000;
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------
 * Setup Flags
 * ------------------------------------------------------------- */

export async function isSetupCompleted(): Promise<boolean> {
  const val = await settingsStore.get<boolean | { value?: boolean }>("setup_completed");
  if (typeof val === "boolean") return val;
  return val?.value ?? false;
}

export async function setSetupCompleted(completed: boolean): Promise<void> {
  await settingsStore.set("setup_completed", completed);
  await settingsStore.save();
}

const ACTIVE_WORKSPACE_KEY = "active_workspace";

const EMPTY_WORKSPACE_STATE: ActiveWorkspaceState = {
  currentBookId: null,
  currentPageId: null,
  lastPageByBook: {},
};

export const currentWorkspaceStore: CurrentWorkspaceStoreInterface = {
  async get(): Promise<ActiveWorkspaceState> {
    const raw = await settingsStore.get<unknown>(ACTIVE_WORKSPACE_KEY);
    const parsed = v.safeParse(ActiveWorkspaceStateSchema, raw);
    return parsed.success ? parsed.output : EMPTY_WORKSPACE_STATE;
  },
  async set(selection: { bookId: string; pageId?: string | null }): Promise<void> {
    const current = await this.get();
    const bookmarks = { ...current.lastPageByBook };
    const nextPageId =
      selection.pageId === undefined ? (bookmarks[selection.bookId] ?? null) : selection.pageId;
    if (nextPageId) {
      bookmarks[selection.bookId] = nextPageId;
    } else if (selection.pageId === null) {
      delete bookmarks[selection.bookId];
    }
    await settingsStore.set(ACTIVE_WORKSPACE_KEY, {
      currentBookId: selection.bookId,
      currentPageId: nextPageId,
      lastPageByBook: bookmarks,
    });
    await settingsStore.save();
  },
  async clear(): Promise<void> {
    await settingsStore.delete(ACTIVE_WORKSPACE_KEY);
    await settingsStore.save();
  },
};
