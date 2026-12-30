import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useCallback, useMemo } from "react";
import * as v from "valibot";

import { SettingsRow, SettingsSection } from "@/components/settings/settings-primitives";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  setThemePreference,
  ThemePreferenceSchema,
  useThemePreference,
} from "@/lib/theme-store";

export function AppearanceSection() {
  const { preference, resolved } = useThemePreference();

  const handleThemeChange = useCallback((groupValue: string[]) => {
    const parsed = v.safeParse(ThemePreferenceSchema, groupValue[0]);
    if (parsed.success) {
      setThemePreference(parsed.output);
    }
  }, []);

  const selectedValues = useMemo(() => [preference], [preference]);
  const resolvedLabel = resolved === "dark" ? "Dark" : "Light";
  const description =
    preference === "system"
      ? `Follows your operating system appearance (currently ${resolvedLabel}).`
      : "Choose light, dark, or match your operating system automatically.";

  return (
    <SettingsSection title="Appearance">
      <SettingsRow label="Theme" description={description}>
        <ToggleGroup
          aria-label="Color theme"
          variant="segmented"
          size="default"
          spacing={0.5}
          value={selectedValues}
          onValueChange={handleThemeChange}
        >
          <ToggleGroupItem
            value="system"
            className="relative min-h-9 px-3 after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-['']"
          >
            <MonitorIcon aria-hidden="true" />
            <span>System</span>
          </ToggleGroupItem>
          <ToggleGroupItem
            value="light"
            className="relative min-h-9 px-3 after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-['']"
          >
            <SunIcon aria-hidden="true" />
            <span>Light</span>
          </ToggleGroupItem>
          <ToggleGroupItem
            value="dark"
            className="relative min-h-9 px-3 after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-['']"
          >
            <MoonIcon aria-hidden="true" />
            <span>Dark</span>
          </ToggleGroupItem>
        </ToggleGroup>
      </SettingsRow>
    </SettingsSection>
  );
}
