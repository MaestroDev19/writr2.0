import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useCallback, useState } from "react";
import * as v from "valibot";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  setThemePreference,
  type ThemePreference,
  ThemePreferenceSchema,
  useThemePreference,
} from "@/lib/theme-store";
import { cn } from "@/lib/utils";

const THEME_LABELS: Record<ThemePreference, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { preference, resolved } = useThemePreference();
  const [open, setOpen] = useState(false);

  const handleValueChange = useCallback((nextValue: unknown) => {
    const parsed = v.safeParse(ThemePreferenceSchema, nextValue);
    if (parsed.success) {
      setThemePreference(parsed.output);
      setOpen(false);
    }
  }, []);

  const currentLabel = THEME_LABELS[preference];
  const triggerLabel = `Theme: ${currentLabel}`;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={triggerLabel}
                  className={cn(
                    "relative size-8 rounded-md text-muted-foreground transition-colors after:absolute after:-inset-1.5 after:content-[''] hover:bg-muted/60 hover:text-foreground",
                    className,
                  )}
                />
              }
            />
          }
        >
          {resolved === "dark" ? (
            <MoonIcon className="size-4" aria-hidden="true" />
          ) : (
            <SunIcon className="size-4" aria-hidden="true" />
          )}
        </TooltipTrigger>
        <TooltipContent side="bottom">{triggerLabel}</TooltipContent>
      </Tooltip>

      <DropdownMenuContent align="end" sideOffset={6} className="w-36">
        <DropdownMenuRadioGroup value={preference} onValueChange={handleValueChange}>
          <DropdownMenuRadioItem value="system" closeOnClick>
            <MonitorIcon aria-hidden="true" />
            <span>System</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="light" closeOnClick>
            <SunIcon aria-hidden="true" />
            <span>Light</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark" closeOnClick>
            <MoonIcon aria-hidden="true" />
            <span>Dark</span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
