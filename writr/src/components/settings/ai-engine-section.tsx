import { useQuery } from "@tanstack/react-query";
import { CheckIcon, KeyRoundIcon, RefreshCwIcon, RotateCcwIcon } from "lucide-react";
import type * as React from "react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { SettingsRow, SettingsSection } from "@/components/settings/settings-primitives";
import { PROVIDERS } from "@/components/setup/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  CLOUD_MODELS,
  findCloudModelOption,
  getDefaultCloudModel,
  MODEL_TIER_LABELS,
  MODEL_TIER_ORDER,
} from "@/constants/models";
import { fetchInstalledChatModels, formatLocalModelLabel } from "@/lib/ollama";
import { queryKeys } from "@/lib/query-client";
import {
  areAiSettingsEqual,
  clearProviderApiKey,
  getProviderKeyStatus,
  saveProviderApiKey,
} from "@/lib/settings";
import type { AiEngineConfig, CloudProvider } from "@/types/agent";

export interface AiEngineSectionProps {
  settings: AiEngineConfig;
  isSaving: boolean;
  onSave: (next: AiEngineConfig) => void;
}

interface LocalRowProps {
  draft: AiEngineConfig;
  isSaving: boolean;
  onDraftChange: (next: AiEngineConfig) => void;
}

function getLocalModelStatusError(
  isError: boolean,
  isPending: boolean,
  count: number,
): string | null {
  if (isError) {
    return "Local AI engine is offline. Start Ollama and refresh to list installed models.";
  }
  if (!isPending && count === 0) {
    return "No local chat models found. Download a model in Ollama, then refresh.";
  }
  return null;
}

function LocalModelRow({ draft, isSaving, onDraftChange }: LocalRowProps) {
  const modelsQuery = useQuery({
    queryKey: queryKeys.ollama.models(),
    queryFn: ({ signal }) => fetchInstalledChatModels(draft.ollama.baseUrl, signal),
    staleTime: 30_000,
    retry: false,
  });

  const installedModels = modelsQuery.data ?? [];
  const hasCurrentModel =
    Boolean(draft.local.model) && installedModels.some((item) => item.name === draft.local.model);
  const selectedLabel = draft.local.model
    ? (installedModels.find((item) => item.name === draft.local.model)?.label ??
      formatLocalModelLabel(draft.local.model))
    : "Select a model";

  const handleModelChange = useCallback(
    (value: string | null) => {
      if (!value) return;
      onDraftChange({ ...draft, local: { ...draft.local, model: value } });
    },
    [draft, onDraftChange],
  );

  const handleRefresh = useCallback(() => {
    void modelsQuery.refetch();
  }, [modelsQuery]);

  const statusError = getLocalModelStatusError(
    modelsQuery.isError,
    modelsQuery.isPending,
    installedModels.length,
  );

  return (
    <SettingsRow
      label="Writing model"
      description="Chat models currently installed on this computer."
      htmlFor="settings-local-model"
      error={statusError}
    >
      <div className="flex items-center gap-2">
        <Select
          value={draft.local.model}
          onValueChange={handleModelChange}
          disabled={isSaving || modelsQuery.isPending}
        >
          <SelectTrigger id="settings-local-model" className="w-56 bg-background">
            <SelectValue>{modelsQuery.isPending ? "Loading models..." : selectedLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Installed on this device</SelectLabel>
              {installedModels.map((option) => (
                <SelectItem key={option.name} value={option.name}>
                  {option.label}
                </SelectItem>
              ))}
              {!hasCurrentModel && draft.local.model && (
                <SelectItem value={draft.local.model}>
                  {`${formatLocalModelLabel(draft.local.model)} (not installed)`}
                </SelectItem>
              )}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Refresh installed models"
          title="Refresh installed models"
          disabled={modelsQuery.isFetching}
          onClick={handleRefresh}
        >
          <RefreshCwIcon
            aria-hidden="true"
            className={modelsQuery.isFetching ? "animate-spin" : undefined}
          />
        </Button>
      </div>
    </SettingsRow>
  );
}

interface CloudRowsProps {
  draft: AiEngineConfig;
  isSaving: boolean;
  onDraftChange: (next: AiEngineConfig) => void;
  onPersistKeyState: (next: AiEngineConfig) => void;
}

function CloudProviderRows({ draft, isSaving, onDraftChange, onPersistKeyState }: CloudRowsProps) {
  const [apiKeyDraft, setApiKeyDraft] = useState("");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [keyBusy, setKeyBusy] = useState(false);

  const activeProvider = PROVIDERS.find((item) => item.id === draft.cloud.provider);
  const providerModels = CLOUD_MODELS[draft.cloud.provider];
  const matchedModel = draft.cloud.model
    ? findCloudModelOption(draft.cloud.provider, draft.cloud.model)
    : undefined;
  const selectedCloudModel = matchedModel?.id ?? draft.cloud.model;
  const selectedModelLabel = matchedModel?.label ?? (draft.cloud.model || "Select a model");

  const tierGroups = MODEL_TIER_ORDER.map((tier) => ({
    tier,
    label: MODEL_TIER_LABELS[tier],
    models: providerModels.filter((m) => m.tier === tier),
  })).filter((group) => group.models.length > 0);

  const handleProviderChange = useCallback(
    (value: string | null) => {
      if (!value) return;
      const nextProvider = value as CloudProvider;
      const nextModel = getDefaultCloudModel(nextProvider);
      setApiKeyDraft("");
      setKeyError(null);
      onDraftChange({
        ...draft,
        cloud: {
          ...draft.cloud,
          provider: nextProvider,
          model: nextModel,
          hasApiKey: false,
          keyHint: undefined,
        },
      });
      void getProviderKeyStatus(nextProvider).then((status) => {
        onDraftChange({
          ...draft,
          cloud: {
            ...draft.cloud,
            provider: nextProvider,
            model: nextModel,
            ...status,
          },
        });
      });
    },
    [draft, onDraftChange],
  );

  const handleCloudModelChange = useCallback(
    (value: string | null) => {
      if (!value) return;
      onDraftChange({
        ...draft,
        cloud: { ...draft.cloud, model: value },
      });
    },
    [draft, onDraftChange],
  );

  const handleApiKeyDraftChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setApiKeyDraft(event.target.value);
      if (keyError) setKeyError(null);
    },
    [keyError],
  );

  const handleSaveKey = useCallback(async () => {
    setKeyBusy(true);
    setKeyError(null);
    try {
      const { keyHint } = await saveProviderApiKey(draft.cloud.provider, apiKeyDraft);
      setApiKeyDraft("");
      const updated: AiEngineConfig = {
        ...draft,
        cloud: { ...draft.cloud, hasApiKey: true, keyHint },
      };
      onDraftChange(updated);
      onPersistKeyState(updated);
      toast.success("Key saved securely on this device.");
    } catch (error) {
      setKeyError(error instanceof Error ? error.message : "Could not save key.");
    } finally {
      setKeyBusy(false);
    }
  }, [apiKeyDraft, draft, onDraftChange, onPersistKeyState]);

  const handleClearKey = useCallback(async () => {
    setKeyBusy(true);
    setKeyError(null);
    try {
      await clearProviderApiKey(draft.cloud.provider);
      const updated: AiEngineConfig = {
        ...draft,
        cloud: { ...draft.cloud, hasApiKey: false, keyHint: undefined },
      };
      onDraftChange(updated);
      onPersistKeyState(updated);
      toast.success("Key removed from this device.");
    } catch {
      setKeyError("Could not remove key.");
    } finally {
      setKeyBusy(false);
    }
  }, [draft, onDraftChange, onPersistKeyState]);

  const handleSaveKeyClick = useCallback(() => {
    void handleSaveKey();
  }, [handleSaveKey]);

  const handleClearKeyClick = useCallback(() => {
    void handleClearKey();
  }, [handleClearKey]);

  return (
    <>
      <SettingsRow
        label="AI provider"
        description="Choose which cloud service powers your assistant."
        htmlFor="settings-cloud-provider"
      >
        <Select
          value={draft.cloud.provider}
          onValueChange={handleProviderChange}
          disabled={isSaving}
        >
          <SelectTrigger id="settings-cloud-provider" className="w-56 bg-background">
            <SelectValue>{activeProvider?.name ?? draft.cloud.provider}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Providers</SelectLabel>
              {PROVIDERS.map((provider) => (
                <SelectItem key={provider.id} value={provider.id}>
                  {provider.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </SettingsRow>

      <SettingsRow
        label="Writing model"
        description="Choose from light token-saving models up to top quality."
        htmlFor="settings-cloud-model"
      >
        <Select
          value={selectedCloudModel}
          onValueChange={handleCloudModelChange}
          disabled={isSaving}
        >
          <SelectTrigger id="settings-cloud-model" className="w-56 bg-background">
            <SelectValue>{selectedModelLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {tierGroups.map((group, idx) => (
              <SelectGroup key={group.tier}>
                {idx > 0 && <SelectSeparator />}
                <SelectLabel>{group.label}</SelectLabel>
                {group.models.map((model) => (
                  <SelectItem key={model.id} value={model.id}>
                    {model.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </SettingsRow>

      <SettingsRow
        label="API key"
        description="Kept private on this device. Never uploaded or shared."
        htmlFor="settings-cloud-key"
        error={keyError}
      >
        <div className="flex flex-wrap items-center gap-2">
          {draft.cloud.hasApiKey && (
            <Badge variant="secondary" className="gap-1 font-mono text-[11px]">
              <KeyRoundIcon data-icon="inline-start" aria-hidden="true" />
              <span>{draft.cloud.keyHint ? `••••${draft.cloud.keyHint}` : "Saved"}</span>
            </Badge>
          )}
          <Input
            id="settings-cloud-key"
            type="password"
            value={apiKeyDraft}
            onChange={handleApiKeyDraftChange}
            placeholder={activeProvider?.keyPlaceholder ?? "Paste your key"}
            className="w-44 bg-background font-mono text-xs"
            aria-invalid={Boolean(keyError)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={apiKeyDraft.trim().length === 0 || keyBusy}
            onClick={handleSaveKeyClick}
          >
            Save key
          </Button>
          {draft.cloud.hasApiKey && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={keyBusy}
              onClick={handleClearKeyClick}
              className="text-muted-foreground hover:text-destructive"
            >
              Remove
            </Button>
          )}
        </div>
      </SettingsRow>
    </>
  );
}

function getFriendlySummary(draft: AiEngineConfig): string {
  if (draft.activeMode === "local") {
    const label = draft.local.model
      ? formatLocalModelLabel(draft.local.model)
      : "No model selected";
    return `Local AI · ${label}`;
  }
  const provider = PROVIDERS.find((item) => item.id === draft.cloud.provider);
  const model = draft.cloud.model
    ? findCloudModelOption(draft.cloud.provider, draft.cloud.model)
    : undefined;
  const modelLabel = model?.label ?? (draft.cloud.model || "No model selected");
  return `Cloud AI · ${provider?.name ?? draft.cloud.provider} · ${modelLabel}`;
}

export function AiEngineSection({ settings, isSaving, onSave }: AiEngineSectionProps) {
  const [draft, setDraft] = useState<AiEngineConfig>(settings);

  const isDirty = !areAiSettingsEqual(draft, settings);
  const isCloudMode = draft.activeMode === "cloud";
  const missingActiveModel = isCloudMode
    ? draft.cloud.model.trim().length === 0
    : draft.local.model.trim().length === 0;
  const summary = getFriendlySummary(draft);

  const handleModeSwitch = useCallback((checked: boolean) => {
    const next = checked ? "cloud" : "local";
    setDraft((prev) => (prev.activeMode === next ? prev : { ...prev, activeMode: next }));
  }, []);

  const handleReset = useCallback(() => {
    setDraft(settings);
  }, [settings]);

  const handleSaveClick = useCallback(() => {
    onSave(draft);
  }, [draft, onSave]);

  return (
    <SettingsSection title="Writing assistant">
      <SettingsRow
        label="Use Cloud AI"
        description="Switch between private local writing and a cloud AI account. Local search embeddings stay on this device either way."
        htmlFor="settings-cloud-mode-switch"
      >
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-medium text-muted-foreground">
            {isCloudMode ? "Cloud AI" : "Local AI"}
          </span>
          <Switch
            id="settings-cloud-mode-switch"
            checked={isCloudMode}
            onCheckedChange={handleModeSwitch}
            disabled={isSaving}
          />
        </div>
      </SettingsRow>

      {draft.activeMode === "local" ? (
        <LocalModelRow draft={draft} isSaving={isSaving} onDraftChange={setDraft} />
      ) : (
        <CloudProviderRows
          draft={draft}
          isSaving={isSaving}
          onDraftChange={setDraft}
          onPersistKeyState={onSave}
        />
      )}

      <div className="flex flex-col gap-3 bg-canvas-soft/60 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{summary}</span>
          <span>{isDirty ? "· Unsaved changes" : "· Saved"}</span>
        </div>
        <div className="flex items-center gap-2">
          {isDirty && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSaving}
              onClick={handleReset}
            >
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              Reset
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            disabled={!isDirty || isSaving || missingActiveModel}
            onClick={handleSaveClick}
          >
            <CheckIcon data-icon="inline-start" aria-hidden="true" />
            {isSaving ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </div>
    </SettingsSection>
  );
}
