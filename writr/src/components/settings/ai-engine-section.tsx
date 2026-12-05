import { CheckIcon, KeyRoundIcon, LaptopIcon, RotateCcwIcon, SparklesIcon } from "lucide-react";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  CLOUD_MODELS,
  findCloudModelOption,
  getDefaultCloudModel,
  MODEL_TIER_LABELS,
  MODEL_TIER_ORDER,
} from "@/constants/models";
import { areAiSettingsEqual, clearProviderApiKey, saveProviderApiKey } from "@/lib/settings";
import type { AiSettings, CloudProvider } from "@/types/agent";

const LOCAL_MODEL_OPTIONS = [
  { value: "gemma4:e4b", label: "Gemma 4", tier: "Everyday writing" },
  { value: "qwen3.5:4b", label: "Qwen 3.5", tier: "Long books" },
  { value: "granite4.1:3b", label: "Granite 4.1", tier: "Light & fast" },
  { value: "gemma4:e2b", label: "Gemma 4 Mini", tier: "Light & fast" },
] as const;

export interface AiEngineSectionProps {
  settings: AiSettings;
  isSaving: boolean;
  onSave: (next: AiSettings) => void;
}

interface LocalRowProps {
  draft: AiSettings;
  isSaving: boolean;
  onDraftChange: (next: AiSettings) => void;
}

function LocalModelRow({ draft, isSaving, onDraftChange }: LocalRowProps) {
  const selectedLabel =
    LOCAL_MODEL_OPTIONS.find((item) => item.value === draft.local.model)?.label ??
    draft.local.model;

  const handleModelChange = useCallback(
    (value: string | null) => {
      if (!value) return;
      onDraftChange({ ...draft, local: { ...draft.local, model: value } });
    },
    [draft, onDraftChange],
  );

  return (
    <SettingsRow
      label="Writing model"
      description="Pick the assistant that best fits your computer."
      htmlFor="settings-local-model"
    >
      <Select value={draft.local.model} onValueChange={handleModelChange} disabled={isSaving}>
        <SelectTrigger id="settings-local-model" className="w-56 bg-background">
          <SelectValue>{selectedLabel}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>On this device</SelectLabel>
            {LOCAL_MODEL_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </SettingsRow>
  );
}

interface CloudRowsProps {
  draft: AiSettings;
  isSaving: boolean;
  onDraftChange: (next: AiSettings) => void;
  onPersistKeyState: (next: AiSettings) => void;
}

function CloudProviderRows({ draft, isSaving, onDraftChange, onPersistKeyState }: CloudRowsProps) {
  const [apiKeyDraft, setApiKeyDraft] = useState("");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [keyBusy, setKeyBusy] = useState(false);

  const activeProvider = PROVIDERS.find((item) => item.id === draft.cloud.provider);
  const providerModels = CLOUD_MODELS[draft.cloud.provider];
  const matchedModel = findCloudModelOption(draft.cloud.provider, draft.cloud.model);
  const selectedCloudModel = matchedModel?.id ?? getDefaultCloudModel(draft.cloud.provider);
  const selectedModelLabel =
    findCloudModelOption(draft.cloud.provider, selectedCloudModel)?.label ?? selectedCloudModel;

  const tierGroups = MODEL_TIER_ORDER.map((tier) => ({
    tier,
    label: MODEL_TIER_LABELS[tier],
    models: providerModels.filter((m) => m.tier === tier),
  })).filter((group) => group.models.length > 0);

  const handleProviderChange = useCallback(
    (value: string | null) => {
      if (!value) return;
      const nextProvider = value as CloudProvider;
      onDraftChange({
        ...draft,
        cloud: {
          ...draft.cloud,
          provider: nextProvider,
          model: getDefaultCloudModel(nextProvider),
        },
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
      const updated: AiSettings = {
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
      const updated: AiSettings = {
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

function getFriendlySummary(draft: AiSettings): string {
  if (draft.activeMode === "local") {
    const match = LOCAL_MODEL_OPTIONS.find((item) => item.value === draft.local.model);
    return `Local AI · ${match?.label ?? draft.local.model}`;
  }
  const provider = PROVIDERS.find((item) => item.id === draft.cloud.provider);
  const model = findCloudModelOption(draft.cloud.provider, draft.cloud.model);
  return `Cloud AI · ${provider?.name ?? draft.cloud.provider} · ${model?.label ?? draft.cloud.model}`;
}

export function AiEngineSection({ settings, isSaving, onSave }: AiEngineSectionProps) {
  const [draft, setDraft] = useState<AiSettings>(settings);

  const isDirty = !areAiSettingsEqual(draft, settings);
  const summary = getFriendlySummary(draft);

  const handleModeValuesChange = useCallback((values: string[]) => {
    const next = values[0];
    if (next !== "local" && next !== "cloud") return;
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
        label="Where AI runs"
        description="Use your own computer for private offline writing, or connect a cloud AI account."
      >
        <ToggleGroup
          variant="outline"
          size="sm"
          spacing={0}
          aria-label="Where AI runs"
          value={[draft.activeMode]}
          onValueChange={handleModeValuesChange}
          disabled={isSaving}
        >
          <ToggleGroupItem
            value="local"
            className="px-3 data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground"
          >
            <LaptopIcon data-icon="inline-start" aria-hidden="true" />
            Local AI
          </ToggleGroupItem>
          <ToggleGroupItem
            value="cloud"
            className="px-3 data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground"
          >
            <SparklesIcon data-icon="inline-start" aria-hidden="true" />
            Cloud AI
          </ToggleGroupItem>
        </ToggleGroup>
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
          <Button type="button" size="sm" disabled={!isDirty || isSaving} onClick={handleSaveClick}>
            <CheckIcon data-icon="inline-start" aria-hidden="true" />
            {isSaving ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </div>
    </SettingsSection>
  );
}
