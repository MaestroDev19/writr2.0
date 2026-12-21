import * as v from "valibot";

export const DesktopPlatformSchema = v.picklist(["macos", "windows", "linux"]);
export type DesktopPlatform = v.InferOutput<typeof DesktopPlatformSchema>;

const MACOS_KEY_MAP: Readonly<Record<string, string>> = {
  mod: "⌘",
  cmd: "⌘",
  ctrl: "⌃",
  alt: "⌥",
  option: "⌥",
  shift: "⇧",
  enter: "↵",
  esc: "Esc",
  escape: "Esc",
  slash: "/",
  backslash: "\\",
  comma: ",",
  arrowleft: "←",
  arrowright: "→",
};

const PC_KEY_MAP: Readonly<Record<string, string>> = {
  mod: "Ctrl",
  cmd: "Ctrl",
  ctrl: "Ctrl",
  alt: "Alt",
  option: "Alt",
  shift: "Shift",
  enter: "Enter",
  esc: "Esc",
  escape: "Esc",
  slash: "/",
  backslash: "\\",
  comma: ",",
  arrowleft: "←",
  arrowright: "→",
};

interface NavigatorWithUAData extends Navigator {
  readonly userAgentData?: {
    readonly platform?: string;
  };
}

function getRuntimePlatformHint(): string {
  if (typeof navigator === "undefined") return "";
  const uaPlatform = (navigator as NavigatorWithUAData).userAgentData?.platform ?? "";
  return `${uaPlatform} ${navigator.platform} ${navigator.userAgent}`;
}

export function parseDesktopPlatform(raw: unknown): DesktopPlatform {
  const parsed = v.safeParse(DesktopPlatformSchema, raw);
  return parsed.success ? parsed.output : "windows";
}

export function detectDesktopPlatform(hint?: string): DesktopPlatform {
  const source = (hint ?? getRuntimePlatformHint()).toLowerCase();

  if (source.includes("mac") || source.includes("darwin")) {
    return parseDesktopPlatform("macos");
  }
  if (source.includes("linux") || source.includes("x11")) {
    return parseDesktopPlatform("linux");
  }
  return parseDesktopPlatform("windows");
}

let cachedPlatform: DesktopPlatform | null = null;

export function getDesktopPlatform(): DesktopPlatform {
  if (!cachedPlatform) {
    cachedPlatform = detectDesktopPlatform();
  }
  return cachedPlatform;
}

function mapSingleKey(rawKey: string, platform: DesktopPlatform): string {
  const normalized = rawKey.trim().toLowerCase();
  const table = platform === "macos" ? MACOS_KEY_MAP : PC_KEY_MAP;
  const mapped = table[normalized];
  if (mapped) return mapped;
  return rawKey.length === 1 ? rawKey.toUpperCase() : rawKey;
}

export function formatShortcutParts(
  keys: readonly string[],
  platform: DesktopPlatform = getDesktopPlatform(),
): string[] {
  return keys.map((key) => mapSingleKey(key, platform));
}

export function formatShortcut(
  keys: readonly string[],
  platform: DesktopPlatform = getDesktopPlatform(),
): string {
  const parts = formatShortcutParts(keys, platform);
  return platform === "macos" ? parts.join("") : parts.join("+");
}

export function formatBracketShortcut(
  keys: readonly string[],
  platform: DesktopPlatform = getDesktopPlatform(),
): string {
  const parts = formatShortcutParts(keys, platform);
  const joined = platform === "macos" ? parts.join("") : parts.join(" ");
  return joined.toUpperCase();
}
