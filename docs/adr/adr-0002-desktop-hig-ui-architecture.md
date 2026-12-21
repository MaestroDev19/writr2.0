---
title: "ADR-0002: OS-Adaptive Desktop UI Architecture Grounded in Apple, Windows Fluent, and elementary Human Interface Guidelines"
status: "Proposed"
date: "2026-12-13"
authors: "Senior PM, Senior Architect, Senior Frontend"
tags: ["architecture", "design", "ui-ux", "hig", "tauri", "accessibility", "decision"]
supersedes: ""
superseded_by: ""
---

# ADR-0002: OS-Adaptive Desktop UI Architecture Grounded in Apple, Windows Fluent, and elementary Human Interface Guidelines

## Status

**Proposed** | Accepted | Rejected | Superseded | Deprecated

## Context

Writr (`writr/`) is a Tauri v2 desktop writing application built with React 19, Vite 8, TypeScript 7, Tailwind CSS v4, Base UI (`@base-ui/react`), `react-resizable-panels`, `cmdk`, and `motion`. A codebase audit against Apple Human Interface Guidelines (macOS), Microsoft Windows App Design (Fluent Design System / WinUI 3), elementary OS Human Interface Guidelines, and the patterns highlighted by React Desktop (`react-desktop`) identified seven structural UI/UX gaps:

1. **Duplicate Window Chrome and Dead Drag Regions**: `writr/src-tauri/tauri.conf.json` uses default OS window decorations (`decorations: true`, no `titleBarStyle`), while `writr/src/components/site-header.tsx` and `writr/src/layouts/authLayout.tsx` already declare `data-tauri-drag-region`. This wastes ~78–84px of vertical space on a double header bar, conflicting with elementary HIG HeaderBar concision, Apple HIG integrated toolbars, and Windows Fluent integrated title bars.
2. **Missing Native Menu Bar and Keyboard Parity**: `writr/src-tauri/src/lib.rs` registers no native OS menu bar (`File`, `Edit`, `View`, `Window`, `Help`), violating Apple HIG menu-bar parity. Meanwhile, `writr/src/components/library/library-toolbar.tsx` displays non-functional shortcut hints (`/` in `#library-search`, hardcoded `Ctrl+N` on New Story Doc) and `cmdk` (`writr/src/components/ui/command.tsx`) is installed but never mounted.
3. **Hidden Status on Default Launch Geometry**: `writr/src-tauri/tauri.conf.json` launches at `1200x780` (`minWidth: 680`), yet the AI readiness pill in `writr/src/components/site-header.tsx` uses `hidden xl:flex` (`>= 1280px`), rendering model and Ollama status invisible at the default window size.
4. **WCAG 2.2 AA Contrast, Focus, and Target Failures**:
   - `--ink-faint` (`#9b9a97` light on `#fbfaf8` ≈ 2.68:1; `#6f6e6b` dark on `#252525` ≈ 3.1:1) and dark `--primary` (`#2383e2` with `#ffffff` ≈ 3.88:1) fail WCAG AA 4.5:1 for normal text in `writr/src/global.css`.
   - `LibraryReadingSheet` in `writr/src/components/library/library-inspector.tsx` uses a raw `<motion.div role="dialog" aria-modal="true">` without focus trapping, initial focus placement, or focus restoration on close.
   - `TooltipProvider` (`writr/src/components/ui/tooltip.tsx`) is unmounted, forcing reliance on native `title` attributes that fail keyboard accessibility and cannot display platform-appropriate shortcut badges.
   - Multiple interactive controls fall below `AGENTS.md` sizing floors (e.g., `size-7` 28px controls in `library-toolbar.tsx` and `library-inspector.tsx`, ~18px password toggle in `login-form.tsx`).
5. **Architecture Rule Violations and Dead UI**: `writr/src/components/theme-toggle.tsx` uses a banned `React.useEffect` (`lint/no-use-effect.grit`), hardcodes `text-amber-400` and `text-slate-700`, and lacks OS `System` theme tracking. `writr/src/components/library/new-story-doc-dialog.tsx` is 525 lines (exceeding the 500-line limit). `writr/src/components/drafts-sidebar.tsx` exposes un-disabled stub buttons (`New book`, `New draft page`) with no click handlers, and `writr/src/pages/write.tsx` references a stale "Drafts sheet" label. `@fontsource-variable/space-grotesk` is bundled in `package.json` without being imported.
6. **Layout Thrash in Inspector Transitions**: `writr/src/components/library/library-inspector.tsx` animates CSS `width` (`will-change-[width]`) instead of using `ResizablePanel` or GPU-composited transforms.
7. **Inconsistent Copy and Missing Desktop Affordances**: Mixed casing (`New story doc`, `Drafts`, `Inspector`), no persisted sidebar/inspector layout state, no window-focus dimming semantics (Apple/Fluent inactive window cues), and flat scrolling in `writr/src/pages/settings.tsx`.

## Decision

Adopt an **OS-Adaptive Unified Desktop Shell Architecture** built strictly on existing Tauri v2 + Base UI + Tailwind v4 primitives—synthesizing the strongest principles from Apple HIG, Windows Fluent Design, and elementary OS HIG without installing `react-desktop` or maintaining separate per-OS component libraries.

```mermaid
flowchart TD
    subgraph Rust["Tauri v2 Native Layer (src-tauri)"]
        Menu["Native OS MenuBar\n(MenuBuilder + Accelerators)"]
        Win["OS-Aware Window Chrome\nmacOS: titleBarStyle Overlay\nWin/Linux: Unified HeaderBar + Shadow"]
        Events["Typed IPC / Menu Events\n(app.emit -> Valibot)"]
    end

    subgraph Shell["React Desktop Shell (writr/src)"]
        Platform["Platform Store\n(useSyncExternalStore:\nmacOS | windows | linux + focus + theme)"]
        Header["Unified Titlebar / HeaderBar\n(OS safe insets, Drag Region,\nSegmented View Switcher, Compact AI Status)"]
        Cmd["Global Command Palette & Shortcut Registry\n(cmdk + OS-aware Kbd: ⌘ vs Ctrl)"]
        Panes["Persisted Split Panes\n(react-resizable-panels:\nBinder | Canvas/Grid | Inspector)"]
        Status["Optional Compact Status Bar\n(Breadcrumb, Save State, Word Count, AI Pill)"]
    end

    subgraph Tokens["Design System Layer (global.css + Base UI)"]
        Colors["WCAG 2.2 AA Semantic Tokens\n(>= 4.5:1 Light/Dark/System)"]
        Type["System-Friendly Type Scale\n+ Capitalization & Copy Rules"]
        A11y["Accessible Primitives\n(Base UI Dialog Focus Trap,\nRoot TooltipProvider, >=44px/Expanded Hit Areas)"]
    end

    Menu --> Events --> Cmd
    Win --> Header
    Platform --> Header
    Platform --> Cmd
    Tokens --> Shell
```

### Core Architectural Pillars

1. **OS-Adaptive Unified HeaderBar (Single Chrome Strip)**:
   - **macOS**: Use Tauri v2 native `TitleBarStyle::Overlay` with hidden title text so native traffic lights remain functional, reserving a leading `78px` safe inset in `SiteHeader` and `AuthLayout`.
   - **Windows / Linux**: Configure a unified custom HeaderBar via `tauri-plugin-decorum` (`create_overlay_titlebar()` in `writr/src-tauri/src/window_chrome.rs`, `withGlobalTauri: true`, and `[data-tauri-decorum-tb]` host container) with trailing Fluent-styled `Minimize`, `Maximize/Restore`, and `Close` caption controls (`46px` width, semantic tokens, `:has()` automatic trailing inset) and Windows 11 Snap Layout hover support (`decorum:allow-show-snap-overlay`).
   - **Window Focus Awareness**: Subscribe to Tauri window focus/blur events via `useSyncExternalStore` (zero `useEffect`) and subtly mute chrome contrast when unfocused, matching macOS and Windows Mica inactive-window behavior.

2. **Native OS Menu Bar + Single Source of Truth Shortcut Registry**:
   - Build native menus in `writr/src-tauri/src/menu.rs` (`File`, `Edit`, `View`, `Window`, `Help`) with `CmdOrCtrl` accelerators and emit typed menu action IDs validated with Valibot on the frontend.
   - Define a centralized frontend shortcut/command registry (`writr/src/lib/commands.ts`) powering:
     - Native menu actions
     - Global Command Palette (`Cmd/Ctrl+K` or `Cmd/Ctrl+P` via existing `cmdk`)
     - View navigation (`Cmd/Ctrl+1..4`, `Cmd/Ctrl+,` for Settings)
     - Sidebar toggle (`Cmd/Ctrl+\` / `Cmd/Ctrl+B`)
     - Library search focus (`/`) and New Story Doc (`Cmd/Ctrl+N`)
     - Platform-aware `<ShortcutKbd>` rendering (`⌘` on macOS, `Ctrl` on Windows/Linux).

3. **WCAG 2.2 AA Semantic Token System + System Theme Sync (Zero `useEffect`)**:
   - Remediate all failing contrast tokens in `writr/src/global.css` (`--ink-faint`, dark `--primary`, muted labels) to guarantee `>= 4.5:1` for text and `>= 3:1` for UI boundaries in both light and dark themes.
   - Replace `ThemeToggle`'s `React.useEffect` and hardcoded colors with an external theme store (`writr/src/lib/theme-store.ts`) subscribed via `useSyncExternalStore`, supporting `system | light | dark`, plus a synchronous pre-paint inline boot snippet in `writr/index.html` to eliminate first-paint flash.
   - Mount Base UI `<TooltipProvider delay={350}>` at application root (`writr/src/main.tsx`) and replace raw `title` attributes on interactive chrome with accessible tooltips displaying `<Kbd>` shortcuts.

4. **Desktop Layout Ergonomics & Interaction Hygiene**:
   - Persist sidebar open state and pixel width in `settingsStore` (`tauri-plugin-store` / `localStorage` fallback).
   - Keep AI readiness status visible down to `680px` min-width by showing a compact status dot + tooltip at `680–1279px` and the full pill at `>= 1280px` (or in a 28px bottom status bar).
   - Replace `LibraryInspector`'s CSS `width` animation with a `ResizablePanel` (or GPU transform overlay below `lg`) and migrate `LibraryReadingSheet` onto Base UI `Dialog` for automatic focus trap, `Escape` dismissal, and focus restoration.
   - Split `writr/src/components/library/new-story-doc-dialog.tsx` (currently 525 lines) into modular subcomponents under `writr/src/components/library/` to stay strictly under the 500-line `AGENTS.md` ceiling.
   - Enforce elementary/Apple HIG copy standards: Title Case for buttons, tabs, menus, and dialog headings; Sentence case for descriptions, helper text, and empty states; zero dead un-disabled stub controls; every empty state includes a primary CTA.

5. **Settings Master-Detail Architecture**:
   - Refactor `writr/src/pages/settings.tsx` into a 2-pane desktop Preferences layout (left category list: `General & Appearance`, `Writing Assistant`, `Shortcuts`, `Storage & Export`, `Account`; right detail panel) matching macOS System Settings and Windows 11 Settings.

## Consequences

### Positive

- **POS-001**: Reclaims ~36–48px of vertical reading/writing canvas by eliminating the duplicate OS titlebar + `SiteHeader` stack across all desktop platforms.
- **POS-002**: Achieves full keyboard-only operability, native menu-bar parity, and real execution of advertised shortcuts (`Cmd/Ctrl+K`, `/`, `Cmd/Ctrl+N`, `Cmd/Ctrl+\`, `Cmd/Ctrl+,`) with OS-accurate keycaps.
- **POS-003**: Eliminates WCAG 2.2 AA contrast failures, dialog focus-trap defects, raw `title` tooltip traps, and existing `AGENTS.md` violations (`useEffect` in `theme-toggle.tsx`, 525-line file in `new-story-doc-dialog.tsx`, hardcoded palette classes).
- **POS-004**: Adds zero external UI component frameworks; reuses installed Base UI, `cmdk`, `react-resizable-panels`, `lucide-react`, and Tauri v2 core APIs, keeping initial JS bundle budgets lean.
- **POS-005**: Ensures AI engine readiness and local/cloud status remain observable at the `1200x780` default launch size and `680px` minimum width.

### Negative

- **NEG-001**: `tauri-plugin-decorum` (v1.1.1) avoids `unsafe` Win32 FFI in `writr/src-tauri` by enabling `withGlobalTauri: true` and triggering Windows 11 Snap Layouts via synthesized `Win+Z` + `Alt` (`enigo`) after a 620ms maximize-button hover; this adds a narrow `decorum:allow-show-snap-overlay` capability and relies on the host `[data-tauri-decorum-tb]` mount in `writr/index.html`.
- **NEG-002**: Introducing a native Rust menu bar requires maintaining synchronization between menu item IDs in `writr/src-tauri/src/menu.rs` and the Valibot event schema in `writr/src/lib/commands.ts`.
- **NEG-003**: Expanding interactive hit areas to `>= 44x44px` (or `>= 36x36px` visual chrome with `44px` extended hit target via pseudo-element) requires careful spacing in compact toolbars (`SiteHeader`, `LibraryToolbar`) to avoid crowding at `680px` minimum width.

## Alternatives Considered

### Install `react-desktop` for macOS / Windows Native Controls

- **ALT-001**: **Description**: Install `react-desktop` (`react-desktop/macOs` and `react-desktop/windows`) to render OS-specific window frames, buttons, and navigation panes.
- **ALT-002**: **Rejection Reason**: `react-desktop` targets legacy OS X El Capitan and Windows 10 aesthetics, relies on unmaintained React class-component patterns incompatible with React 19 + Tailwind v4 + Base UI, lacks WCAG 2.2 keyboard/ARIA primitives, and forces duplicating every screen across two component APIs.

### Dual OS-Specific Component Trees (Full macOS vs. Full WinUI 3 Mimicry)

- **ALT-003**: **Description**: Maintain separate component styling/layouts mimicking SwiftUI/AppKit on macOS and WinUI 3 + Mica/Acrylic on Windows.
- **ALT-004**: **Rejection Reason**: Doubles frontend maintenance cost and test surface for a lean team while breaking Writr's calm, editorial visual identity. Keeping a single editorial design system while adapting OS-level chrome (window controls, menu bar, shortcuts, system theme) achieves ~90% of native feel at ~15% of the complexity (Karpathy Simplicity First).

### Keep Default OS Titlebar (`decorations: true`) on All Platforms

- **ALT-005**: **Description**: Retain default OS titlebars everywhere and strip `data-tauri-drag-region` from `SiteHeader` and `AuthLayout`.
- **ALT-006**: **Rejection Reason**: Lowest implementation risk (preserves Windows 11 Snap Layouts natively), so it remains a safe fallback toggle, but wastes vertical space on smaller laptop screens and feels web-wrapped compared to modern desktop writing tools (Obsidian, iA Writer, Bear, Linear) and elementary/Apple/Fluent integrated HeaderBar patterns.

### Enable Tauri Transparent Window + OS Mica/Vibrancy Backdrop Immediately

- **ALT-007**: **Description**: Set `transparent: true` in `tauri.conf.json` and apply Windows Mica / macOS Sidebar Vibrancy via `EffectsBuilder` in Rust.
- **ALT-008**: **Rejection Reason**: Deferred as an opt-in Phase 5 polish task because transparent WebViews can cause resize flicker on Windows WebView2 and require making top-level backgrounds translucent, which complicates WCAG 4.5:1 contrast guarantees across arbitrary user wallpapers.

## Implementation Notes

- **IMP-001**: Every Tauri menu/window event crossing Rust -> TypeScript must be parsed with Valibot schemas at the boundary (`AGENTS.md` Prime Rule).
- **IMP-002**: All OS/window/theme/shortcut subscriptions in React must use `useSyncExternalStore` or event handlers—never `useEffect` (`lint/no-use-effect.grit`).
- **IMP-003**: Verify every phase with `npm run lint`, `npm run build`, `cargo clippy -- -D warnings`, automated unit tests, and keyboard-only walkthroughs across `680x520`, `1200x780`, and `1440x900` viewports.
- **IMP-004**: Surface verifiable frontend budgets (Senior Frontend / Karpathy #4): local cold mount LCP <= 500ms, INP <= 50ms, CLS <= 0.02, initial shell JS <= 180 KB gzip, WCAG 2.2 AA contrast >= 4.5:1, zero Biome/Clippy warnings.
- **IMP-005**: Coordinate Phases 1–4 cleanly with `plan/architecture-workspace-v1.md` (SQLite + Tiptap) so shell chrome, shortcuts, and tokens enhance rather than block Workspace v1.0 delivery.

## References

- **REF-001**: `docs/adr/adr-0001-workspace-agent-context-architecture.md` — Canonical SQLite Workspace, Staging Diff A11y, and Context Engine ADR.
- **REF-002**: `plan/design-desktop-hig-ui-1.md` — Sequenced WSJF Implementation Plan for this ADR.
- **REF-003**: Apple Human Interface Guidelines (macOS Windows, Toolbars, Sidebars, Typography, Accessibility) — https://developer.apple.com/design/
- **REF-004**: Microsoft Windows App Design (Fluent Design System / WinUI 3 Navigation, TitleBar, Materials, Accessibility) — https://learn.microsoft.com/en-us/windows/apps/design/
- **REF-005**: elementary OS Human Interface Guidelines (HeaderBars, Concision, Text Capitalization, Out-of-the-Box Experience) — https://docs.elementary.io/hig
- **REF-006**: React Desktop (Conceptual reference for OS-aware desktop chrome patterns) — https://reactdesktop.js.org/
- **REF-007**: `AGENTS.md` — Writr production rules, limits, Valibot boundary validation, zero-`useEffect`, and UI/UX standards.
