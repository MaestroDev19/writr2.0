import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const GLOBAL_CSS_PATH = resolve(import.meta.dir, "../../global.css");

function extractBlockVars(css: string, selector: ":root" | ".dark"): Map<string, string> {
  const escaped = selector.replace(".", "\\.");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`));
  const vars = new Map<string, string>();
  if (!match?.[1]) return vars;

  for (const line of match[1].split("\n")) {
    const varMatch = line.match(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/);
    if (varMatch?.[1] && varMatch[2]) {
      vars.set(varMatch[1], varMatch[2].toLowerCase());
    }
  }
  return vars;
}

function toLinearChannel(channel255: number): number {
  const s = channel255 / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return 0.2126 * toLinearChannel(r) + 0.7152 * toLinearChannel(g) + 0.0722 * toLinearChannel(b);
}

function hslLightnessPercent(hex: string): number {
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
  return ((Math.max(r, g, b) + Math.min(r, g, b)) / 2) * 100;
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

const REQUIRED_TEXT_PAIRS: readonly (readonly [string, string])[] = [
  ["--foreground", "--background"],
  ["--foreground", "--canvas"],
  ["--card-foreground", "--card"],
  ["--popover-foreground", "--popover"],
  ["--ink-secondary", "--canvas"],
  ["--muted-foreground", "--canvas"],
  ["--muted-foreground", "--card"],
  ["--muted-foreground", "--muted"],
  ["--ink-faint", "--canvas"],
  ["--ink-faint", "--card"],
  ["--ink-faint", "--sidebar"],
  ["--ink-faint", "--muted"],
  ["--primary-foreground", "--primary"],
  ["--primary-foreground", "--primary-active"],
  ["--primary-text", "--card"],
  ["--primary-text", "--canvas"],
  ["--destructive", "--card"],
  ["--destructive", "--canvas"],
  ["--sidebar-foreground", "--sidebar"],
  ["--sidebar-primary-foreground", "--sidebar-primary"],
];

const DARK_UI_BOUNDARY_PAIRS: readonly (readonly [string, string])[] = [
  ["--primary", "--canvas"],
  ["--ring", "--canvas"],
  ["--ring", "--card"],
  ["--sidebar-ring", "--sidebar"],
];

const DARK_HAIRLINE_KEYS = ["--border", "--sidebar-border", "--input"] as const;

const GLOBAL_CSS = readFileSync(GLOBAL_CSS_PATH, "utf8");

describe("global.css WCAG 2.2 AA text contrast (>= 4.5:1)", () => {
  it("meets >= 4.5:1 for all light theme semantic text pairs", () => {
    const lightVars = extractBlockVars(GLOBAL_CSS, ":root");
    for (const [fgKey, bgKey] of REQUIRED_TEXT_PAIRS) {
      const fg = lightVars.get(fgKey);
      const bg = lightVars.get(bgKey);
      expect(fg, `missing light ${fgKey}`).toBeDefined();
      expect(bg, `missing light ${bgKey}`).toBeDefined();
      if (fg && bg) {
        expect(contrastRatio(fg, bg), `light ${fgKey} on ${bgKey}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("meets >= 4.5:1 for all dark theme semantic text pairs", () => {
    const darkVars = extractBlockVars(GLOBAL_CSS, ".dark");
    for (const [fgKey, bgKey] of REQUIRED_TEXT_PAIRS) {
      const fg = darkVars.get(fgKey);
      const bg = darkVars.get(bgKey);
      expect(fg, `missing dark ${fgKey}`).toBeDefined();
      expect(bg, `missing dark ${bgKey}`).toBeDefined();
      if (fg && bg) {
        expect(contrastRatio(fg, bg), `dark ${fgKey} on ${bgKey}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("global.css dark surface elevation and UI boundary floors", () => {
  it("keeps dark --canvas in #0d0d0d-#121212 with >= 3% lightness step to elevated panels", () => {
    const darkVars = extractBlockVars(GLOBAL_CSS, ".dark");
    const canvas = darkVars.get("--canvas") ?? "";
    const background = darkVars.get("--background") ?? "";
    const canvasL = hslLightnessPercent(canvas);

    expect(canvas).toBe("#111111");
    expect(background).toBe(canvas);
    expect(relativeLuminance(canvas)).toBeGreaterThanOrEqual(relativeLuminance("#0d0d0d"));
    expect(relativeLuminance(canvas)).toBeLessThanOrEqual(relativeLuminance("#121212"));

    for (const key of ["--canvas-soft", "--sidebar", "--card", "--popover", "--muted", "--secondary"]) {
      const surface = darkVars.get(key) ?? "";
      expect(hslLightnessPercent(surface) - canvasL, `${key} lightness step`).toBeGreaterThanOrEqual(3);
    }
  });

  it("meets >= 3:1 WCAG 1.4.11 non-text contrast for dark primary fill and focus rings", () => {
    const darkVars = extractBlockVars(GLOBAL_CSS, ".dark");
    for (const [uiKey, surfaceKey] of DARK_UI_BOUNDARY_PAIRS) {
      const ui = darkVars.get(uiKey);
      const surface = darkVars.get(surfaceKey);
      expect(ui, `missing dark ${uiKey}`).toBeDefined();
      expect(surface, `missing dark ${surfaceKey}`).toBeDefined();
      if (ui && surface) {
        expect(contrastRatio(ui, surface), `dark ${uiKey} on ${surfaceKey}`).toBeGreaterThanOrEqual(
          3,
        );
      }
    }
  });

  it("keeps dark hairlines subtle and distinct from dark canvas", () => {
    const darkVars = extractBlockVars(GLOBAL_CSS, ".dark");
    const canvas = darkVars.get("--canvas") ?? "";
    const canvasL = hslLightnessPercent(canvas);

    for (const key of DARK_HAIRLINE_KEYS) {
      const hairline = darkVars.get(key);
      expect(hairline, `missing dark ${key}`).toBeDefined();
      if (hairline) {
        const step = hslLightnessPercent(hairline) - canvasL;
        expect(step, `${key} lightness step`).toBeGreaterThanOrEqual(8);
        expect(step, `${key} lightness step`).toBeLessThanOrEqual(22);
      }
    }
  });
});
