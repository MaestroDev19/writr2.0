import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, type ReactNode, useCallback, useContext, useMemo } from "react";
import { toast } from "sonner";

import { checkOllamaStatus, type OllamaStatus } from "@/lib/ollama";
import { queryKeys } from "@/lib/query-client";
import {
  DEFAULT_AI_SETTINGS,
  getAiSettings,
  getExportPath,
  saveAiSettings,
  saveExportPath,
} from "@/lib/settings";
import type { AiEngineConfig } from "@/types/agent";

const SETTINGS_STALE_MS = 1000 * 60 * 5;
const OLLAMA_STATUS_STALE_MS = 15_000;

export interface SettingsContextValue {
  aiSettings: AiEngineConfig;
  isAiLoaded: boolean;
  aiDataUpdatedAt: number;
  exportPath: string;
  isExportPathLoading: boolean;
  ollamaStatus: OllamaStatus | undefined;
  isOllamaUp: boolean;
  isCheckingOllama: boolean;
  refetchOllama: () => void;
  isSavingAi: boolean;
  isSavingExportPath: boolean;
  saveAi: (next: AiEngineConfig) => void;
  saveAiAsync: (next: AiEngineConfig) => Promise<AiEngineConfig>;
  saveExport: (nextPath: string) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function useAiSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveAiSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData<AiEngineConfig>(queryKeys.settings.ai(), saved);
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.chat() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.ollama.status() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.ollama.models() });
    },
  });
}

function useExportPathMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveExportPath,
    onSuccess: (saved) => {
      queryClient.setQueryData<string>(queryKeys.settings.exportPath(), saved);
      toast.success(saved ? "Export folder saved." : "Export folder cleared.");
    },
    onError: () => {
      toast.error("Could not save export folder.");
    },
  });
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const aiQuery = useQuery({
    queryKey: queryKeys.settings.ai(),
    queryFn: getAiSettings,
    staleTime: SETTINGS_STALE_MS,
  });

  const exportPathQuery = useQuery({
    queryKey: queryKeys.settings.exportPath(),
    queryFn: getExportPath,
    staleTime: SETTINGS_STALE_MS,
  });

  const aiSettings = aiQuery.data ?? DEFAULT_AI_SETTINGS;

  // Read cached Ollama status without global background polling;
  // Step 2 (Setup), Settings Advanced, or explicit user refresh triggers checks.
  const ollamaQuery = useQuery({
    queryKey: queryKeys.ollama.status(aiSettings.ollama.baseUrl),
    queryFn: ({ signal }) => checkOllamaStatus(aiSettings.ollama.baseUrl, signal),
    enabled: false,
    staleTime: OLLAMA_STATUS_STALE_MS,
    retry: false,
  });

  const refetchOllama = useCallback(() => {
    void ollamaQuery.refetch();
  }, [ollamaQuery]);

  const aiMutation = useAiSettingsMutation();
  const exportPathMutation = useExportPathMutation();

  const saveAi = useCallback(
    (next: AiEngineConfig) => {
      aiMutation.mutate(next, {
        onSuccess: () => toast.success("Assistant settings saved."),
        onError: () => toast.error("Could not save settings."),
      });
    },
    [aiMutation],
  );

  const saveAiAsync = useCallback(
    (next: AiEngineConfig) => aiMutation.mutateAsync(next),
    [aiMutation],
  );

  const saveExport = useCallback(
    (nextPath: string) => exportPathMutation.mutate(nextPath),
    [exportPathMutation],
  );

  const value = useMemo<SettingsContextValue>(
    () => ({
      aiSettings,
      isAiLoaded: Boolean(aiQuery.data),
      aiDataUpdatedAt: aiQuery.dataUpdatedAt,
      exportPath: exportPathQuery.data ?? "",
      isExportPathLoading: exportPathQuery.isPending,
      ollamaStatus: ollamaQuery.data,
      isOllamaUp: Boolean(ollamaQuery.data?.online) && !ollamaQuery.isError,
      isCheckingOllama: ollamaQuery.isFetching,
      refetchOllama,
      isSavingAi: aiMutation.isPending,
      isSavingExportPath: exportPathMutation.isPending,
      saveAi,
      saveAiAsync,
      saveExport,
    }),
    [
      aiSettings,
      aiQuery.data,
      aiQuery.dataUpdatedAt,
      exportPathQuery.data,
      exportPathQuery.isPending,
      ollamaQuery.data,
      ollamaQuery.isError,
      ollamaQuery.isFetching,
      refetchOllama,
      aiMutation.isPending,
      exportPathMutation.isPending,
      saveAi,
      saveAiAsync,
      saveExport,
    ],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used inside SettingsProvider.");
  }
  return ctx;
}
