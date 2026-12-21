import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  type DesktopPlatform,
  formatShortcut,
  formatShortcutParts,
  getDesktopPlatform,
} from "@/lib/platform";
import { cn } from "@/lib/utils";

export interface ShortcutKbdProps {
  keys: readonly string[];
  platform?: DesktopPlatform;
  className?: string;
}

export function ShortcutKbd({ keys, platform, className }: ShortcutKbdProps) {
  const resolvedPlatform = platform ?? getDesktopPlatform();

  if (resolvedPlatform === "macos") {
    return <Kbd className={className}>{formatShortcut(keys, "macos")}</Kbd>;
  }

  const parts = formatShortcutParts(keys, resolvedPlatform);
  if (parts.length <= 1) {
    return <Kbd className={className}>{parts[0] ?? ""}</Kbd>;
  }

  return (
    <KbdGroup className={cn("gap-0.5", className)}>
      {parts.map((part) => (
        <Kbd key={part}>{part}</Kbd>
      ))}
    </KbdGroup>
  );
}
