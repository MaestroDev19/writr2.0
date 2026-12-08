import { QueryClient } from "@tanstack/react-query";

/**
 * Global QueryClient instance with desktop-optimized defaults.
 * Following TanStack Query best practices:
 * - Desktop apps: refetchOnWindowFocus set to false to avoid unwanted reload on app blur/focus.
 * - Sane staleTime (5 mins) and gcTime (30 mins) for local cache retention.
 * - Retry strategy avoiding endless retries on client errors.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes
      retry: (failureCount, error) => {
        // Don't retry client-side 4xx errors
        if (error instanceof Error && error.message.includes("404")) {
          return false;
        }
        return failureCount < 2;
      },
      refetchOnWindowFocus: false, // Recommended for Tauri / desktop apps
      refetchOnReconnect: true,
    },
    mutations: {
      retry: false,
    },
  },
});

/**
 * Hierarchical query key factory (qk-factory-pattern).
 * Ensures consistency, type safety, and targeted cache invalidation.
 */
export const queryKeys = {
  all: ["writr"] as const,

  // Ollama Engine & Models
  ollama: {
    all: () => [...queryKeys.all, "ollama"] as const,
    status: (baseUrl?: string) =>
      baseUrl
        ? ([...queryKeys.ollama.all(), "status", baseUrl] as const)
        : ([...queryKeys.ollama.all(), "status"] as const),
    models: () => [...queryKeys.ollama.all(), "models"] as const,
  },

  // User & Session
  auth: {
    all: () => [...queryKeys.all, "auth"] as const,
    user: () => [...queryKeys.auth.all(), "user"] as const,
    session: () => [...queryKeys.auth.all(), "session"] as const,
  },

  // Settings
  settings: {
    all: () => [...queryKeys.all, "settings"] as const,
    chat: () => [...queryKeys.settings.all(), "chat"] as const,
    ai: () => [...queryKeys.settings.all(), "ai"] as const,
    exportPath: () => [...queryKeys.settings.all(), "exportPath"] as const,
  },

  // Drafts & Story Folders
  drafts: {
    all: () => [...queryKeys.all, "drafts"] as const,
    tree: () => [...queryKeys.drafts.all(), "tree"] as const,
    root: () => [...queryKeys.drafts.all(), "root"] as const,
  },
} as const;
