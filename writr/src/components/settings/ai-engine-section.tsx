import { ChevronDownIcon } from "lucide-react";

import { useCallback, useState } from "react";

import { AiEngineAdvanced } from "@/components/settings/ai-engine-advanced";
import { SettingsRow, SettingsSection } from "@/components/settings/settings-primitives";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { AiEngineConfig } from "@/types/agent";

export interface AiEngineSectionProps {
  settings: AiEngineConfig;
  dataVersion?: number;
  isSaving: boolean;
  onSave: (next: AiEngineConfig) => void;
}

function getAssistantStatusDescription(settings: AiEngineConfig): string {
  if (settings.enabled === false) {
    return "Turned off. Draft and organize your book without writing suggestions.";
  }
  return settings.activeMode === "cloud"
    ? "Offers drafting suggestions and story help using online writing help."
    : "Offers drafting suggestions and story help in private offline mode.";
}

export function AiEngineSection({
  settings,
  dataVersion = 0,
  isSaving,
  onSave,
}: AiEngineSectionProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const isEnabled = settings.enabled !== false;

  const handleEnabledChange = useCallback(
    (checked: boolean) => {
      if ((settings.enabled !== false) === checked) return;
      onSave({ ...settings, enabled: checked });
    },
    [onSave, settings],
  );

  return (
    <SettingsSection title="Writing assistant">
      <SettingsRow
        label="Writing assistant"
        description={getAssistantStatusDescription(settings)}
        htmlFor="settings-assistant-enabled"
      >
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-medium text-muted-foreground">
            {isEnabled ? "On" : "Off"}
          </span>
          <Switch
            id="settings-assistant-enabled"
            checked={isEnabled}
            onCheckedChange={handleEnabledChange}
            disabled={isSaving}
            className="relative after:absolute after:-inset-3 after:content-['']"
          />
        </div>
      </SettingsRow>

      <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
        <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between gap-3 px-5 py-3 text-left text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
          <span>Advanced</span>
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none",
              advancedOpen && "rotate-180",
            )}
          />
        </CollapsibleTrigger>

        <CollapsibleContent>
          <AiEngineAdvanced
            key={dataVersion}
            settings={settings}
            isSaving={isSaving}
            onSave={onSave}
          />
        </CollapsibleContent>
      </Collapsible>
    </SettingsSection>
  );
}
