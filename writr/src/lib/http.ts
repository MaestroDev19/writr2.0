import { fetch as tauriFetch } from "@tauri-apps/plugin-http";
import * as v from "valibot";

import type { RequestOptions } from "@/types";

import {
  clearAuthSession,
  getStoredAccessToken,
  getStoredRefreshToken,
  isTauri,
  saveAuthSession,
} from "./store";

export type { RequestOptions };
export { isTauri };

const DEFAULT_API_BASE_URL = "https://writr2-0.vercel.app";
const API_BASE_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, "");

const RefreshResponseSchema = v.object({
  session: v.optional(
    v.object({
      access_token: v.optional(v.string()),
      refresh_token: v.optional(v.string()),
      expires_at: v.optional(v.number()),
    }),
  ),
});

const ErrorPayloadSchema = v.object({
  error: v.optional(v.string()),
  message: v.optional(v.string()),
});

export async function nativeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (!isTauri) {
    return window.fetch(input, init);
  }
  try {
    return await tauriFetch(input, init);
  } catch (tauriErr: unknown) {
    const errStr = tauriErr instanceof Error ? tauriErr.message : String(tauriErr);
    if (errStr.toLowerCase().includes("not allowed on the configured scope")) {
      return window.fetch(input, init);
    }
    throw tauriErr;
  }
}

export async function refreshAuthSession(): Promise<string | null> {
  const refreshToken = await getStoredRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await nativeFetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
      signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(2500) : undefined,
    });

    if (!res.ok) {
      await clearAuthSession();
      return null;
    }

    const parsed = v.safeParse(RefreshResponseSchema, await res.json());
    const session = parsed.success ? parsed.output.session : undefined;
    if (session?.access_token) {
      await saveAuthSession(session);
      return session.access_token;
    }
  } catch {
    await clearAuthSession();
  }
  return null;
}

let refreshInFlight: Promise<string | null> | null = null;

function refreshOnce(): Promise<string | null> {
  refreshInFlight ??= refreshAuthSession().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function sendRequest(url: string, init: RequestInit): Promise<Response> {
  try {
    return await nativeFetch(url, init);
  } catch (netErr: unknown) {
    const errStr = netErr instanceof Error ? netErr.message : String(netErr);
    const lower = errStr.toLowerCase();
    if (
      lower.includes("connect") ||
      lower.includes("failed to fetch") ||
      lower.includes("network") ||
      lower.includes("econnrefused")
    ) {
      throw new Error(`Cannot connect to backend at ${API_BASE_URL}. Is the backend running?`);
    }
    throw new Error(errStr);
  }
}

async function readErrorMessage(res: Response): Promise<string> {
  const errorText = await res.text();
  try {
    const parsed = v.safeParse(ErrorPayloadSchema, JSON.parse(errorText));
    if (parsed.success) {
      return parsed.output.error || parsed.output.message || errorText;
    }
  } catch {
    // plain-text response
  }
  return errorText || `HTTP error ${res.status}`;
}

function canRefreshOn401(status: number, endpoint: string, isRetry: boolean): boolean {
  return (
    status === 401 &&
    !isRetry &&
    !endpoint.includes("/api/auth/refresh") &&
    !endpoint.includes("/api/auth/login")
  );
}

export async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const url = endpoint.startsWith("http") ? endpoint : `${API_BASE_URL}${endpoint}`;
  const { token, skipAuth = false, headers, _retry = false, ...rest } = options;
  const resolvedToken = token === undefined && !skipAuth ? await getStoredAccessToken() : token;

  const res = await sendRequest(url, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(resolvedToken ? { Authorization: `Bearer ${resolvedToken}` } : {}),
      ...headers,
    },
  });

  if (!res.ok) {
    if (canRefreshOn401(res.status, endpoint, _retry)) {
      const newToken = await refreshOnce();
      if (newToken) {
        return request<T>(endpoint, { ...options, token: newToken, _retry: true });
      }
      window.location.hash = "#/login";
    }
    throw new Error(await readErrorMessage(res));
  }

  return (await res.json()) as T;
}
