import { fetch as tauriFetch } from "@tauri-apps/plugin-http"
import {
    getStoredAccessToken,
    getStoredRefreshToken,
    saveAuthSession,
    clearAuthSession,
} from "./store"

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window

export async function nativeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    if (isTauri) {
        try {
            return await tauriFetch(input, init)
        } catch (tauriErr: unknown) {
            const errStr = typeof tauriErr === "string" ? tauriErr : (tauriErr as Error)?.message || ""
            if (errStr.toLowerCase().includes("not allowed on the configured scope")) {
                // Seamless fallback to webview fetch if Tauri scope restricts
                return await window.fetch(input, init)
            }
            throw tauriErr
        }
    }
    return await window.fetch(input, init)
}

const DEFAULT_API_BASE_URL = "https://writr2-0.vercel.app"
const API_BASE_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, "")

import type { RequestOptions } from "@/types"
export type { RequestOptions }

let isRefreshing = false
let refreshSubscribers: Array<(token: string) => void> = []

function onRefreshed(token: string) {
    refreshSubscribers.forEach((cb) => cb(token))
    refreshSubscribers = []
}

/**
 * Perform token refresh with Hono / Supabase backend
 */
export async function refreshAuthSession(): Promise<string | null> {
    const refreshToken = await getStoredRefreshToken()
    if (!refreshToken) return null

    try {
        const res = await nativeFetch(`${API_BASE_URL}/api/auth/refresh`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: refreshToken }),
        })

        if (!res.ok) {
            await clearAuthSession()
            return null
        }

        const data = (await res.json()) as {
            session?: { access_token?: string; refresh_token?: string; expires_at?: number }
        }

        if (data.session?.access_token) {
            await saveAuthSession(data.session)
            return data.session.access_token
        }
    } catch {
        await clearAuthSession()
    }
    return null
}

/**
 * Universal HTTP request client
 */
export async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const url = endpoint.startsWith("http") ? endpoint : `${API_BASE_URL}${endpoint}`
    const { token, skipAuth = false, headers, _retry = false, ...rest } = options

    let resolvedToken = token
    if (resolvedToken === undefined && !skipAuth) {
        resolvedToken = await getStoredAccessToken()
    }

    const authHeaders: Record<string, string> = {
        "Content-Type": "application/json",
        ...(resolvedToken ? { Authorization: `Bearer ${resolvedToken}` } : {}),
    }

    let res: Response
    try {
        res = await nativeFetch(url, {
            ...rest,
            headers: {
                ...authHeaders,
                ...headers,
            },
        })
    } catch (netErr: unknown) {
        const errStr = typeof netErr === "string" ? netErr : (netErr as Error)?.message || String(netErr)
        if (
            errStr.toLowerCase().includes("connect") ||
            errStr.toLowerCase().includes("failed to fetch") ||
            errStr.toLowerCase().includes("network") ||
            errStr.toLowerCase().includes("econnrefused")
        ) {
            throw new Error(`Cannot connect to backend at ${API_BASE_URL}. Is the backend running?`)
        }
        throw new Error(errStr)
    }

    if (!res.ok) {
        // Intercept 401 Unauthorized for automatic silent token refresh
        if (res.status === 401 && !_retry && !endpoint.includes("/api/auth/refresh") && !endpoint.includes("/api/auth/login")) {
            if (!isRefreshing) {
                isRefreshing = true
                const newToken = await refreshAuthSession()
                isRefreshing = false

                if (newToken) {
                    onRefreshed(newToken)
                    // Retry original request with newly acquired access token
                    return request<T>(endpoint, {
                        ...options,
                        token: newToken,
                        _retry: true,
                    })
                } else {
                    // Refresh failed -> redirect to login
                    window.location.hash = "#/login"
                }
            } else {
                // Wait for ongoing refresh
                return new Promise<T>((resolve, reject) => {
                    refreshSubscribers.push((newToken) => {
                        request<T>(endpoint, {
                            ...options,
                            token: newToken,
                            _retry: true,
                        })
                            .then(resolve)
                            .catch(reject)
                    })
                })
            }
        }

        const errorText = await res.text()
        let parsedError: string
        try {
            const json = JSON.parse(errorText)
            parsedError = json.error || json.message || errorText
        } catch {
            parsedError = errorText || `HTTP error ${res.status}`
        }
        throw new Error(parsedError)
    }

    return res.json() as Promise<T>
}
