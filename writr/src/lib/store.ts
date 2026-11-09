import { LazyStore } from "@tauri-apps/plugin-store"
import { Stronghold } from "@tauri-apps/plugin-stronghold"
import { appDataDir, join } from "@tauri-apps/api/path"

// Settings store for non-sensitive data (theme, flags, preferences)
export const settingsStore = new LazyStore("settings.json")

const VAULT_FILE = "vault.hold"
const VAULT_CLIENT = "writr-client"
const VAULT_PASSWORD = "writr-local-vault"

// Cached vault instance (avoids reloading snapshot on every call)
let vaultPromise: Promise<{ stronghold: Stronghold; store: any }> | null = null

async function getVault() {
    if (!vaultPromise) {
        vaultPromise = (async () => {
            const vaultPath = await join(await appDataDir(), VAULT_FILE)
            let stronghold: Stronghold
            try {
                stronghold = await Stronghold.load(vaultPath, VAULT_PASSWORD)
            } catch {
                stronghold = await Stronghold.load(vaultPath, VAULT_PASSWORD)
            }

            let client
            try {
                client = await stronghold.loadClient(VAULT_CLIENT)
            } catch {
                client = await stronghold.createClient(VAULT_CLIENT)
            }

            return { stronghold, store: client.getStore() }
        })()
    }
    return vaultPromise
}

/* -------------------------------------------------------------
 * Stronghold Secrets (Vault: encrypted binary snapshot on disk)
 * ------------------------------------------------------------- */

export async function saveSecret(key: string, value: string): Promise<void> {
    const { stronghold, store } = await getVault()
    const data = Array.from(new TextEncoder().encode(value))
    await store.insert(key, data)
    await stronghold.save()
}

export async function getSecret(key: string): Promise<string | null> {
    const { store } = await getVault()
    const data = await store.get(key)
    return data && data.length ? new TextDecoder().decode(new Uint8Array(data)) : null
}

export async function deleteSecret(key: string): Promise<void> {
    const { stronghold, store } = await getVault()
    await store.remove(key)
    await stronghold.save()
}

/* -------------------------------------------------------------
 * Auth Tokens (Access Token in Store, Refresh Token in Vault)
 * ------------------------------------------------------------- */

export async function getStoredAccessToken(): Promise<string | null> {
    const val = await settingsStore.get<string | { value?: string }>("access_token")
    if (typeof val === "string") return val
    return val?.value ?? null
}

export async function setStoredAccessToken(token: string | null): Promise<void> {
    if (token) await settingsStore.set("access_token", token)
    else await settingsStore.delete("access_token")
    await settingsStore.save()
}

export const getStoredRefreshToken = () => getSecret("refresh_token")

export const setStoredRefreshToken = (token: string | null) =>
    token ? saveSecret("refresh_token", token) : deleteSecret("refresh_token")

export async function saveAuthSession(session: { access_token?: string; refresh_token?: string }): Promise<void> {
    if (session.access_token) await setStoredAccessToken(session.access_token)
    if (session.refresh_token) await setStoredRefreshToken(session.refresh_token)
}

export async function clearAuthSession(): Promise<void> {
    await setStoredAccessToken(null)
    await setStoredRefreshToken(null)
}

/**
 * Decode JWT exp locally with 60s buffer (0ms latency, zero network call, offline-safe)
 */
export function isTokenValid(token: string | null): boolean {
    if (!token) return false
    try {
        const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))
        return typeof payload.exp === "number" && payload.exp * 1000 > Date.now() + 60_000
    } catch {
        return false
    }
}

/* -------------------------------------------------------------
 * Setup Flags
 * ------------------------------------------------------------- */

export async function isSetupCompleted(): Promise<boolean> {
    const val = await settingsStore.get<boolean | { value?: boolean }>("setup_completed")
    if (typeof val === "boolean") return val
    return val?.value ?? false
}

export async function setSetupCompleted(completed: boolean): Promise<void> {
    await settingsStore.set("setup_completed", completed)
    await settingsStore.save()
}
