---
goal: Implement OS-Adaptive Desktop HIG UI/UX Improvements Across Writr Shell, Tokens, Shortcuts, Accessibility, and Native Tauri Chrome
version: 1.0
date_created: 2026-12-13
last_updated: 2026-12-16
owner: Writr Engineering (Senior PM, Senior Architect, Senior Frontend)
status: 'In progress'
tags: ['design', 'ui-ux', 'hig', 'tauri', 'accessibility', 'desktop', 'architecture']
---

# Introduction

![Status: In progress](https://img.shields.io/badge/status-In%20progress-yellow)

This plan executes `docs/adr/adr-0002-desktop-hig-ui-architecture.md` to elevate Writr (`writr/`) to native desktop UI/UX quality synthesized from Apple HIG (macOS), Windows Fluent Design (WinUI 3), elementary OS HIG, and OS-aware desktop shell patterns. Tasks are prioritized via WSJF (Weighted Shortest Job First) so immediate compliance fixes, broken shortcut promises, contrast failures, and visibility bugs ship before deeper Tauri window-chrome and Preferences refactors—without blocking `plan/architecture-workspace-v1.md`.

## 1. Requirements & Constraints

- **REQ-001**: Achieve WCAG 2.2 AA contrast (`>= 4.5:1` normal text, `>= 3:1` UI boundaries) across all semantic CSS tokens in `writr/src/global.css` for both light and dark modes, specifically remediating `--ink-faint` and dark `--primary`.
- **REQ-002**: Support three-state theme preference (`system | light | dark`) synced to OS `prefers-color-scheme` with zero first-paint flash, zero `useEffect`, and zero hardcoded Tailwind color classes in `writr/src/components/theme-toggle.tsx`.
- **REQ-003**: Mount a single OS-aware Command & Shortcut Registry (`writr/src/lib/commands.ts`) and global `cmdk` Command Palette (`Cmd/Ctrl+K`) wiring every advertised shortcut: `/` (Library search focus), `Cmd/Ctrl+N` (New Story Doc), `Cmd/Ctrl+\` and `Cmd/Ctrl+B` (Toggle Drafts Sidebar), `Cmd/Ctrl+1..4` (Workspace views), and `Cmd/Ctrl+,` (Settings).
- **REQ-004**: Display AI readiness and active model status at all supported window widths (`>= 680px`, including the `1200x780` default launch size) via a responsive compact indicator or bottom desktop status bar.
- **REQ-005**: Unify window titlebar and toolbar into a single OS-adaptive HeaderBar: `TitleBarStyle::Overlay` with `78px` leading safe inset on macOS; unified drag region with trailing Fluent caption controls (`Minimize`, `Maximize/Restore`, `Close`) and native shadow on Windows/Linux (with user-reversible fallback setting).
- **REQ-006**: Add native OS application menus (`File`, `Edit`, `View`, `Window`, `Help`) in `writr/src-tauri/src/menu.rs` with full parity for toolbar commands and Valibot-validated Rust-to-frontend menu events.
- **REQ-007**: Replace non-trapped modal overlays (`LibraryReadingSheet`) with Base UI `Dialog`, mount root `<TooltipProvider>` with OS-aware `<ShortcutKbd>` badges, persist sidebar width/collapse state, and eliminate CSS `width` layout-thrash animations in `LibraryInspector`.
- **REQ-008**: Refactor `writr/src/pages/settings.tsx` into a Master-Detail desktop Preferences view (`General & Appearance`, `Writing Assistant`, `Shortcuts`, `Storage & Export`, `Account`) and align empty states and copy casing (Title Case for controls/headings, Sentence case for body/empty states).
- **REQ-009**: Default Settings view to a single `"Writing Assistant"` On/Off toggle with no visible provider, model, or API-key fields; gate `"AI provider"`, `"Writing model"`, and `"API key"` rows behind an `"Advanced"` disclosure (collapsed by default) in `writr/src/pages/settings.tsx` (`AiEngineSection`).
- **REQ-010**: Replace technical labels in default (non-Advanced) UI: `"Cloud AI"` -> `"Online writing help"`, `"Local Ollama"` -> `"Offline mode"`, with zero raw model name strings shown outside `"Advanced"`.
- **REQ-011**: Pair every primary empty state (`Write`, `Research`, `Plan`, `Library`) with a heading, subtext, and one primary-action CTA button rather than text alone.
- **A11Y-001**: Maintain visible `:focus-visible` rings, full keyboard traversal across all interactive controls, `>= 44x44px` interactive hit targets (via explicit sizing or invisible hit-area expansion in dense desktop toolbars with `>= 8px` spacing), and `prefers-reduced-motion` compliance.
- **A11Y-002**: Do not use terms requiring technical knowledge (`API`, `provider`, `model`, `embeddings`, `SQLite`, `IPC`, `Ollama`) in any empty state, settings row, or dialog outside an explicitly labeled `"Advanced"` section.
- **PERF-001**: Meet verifiable desktop webview budgets: local cold-mount LCP `<= 500ms`, INP `<= 50ms`, CLS `<= 0.02`, initial shell JS bundle `<= 180 KB` gzip, and zero layout-property (`width`/`height`) frame animations.
- **SEC-001**: Validate all Tauri IPC payloads, menu event strings, and persisted layout/theme store records with Valibot at every boundary; grant minimum Tauri window capabilities in `writr/src-tauri/capabilities/desktop.json`.
- **CON-001**: Strictly follow `AGENTS.md`: zero `useEffect` (`lint/no-use-effect.grit`), `<= 500` lines/file, `<= 50` lines/function, `<= 300` lines/component, `<= 5` props/params, no `any`, no Rust `unwrap()`/`expect()`/`panic!`, clean `npm run lint` and `cargo clippy -- -D warnings`.
- **GUD-001**: Follow Karpathy Guidelines: reuse existing Base UI, `cmdk`, `react-resizable-panels`, `lucide-react`, and Tauri v2 primitives; do not install `react-desktop` or speculative frameworks.
- **PAT-001**: Use `useSyncExternalStore` for all external desktop/browser state (theme media query, platform detection, Tauri window focus/maximize state, keyboard listener registry).

## 2. Implementation Steps

### Implementation Phase 1 — Contrast, Theme Store, Compliance & Dead-UI Cleanup (WSJF Rank 1)

- GOAL-001: Remediate WCAG 2.2 AA token contrast failures, eliminate banned `useEffect` and >500-line file violations, remove unused font weight from bundle, fix default-width AI status visibility, and eliminate stale/dead UI copy.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-001 | Update `writr/src/global.css` semantic tokens so `--ink-faint` achieves `>= 4.5:1` on `--canvas`/`--card` (light `#6c6a64`, dark `#969590`), `--muted-foreground` preserves monotonic hierarchy (light `#5c5953`, dark `#a6a5a1`), and dark `--primary` achieves `>= 4.5:1` with `--primary-foreground` (`#1c73cc`); declare `--font-mono` in `@theme inline`; remove unused `@fontsource-variable/space-grotesk` from `writr/package.json`. | ✅ | 2026-12-14 |
| TASK-002 | Create external theme store `writr/src/lib/theme-store.ts` with Valibot-validated `ThemePreferenceSchema` (`"system" \| "light" \| "dark"`), `matchMedia` + Tauri `onThemeChanged`/`setTheme` subscription via `useSyncExternalStore`, and persistence in `settingsStore`/`localStorage`. Update synchronous pre-paint theme boot script in `writr/index.html`. | ✅ | 2026-12-14 |
| TASK-003 | Refactor `writr/src/components/theme-toggle.tsx` to remove `React.useEffect` and raw `text-amber-400`/`text-slate-700` classes, wire to `useThemePreference()`, and support `System / Light / Dark` radio menu selection with semantic tokens. | ✅ | 2026-12-14 |
| TASK-004 | Fix AI status visibility in `writr/src/components/site-header.tsx`: render a clickable compact status dot + mode icon button (navigating to `/workspace/settings`) at `680–1279px` and expand with active `modelLabel` at `>= 1280px` so status is visible at the `1200x780` default launch width. | ✅ | 2026-12-14 |
| TASK-005 | Fix dead/stale controls: in `writr/src/components/drafts-sidebar.tsx` mark unimplemented SQLite buttons `disabled` and use plain user-facing empty-state copy; in `writr/src/pages/write.tsx` replace stale `"Drafts sheet"` copy with `"Drafts sidebar"` using shadcn `Empty` + `"Open Library"` CTA; standardize Title Case on controls/headings across `site-header.tsx`, `library-toolbar.tsx`, `library.tsx`, and `drafts-sidebar.tsx`. | ✅ | 2026-12-14 |
| TASK-006 | Split `writr/src/components/library/new-story-doc-dialog.tsx` (525 lines) into `new-story-doc-dialog.tsx` (350 lines) plus focused subcomponents (`story-doc-card-fields.tsx`, `story-doc-ai-form.tsx`, `story-doc-extract-form.tsx`) under `writr/src/components/library/`. | ✅ | 2026-12-14 |

### Implementation Phase 2 — Keyboard-First Registry, Global Command Palette & Root Tooltips (WSJF Rank 2)

- GOAL-002: Deliver OS-aware keyboard shortcuts, a mounted `cmdk` Command Palette, root Base UI tooltips with shortcut keycaps, and true accessibility for dialogs and hit targets.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-007 | Create `writr/src/lib/platform.ts` using Valibot-validated platform detection (`"macos" \| "windows" \| "linux"`) with `formatShortcut(keys, platform)` helper (`⌘`/`⌥`/`⇧` on macOS vs `Ctrl`/`Alt`/`Shift` on Windows/Linux) and `ShortcutKbd` component in `writr/src/components/ui/shortcut-kbd.tsx`. | ✅ | 2026-12-14 |
| TASK-008 | Mount `<TooltipProvider delay={350}>` in `writr/src/main.tsx` and replace native HTML `title` attributes on interactive buttons in `site-header.tsx`, `drafts-sidebar.tsx`, `library-toolbar.tsx`, `library-inspector.tsx`, and `theme-toggle.tsx` with Base UI `<Tooltip>` containing label + `<ShortcutKbd>`. | ✅ | 2026-12-14 |
| TASK-009 | Create centralized shortcut & command registry `writr/src/lib/commands.ts` (subscribed outside React via `useSyncExternalStore` + single window `keydown` listener ignoring editable inputs where appropriate) wiring: `Cmd/Ctrl+K` (Command Palette), `Cmd/Ctrl+\` and `Cmd/Ctrl+B` (Toggle Drafts Sidebar), `Cmd/Ctrl+1..4` (Write/Research/Plan/Library), `Cmd/Ctrl+,` (Settings), `/` (focus `#library-search` on Library), and `Cmd/Ctrl+N` (open New Story Doc drawer on Library). | ✅ | 2026-12-14 |
| TASK-010 | Build `writr/src/components/command-palette.tsx` using existing `writr/src/components/ui/command.tsx` (`cmdk`) and mount it in `writr/src/layouts/dashboardLayout.tsx`, exposing view navigation, sidebar toggle, theme switch (`System`/`Light`/`Dark`), New Story Doc, and Settings actions. | ✅ | 2026-12-14 |
| TASK-011 | Migrate `LibraryReadingSheet` in `writr/src/components/library/library-inspector.tsx` from raw `<motion.div role="dialog">` to Base UI `Dialog` (`writr/src/components/ui/dialog.tsx`) for automatic focus trapping, `Escape` dismissal regardless of inner focus, and focus restoration to the triggering card/row. | ✅ | 2026-12-14 |
| TASK-012 | Remediate undersized interactive hit targets (`AGENTS.md` `>= 44x44px` hit area with `>= 8px` gap or pseudo-element hit expansion `after:-inset-1.5`) in `writr/src/components/login-form.tsx` (password toggle), `writr/src/components/library/library-toolbar.tsx` (`size-7` layout toggles), `writr/src/components/library/library-inspector.tsx` (`size-7` header actions), and `writr/src/components/site-header.tsx`. | ✅ | 2026-12-14 |

### Implementation Phase 3 — Desktop Pane Ergonomics, Persisted Layout & Status Bar (WSJF Rank 3)

- GOAL-003: Eliminate inspector width layout thrash, persist split-pane state across sessions, add keyboard list/grid navigation, and provide a calm desktop status bar.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-013 | Persist workspace sidebar open/collapsed state, pixel width (`200..340px`), and `< 900px` docked/overlay mode via `writr/src/lib/layout-store.ts` (`useSyncExternalStore`, zero `useEffect`), hydrating `DashboardLayout` (`writr/src/layouts/dashboardLayout.tsx`). | ✅ | 2026-12-14 |
| TASK-014 | Refactor `writr/src/pages/library.tsx` and `writr/src/components/library/library-inspector.tsx` to replace `motion.aside` CSS `width` animation (`will-change-[width]`) with a collapsible `ResizablePanel` on `>= lg` (matching `DashboardLayout` smoothness) and GPU-composited `x` transform drawer below `lg`. | | |
| TASK-015 | Add arrow-key and `Enter`/`Escape` keyboard navigation across `LibraryCardItem` and `LibraryListRow` in `writr/src/pages/library.tsx` so users can browse and open the inspector without a pointer. | | |
| TASK-016 | Create `writr/src/components/workspace-status-bar.tsx` (28px compact footer strip inside `DashboardLayout`) displaying active route/document breadcrumb, sync/save state placeholder slot (ready for ADR-0001 SQLite), and compact AI engine status indicator with `aria-live="polite"`. | | |

### Implementation Phase 4 — Tauri v2 Unified OS Chrome & Native Menu Bar Parity (WSJF Rank 4)

- GOAL-004: Eliminate duplicate window chrome with an OS-adaptive HeaderBar, add window-focus dimming semantics, and ship native macOS/Windows/Linux application menus synced to the frontend command registry.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-017 | Add `writr/src-tauri/src/menu.rs` constructing native Tauri v2 menus (`MenuBuilder`, `SubmenuBuilder`, `MenuItemBuilder`) for `File` (`New Story Doc`, `Settings`, `Close`), `Edit` (predefined Cut/Copy/Paste/Undo/Redo/SelectAll), `View` (`Write`, `Research`, `Plan`, `Library`, `Toggle Sidebar`, `Command Palette`), `Window`, and `Help`; wire `on_menu_event` in `writr/src-tauri/src/lib.rs` to emit typed `writr://menu-action` events with zero `unwrap()`. | | |
| TASK-018 | Create `writr/src/lib/tauri-window-store.ts` subscribing via `useSyncExternalStore` to Tauri window focus/blur, maximize/unmaximize, and `writr://menu-action` (validated with Valibot `MenuActionSchema`), routing menu actions directly into `writr/src/lib/commands.ts`. | | |
| TASK-019 | Configure OS-adaptive overlay titlebar in `writr/src-tauri/src/window_chrome.rs`, `lib.rs`, `Cargo.toml`, `tauri.conf.json`, and `capabilities/desktop.json` via `tauri-plugin-decorum` (v1.1.1) with Windows 11 Snap Layout hover (`decorum:allow-show-snap-overlay`), macOS `TitleBarStyle::Overlay` + `set_traffic_lights_inset(12.0, 16.0)`, semantic `[data-tauri-decorum-tb]` styling in `global.css`, and automatic `:has()` trailing insets in `SiteHeader` and `AuthLayout`. | ✅ | 2026-12-13 |
| TASK-020 | Create `writr/src/components/window-controls.tsx` rendering trailing Fluent-style `Minimize`, `Maximize/Restore`, and `Close` buttons (`46x36px`, destructive hover on Close, keyboard accessible) on Windows/Linux and a `78px` leading traffic-light safe inset spacer on macOS; integrate into `SiteHeader` and `AuthLayout`, and dim header chrome subtly when `!windowFocused`. | | |

### Implementation Phase 5 — Desktop Master-Detail Settings & Optional Native Backdrop Polish (WSJF Rank 5)

- GOAL-005: Upgrade Settings into a scalable desktop Preferences pane and expose Appearance, Shortcuts cheat sheet, and opt-in Window Chrome preferences.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-021 | Refactor `writr/src/pages/settings.tsx` into a 2-pane Master-Detail Preferences layout (`<= 260` lines container + category panels under `writr/src/components/settings/`): `Appearance & Window` (Theme `System/Light/Dark`, reduced motion status, status bar visibility), `Writing Assistant` (existing `AiEngineSection`), `Keyboard Shortcuts` (auto-rendered read-only table from `writr/src/lib/commands.ts` using `<ShortcutKbd>`), `Storage & Export`, and `Account`. | | |
| TASK-022 | Audit production bundle size (`vite build`) and lazy-load non-initial routes (`SetupPage`, `SettingsPage`, `LibraryPage`, `ResearchPage`, `PlanPage`) via `React.lazy` + route-level fallback so initial shell JS stays `<= 180 KB` gzip. | | |
| TASK-023 | Extend `AiEngineConfig` (`enabled?: boolean`) and `AiSettingsSchema` (`v.optional(v.boolean(), true)`), refactor `AiEngineSection` (`writr/src/components/settings/ai-engine-section.tsx` + `ai-engine-advanced.tsx`) to show a single `"Writing Assistant"` On/Off switch by default with `"Connection mode"`, `"AI provider"`, `"Writing model"`, and `"API key"` gated inside a collapsed `"Advanced"` disclosure (`REQ-009`). | ✅ | 2026-12-16 |
| TASK-024 | Replace technical labels and raw model names outside `"Advanced"` across `SidebarAssistantMenu` (`"Offline mode"` / `"Online writing help"`), `LibraryPage` import toast, and `SignupForm` storage notice (`REQ-010`, `A11Y-002`). | ✅ | 2026-12-16 |
| TASK-025 | Upgrade `ResearchPage` (`writr/src/pages/research.tsx`) and `PlanPage` (`writr/src/pages/plan.tsx`) empty states with `<Empty>` layout and primary-action CTA buttons (`"New Research Note"`, `"Create Story Outline"`) invoking `executeCommand("new-story-doc")` (`REQ-011`, `A11Y-002`). | ✅ | 2026-12-16 |

## 3. Alternatives

- **ALT-001**: Installing `react-desktop` (`react-desktop/macOs`, `react-desktop/windows`) — rejected due to unmaintained legacy OS X El Capitan / Windows 10 styling, React 19 incompatibility, and lack of WCAG 2.2 primitives.
- **ALT-002**: Enabling Tauri `transparent: true` + Windows Mica / macOS Vibrancy immediately — deferred until contrast stability across arbitrary desktop wallpapers and WebView2 resize flicker are validated in a dedicated spike.
- **ALT-003**: Keeping default OS titlebars (`decorations: true`) on Windows/Linux and only removing dead `data-tauri-drag-region` attributes — kept as an easy rollback option if Windows 11 Snap Layout hover flyout is deemed higher priority than unified single-bar chrome.

## 4. Dependencies

- **DEP-001**: Existing installed frontend packages in `writr/package.json` (`@base-ui/react`, `cmdk`, `react-resizable-panels`, `lucide-react`, `motion`, `valibot`, `@tauri-apps/api`, `@tauri-apps/plugin-store`) — zero new npm dependencies required.
- **DEP-002**: Existing Tauri v2 Rust crate (`tauri = "2"`) in `writr/src-tauri/Cargo.toml` providing native `tauri::menu::*` and `WebviewWindow` APIs — zero new Rust crates required.
- **DEP-003**: Coordination with `plan/architecture-workspace-v1.md` (ADR-0001) so Drafts sidebar stub buttons (`TASK-005`) and status bar save-state slot (`TASK-016`) integrate cleanly once SQLite/Tiptap land.

## 5. Files

- **FILE-001**: `writr/index.html` — Synchronous pre-paint theme class bootstrap to prevent light/dark flash.
- **FILE-002**: `writr/src/global.css` — WCAG 2.2 AA contrast-fixed semantic tokens (`--ink-faint`, dark `--primary`) and `--font-mono`.
- **FILE-003**: `writr/src/lib/theme-store.ts` — `useSyncExternalStore`-based `system | light | dark` theme store.
- **FILE-004**: `writr/src/lib/platform.ts` — OS detection and platform shortcut formatting (`⌘` vs `Ctrl`).
- **FILE-005**: `writr/src/lib/commands.ts` — Centralized keyboard shortcut and menu-action registry.
- **FILE-006**: `writr/src/lib/layout-store.ts` — Valibot-validated persisted sidebar/status-bar layout preferences.
- **FILE-007**: `writr/src/lib/tauri-window-store.ts` — Tauri window focus/maximize and `writr://menu-action` external store.
- **FILE-008**: `writr/src/components/ui/shortcut-kbd.tsx` — Platform-aware keycap renderer.
- **FILE-009**: `writr/src/components/command-palette.tsx` — Global `cmdk` Command Palette.
- **FILE-010**: `writr/src/components/window-controls.tsx` — OS-adaptive caption controls and macOS traffic-light safe inset.
- **FILE-011**: `writr/src/components/workspace-status-bar.tsx` — Compact desktop footer status bar.
- **FILE-012**: `writr/src/components/theme-toggle.tsx` — Refactored zero-`useEffect` 3-state theme control.
- **FILE-013**: `writr/src/components/site-header.tsx` — Unified HeaderBar with responsive AI status, tooltips, and window controls.
- **FILE-014**: `writr/src/components/drafts-sidebar.tsx` — Disabled/labeled stub state and tooltip upgrades.
- **FILE-015**: `writr/src/components/library/library-toolbar.tsx` — Working `/` and `Cmd/Ctrl+N` shortcuts, Base UI tooltips, expanded hit targets.
- **FILE-016**: `writr/src/components/library/library-inspector.tsx` — Base UI `Dialog` reading sheet and non-thrashing panel layout.
- **FILE-017**: `writr/src/components/library/new-story-doc-dialog.tsx` (+ split form modules) — Under 500-line compliance split.
- **FILE-018**: `writr/src/layouts/dashboardLayout.tsx` & `writr/src/layouts/authLayout.tsx` — Persisted panes, Command Palette mount, unified HeaderBar.
- **FILE-019**: `writr/src/pages/library.tsx`, `writr/src/pages/write.tsx`, `writr/src/pages/settings.tsx` — Keyboard nav, empty-state CTA, Master-Detail Preferences.
- **FILE-020**: `writr/src-tauri/src/menu.rs`, `writr/src-tauri/src/lib.rs`, `writr/src-tauri/tauri.conf.json`, `writr/src-tauri/capabilities/desktop.json` — Native OS menus and OS-adaptive window configuration.

## 6. Testing

- **TEST-001**: Unit tests (`writr/src/lib/__tests__/theme-store.test.ts`, `platform.test.ts`, `commands.test.ts`, `layout-store.test.ts`) verifying Valibot validation, OS keycap formatting (`macos` vs `windows`), shortcut matching, input-focus suppression, and theme store transitions.
- **TEST-002**: Automated contrast check script verifying all foreground/background semantic CSS pairs in `writr/src/global.css` meet WCAG 2.2 AA (`>= 4.5:1` text, `>= 3:1` UI borders) in both `:root` and `.dark`.
- **TEST-003**: Rust lint and build verification: `cargo clippy -- -D warnings` and `cargo test` in `writr/src-tauri/`.
- **TEST-004**: Frontend quality gates: `npm run lint` (Biome + `lint/no-use-effect.grit` + 500-line limit) and `npm run build` (`tsc && vite build`, inspecting gzipped chunk sizes against `<= 180 KB` shell budget) in `writr/`.
- **TEST-005**: Manual/Playwright keyboard-only and responsive viewport matrix verification across `680x520`, `1200x780`, and `1440x900` (Tab order, `:focus-visible`, `Cmd/Ctrl+K`, `/`, `Cmd/Ctrl+N`, `Cmd/Ctrl+\`, `Escape` focus return in `LibraryReadingSheet`, light/dark/system switching, `prefers-reduced-motion`).

## 7. Risks & Assumptions

- **RISK-001**: Windows 11 Snap Layout hover flyout does not automatically trigger on HTML maximize buttons when `decorations: false`; mitigated by keeping double-click titlebar + `Win+Arrow` support and documenting native-frame fallback (`ALT-003`).
- **RISK-002**: Cross-platform visual verification requires testing macOS `TitleBarStyle::Overlay` insets on a macOS runner/device; mitigated by parameterizing leading safe inset (`78px`) via platform class/CSS variable (`--titlebar-leading-inset`) testable via platform override in dev.
- **RISK-003**: Scope creep colliding with ADR-0001 SQLite/Tiptap delivery; mitigated by strict WSJF phasing where Phases 1–3 require zero Rust changes and zero DB schema changes.
- **ASSUMPTION-001**: Primary target is desktop Tauri v2 WebView (Windows WebView2, macOS WKWebView, Linux WebKitGTK) on local disk/localhost; no public SEO or mobile-4G rendering path is required.
- **ASSUMPTION-002**: WCAG 2.2 AA is the mandatory accessibility floor, enforced by `AGENTS.md` and Biome/review gates.
- **ASSUMPTION-003**: Auth-before-workspace onboarding (`docs/user-flow-current.md`) remains unchanged in this plan; deferring optional local-first guest entry to a separate Product/Auth decision.

## 8. Related Specifications / Further Reading

- [ADR-0002: OS-Adaptive Desktop UI Architecture](file:///c:/Users/charl/Documents/writr2.0/docs/adr/adr-0002-desktop-hig-ui-architecture.md)
- [ADR-0001: Local SQLite Desktop Workspace Architecture](file:///c:/Users/charl/Documents/writr2.0/docs/adr/adr-0001-workspace-agent-context-architecture.md)
- [Writr Workspace v1.0 Implementation Plan](file:///c:/Users/charl/Documents/writr2.0/plan/architecture-workspace-v1.md)
- [Apple Human Interface Guidelines](https://developer.apple.com/design/)
- [Microsoft Windows App Design (Fluent / WinUI 3)](https://learn.microsoft.com/en-us/windows/apps/design/)
- [elementary OS Human Interface Guidelines](https://docs.elementary.io/hig)
- [React Desktop Reference](https://reactdesktop.js.org/)
