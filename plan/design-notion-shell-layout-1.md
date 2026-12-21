---
goal: Replace Cramped Single-Row SiteHeader with Notion/Obsidian-Inspired Responsive Desktop Shell (38px Tab Titlebar, Unified Collapsible Sidebar, Contextual Page Header, and Adaptive <900px Overlay Drawer)
version: 1.0
date_created: 2026-12-14
last_updated: 2026-12-14
owner: Writr Engineering (Senior PM, Senior Architect, Senior Frontend)
status: 'In progress'
tags: ['design', 'architecture', 'layout', 'responsiveness', 'desktop', 'hig', 'shell']
---

# Introduction

![Status: In progress](https://img.shields.io/badge/status-In%20progress-yellow)

Writr's current single-row `SiteHeader` (`writr/src/components/site-header.tsx`) packs six competing control clusters (sidebar toggle + brand, centered 4-tab view switcher, AI status pill, theme menu, account menu, and 138px Windows Decorum caption controls) into one 48px bar requiring `750px–875px` of horizontal space inside a `680px` minimum-width window. This plan replaces that layout with the proven desktop shell pattern shared by Notion Desktop, Obsidian, Ulysses, Bear, and Scrivener: a razor-thin `38px` Window Titlebar with history arrows and scrollable document tabs, a unified collapsible Left Sidebar hosting workspace navigation/account/AI status/drafts, a clean `40px` inner Page Header for breadcrumbs and page actions, and automatic docked-to-overlay sidebar switching below `900px`.

## 1. Requirements & Constraints

- **REQ-001**: Replace `writr/src/components/site-header.tsx` with a `38px` (`--titlebar-height: 2.375rem`) `WindowTitlebar` (`writr/src/components/shell/window-titlebar.tsx`) containing only: leading sidebar toggle (`28px`), Back/Forward history controls (`<` / `>`), scrollable/shrinkable Workspace Tab strip + `+` new tab button, `data-tauri-drag-region` flex spacer, and OS-safe insets (`--window-controls-inset-start: 78px` on macOS, `--window-controls-inset-end: 138px` on Windows/Linux via Decorum `:has()`).
- **REQ-002**: Unify primary navigation (`Write`, `Research`, `Plan`, `Library`), `AccountMenu`, `Quick Search` trigger, `Drafts` tree, and a sticky bottom footer (`AI Engine Status`, `ThemeToggle`, `Settings`) inside a single collapsible Left Sidebar (`writr/src/components/shell/workspace-sidebar.tsx`, default `240px`, min `200px`, max `340px`), freeing the top row of all global chrome crowding.
- **REQ-003**: Guarantee zero horizontal overflow, wrapping, or window-control overlap across all desktop widths from `680px` (`tauri.conf.json` `minWidth`) through `2560px`: at `680px`, `WindowTitlebar` consumes `~104px` fixed leading + `138px` trailing OS controls, leaving `438px` exclusively for shrinkable tabs and drag space.
- **REQ-004**: Implement automatic responsive sidebar degradation at `< 900px`: switch via `matchMedia("(max-width: 899px)")` (`useSyncExternalStore`) from a `ResizablePanel` docked pane (`>= 900px`) to a slide-over overlay drawer (`fixed inset-x-0 top-(--titlebar-height) bottom-0`, `< 900px`) so the main writing canvas or Library grid always retains `>= 600px` usable width.
- **REQ-005**: Introduce a Valibot-validated external `tabs-store.ts` (`useSyncExternalStore`, persisted in `settingsStore`) managing open workspace/document tabs (`max 12`, deduped by `path`, keyboard switching `Cmd/Ctrl+W` close, `Cmd/Ctrl+Shift+[` / `]` cycle, middle-click close) plus accurate Back/Forward history state (`canGoBack` / `canGoForward`).
- **REQ-006**: Render a `40px` contextual `PageHeader` (`writr/src/components/shell/page-header.tsx`) inside `<main>` (completely clear of OS window controls) displaying clickable Breadcrumbs (`writr/src/components/ui/breadcrumb.tsx`), local/save status badge, last-edited timestamp, and view-specific right actions (e.g. Export, Inspector toggle, More menu).
- **REQ-007**: Add optional right-margin Reading/Writing Document Outline minimap ticks (matching Notion Desktop's right-edge heading bars that expand on hover/focus) and a quiet bottom-right floating AI Assistant trigger button (`Cmd/Ctrl+J`) for `WritePage` and `LibraryReadingSheet`.
- **A11Y-001**: Maintain WCAG 2.2 AA contrast (`>= 4.5:1` verified by `contrast.test.ts`), roving keyboard focus in the tab strip (`role="tablist"` / `role="tab"`), visible `:focus-visible` rings, `>= 44x44px` hit areas via `after:-inset-*` expansion on compact titlebar controls, and `prefers-reduced-motion` support.
- **PERF-001**: Meet desktop webview budgets: cold-mount LCP `<= 500ms`, INP `<= 50ms`, CLS `<= 0.02`, initial shell JS `<= 180 KB` gzip, zero CSS `width`/`height` frame animations, and zero JS `resize` event loops (use CSS media queries + `matchMedia` `useSyncExternalStore`).
- **SEC-001**: Validate all persisted tab lists, sidebar layout state, and route navigation payloads with Valibot schemas at every storage and IPC boundary (`AGENTS.md` Prime Rule).
- **CON-001**: Strictly comply with `AGENTS.md`: zero `useEffect` (`lint/no-use-effect.grit`), `<= 500` lines/file, `<= 50` lines/function, `<= 300` lines/component, `<= 5` props/params, no `any`, no inline arrow functions in JSX list items, clean `npm run lint` and `cargo clippy -- -D warnings`.
- **PAT-001**: Name and enforce core data shapes first (`WorkspaceTabSchema`, `SidebarPrefsSchema`, `ShellLayoutMode = "docked" | "overlay"`) in `writr/src/lib/` stores subscribed via `useSyncExternalStore`.

## 2. Implementation Steps

### Implementation Phase 1 — Shell Split: 38px Window Titlebar & Unified Left Sidebar (WSJF Rank 1)

- GOAL-001: Immediately eliminate all horizontal crowding and overlap at `680px–1200px` by moving global view navigation, Account, AI Status, and Theme out of the top row into the collapsible Left Sidebar while shrinking top chrome to a `38px` Notion-style bar.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-001 | Update `--header-height` / add `--titlebar-height: 2.375rem` (`38px`) and `--window-controls-inset-start: 0px` in `writr/src/global.css`, aligning `[data-tauri-decorum-tb]`, `AuthLayout`, and `SetupStepper` to `var(--titlebar-height)`. | ✅ | 2026-12-14 |
| TASK-002 | Create Valibot-validated `writr/src/lib/layout-store.ts` (`SidebarPrefsSchema`, `< 900px` `matchMedia` overlay mode via `useSyncExternalStore`) and `writr/src/lib/history-store.ts` (`/workspace` Back/Forward stack) with unit tests. | ✅ | 2026-12-14 |
| TASK-003 | Build `writr/src/components/shell/workspace-sidebar.tsx` and `sidebar-menus.tsx`: top `WorkspaceAccountMenu` (`DropdownMenu` with Profile, Command Palette, Settings, `Appearance` radio group, Sign Out), `Search & Commands` trigger, vertical primary views (`Write`, `Research`, `Plan`, `Library`), `Drafts` tree, and bottom `SidebarAssistantMenu` (`Local`/`Cloud` radio switch + readiness). | ✅ | 2026-12-14 |
| TASK-004 | Build `writr/src/components/shell/window-titlebar.tsx` (`38px`): leading sidebar toggle, Back/Forward (`Alt+Left`/`Alt+Right`) buttons, active section breadcrumb chip, `data-tauri-drag-region` spacer (`min-w-10`), `Commands` (`Cmd/Ctrl+K`) pill, and OS safe insets. | ✅ | 2026-12-14 |
| TASK-005 | Refactor `writr/src/layouts/dashboardLayout.tsx` to mount `WindowTitlebar` + docked `ResizablePanel` (`>= 900px`) / Base UI `Sheet` (`< 900px` below titlebar), standardize `NewStoryDocDialog` on desktop `Dialog` + `ToggleGroup`, `LibraryInspector` compact view on `Sheet` below titlebar, `LibraryToolbar` on `ToggleGroup`, and delete `site-header.tsx` + `drafts-sidebar.tsx`. | ✅ | 2026-12-14 |

### Implementation Phase 2 — Notion/Obsidian Document Tab Strip & History Store (WSJF Rank 2)

- GOAL-002: Enable multi-document/multi-view desktop tabbing inside the `38px` `WindowTitlebar` with safe horizontal truncation, keyboard shortcuts, and real Back/Forward history.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-006 | Create `writr/src/lib/tabs-store.ts` with Valibot `WorkspaceTabSchema` (`id`, `kind`, `path`, `title`, `pinned`), `openTab`, `closeTab`, `activateTab`, `reorderTab`, `cycleTab(delta)`, persisted in `settingsStore` (`max 12` tabs, deduplicated by `path`), and unit tests in `writr/src/lib/__tests__/tabs-store.test.ts`. | | |
| TASK-007 | Extend `writr/src/lib/history-store.ts` (shipped in Phase 1) to sync per-tab navigation stacks once multi-tab switching lands. | ✅ | 2026-12-14 |
| TASK-008 | Build `writr/src/components/shell/titlebar-tabs.tsx` (extracted tab item component `TitlebarTabItem`, zero inline list handlers): renders active/inactive Notion-style tabs (`min-w-[96px] max-w-[196px] truncate`), hover/active close `×` button, middle-click close, `+` new tab button (opens new draft or quick switcher), and `overflow-x-auto` hidden scrollbar when tabs exceed available width. | | |
| TASK-009 | Wire desktop tab & shell shortcuts in `writr/src/lib/commands.ts` (subscribed via `useSyncExternalStore`): `Cmd/Ctrl+\` (toggle sidebar), `Cmd/Ctrl+W` (close active tab when `> 1` tab), `Cmd/Ctrl+Tab` / `Cmd/Ctrl+Shift+Tab` (cycle tabs), `Alt+Left` / `Alt+Right` (Back/Forward), `Cmd/Ctrl+1..4` (switch/open primary views), `Cmd/Ctrl+,` (Settings tab). | | |

### Implementation Phase 3 — Contextual 40px Page Header & View Polish (WSJF Rank 3)

- GOAL-003: Separate page-level metadata and actions cleanly from window chrome across Write, Library, Plan, Research, Settings, and Reading Sheet.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-010 | Build `writr/src/components/shell/page-header.tsx` (`40px` height inside `<main>`): left slot renders shadcn `Breadcrumb` (`Book > Chapter` or `Library > Mara's Sword`) + subtle status tag (`Local` / `Saved`); right slot renders optional edited timestamp, contextual action buttons, and overflow `DropdownMenu` (`...`). | | |
| TASK-011 | Integrate `PageHeader` into `writr/src/pages/write.tsx`, `writr/src/pages/plan.tsx`, `writr/src/pages/research.tsx`, and `writr/src/pages/settings.tsx`, and verify `writr/src/components/library/library-toolbar.tsx` sits cleanly at `44px` inside `<main>` with zero collision against `WindowTitlebar` or Decorum controls across `680px`–`1440px`. | | |
| TASK-012 | Update `LibraryReadingSheet` in `writr/src/components/library/library-inspector.tsx` to render inside `<main>` (`top-(--titlebar-height)`) or use `PageHeader` below `WindowTitlebar`, keeping OS window controls and open tabs always accessible while reading. | | |

### Implementation Phase 4 — Notion-Style Outline Minimap, Floating AI Trigger & Zen Mode (WSJF Rank 4)

- GOAL-004: Add high-craft editorial focus affordances modeled on Notion Desktop and Ulysses without cluttering narrow viewports.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-013 | Build `writr/src/components/editor/outline-minimap.tsx`: parses heading hierarchy (`h1`–`h3`) into Notion-style subtle right-edge horizontal tick bars (`hidden lg:flex`), expanding on hover/focus into a floating popover table of contents that smooth-scrolls (honoring `prefers-reduced-motion`) to the selected heading. | | |
| TASK-014 | Build `writr/src/components/shell/floating-assistant-trigger.tsx`: quiet `40x40px` (`44px` hit box) bottom-right circular assistant button (visible on `Write` and `Library` views) opening the inline AI/Command surface (`Cmd/Ctrl+J` / `Cmd/Ctrl+K`), respecting reduced motion and never obscuring scrollbars or toasts. | | |
| TASK-015 | Add Focus / Zen Mode toggle (`Cmd/Ctrl+Shift+F` or `PageHeader` `...` menu) collapsing sidebar and inspector simultaneously while keeping `WindowTitlebar` accessible for drag/close, matching Ulysses/Notion distraction-free writing. | | |

## 3. Alternatives

- **ALT-001**: Keep single-row `SiteHeader` and hide more items behind responsive breakpoints (`md:hidden`, `lg:hidden`) — rejected because hiding navigation or AI status forces users to resize windows or hunt menus at `680px–1100px` and permanently caps feature growth.
- **ALT-002**: Obsidian-style permanent far-left icon Ribbon (`44px`) + separate collapsible sidebar (`240px`) + split-pane nested tab groups — rejected under Karpathy Simplicity First; Writr has 4 views (not 20 community plugins), so a single Notion-style collapsible sidebar saves 44px of horizontal space and keeps the canvas calmer.
- **ALT-003**: Native OS multi-window per document without in-app tabs — rejected because fiction writers constantly jump between active chapter (`Write`), Story Bible card (`Library`), and outline (`Plan`); lightweight in-app tabs deliver instant zero-window-spawn switching.

## 4. Dependencies

- **DEP-001**: Existing `tauri-plugin-decorum 1.1.1` overlay titlebar and `[data-tauri-decorum-tb]` host container (already shipped in `writr/src-tauri/src/window_chrome.rs` and `writr/index.html`).
- **DEP-002**: Existing installed shadcn/Base UI primitives in `writr/src/components/ui/` (`resizable.tsx`, `breadcrumb.tsx`, `dropdown-menu.tsx`, `button.tsx`, `badge.tsx`, `separator.tsx`, `tooltip.tsx`, `scroll-area.tsx`) — zero new npm or Rust packages required.
- **DEP-003**: Aligns directly with `plan/architecture-workspace-v1.md` (ADR-0001): once SQLite `books`/`pages`/`story_docs` land, `WorkspaceSidebar` renders the real book/chapter tree in its `Drafts` section and opens chapters into `tabs-store.ts`.

## 5. Files

- **FILE-001**: `writr/src/global.css` — Add `--titlebar-height: 2.375rem` (`38px`) and `--window-controls-inset-start: 0px`; align `[data-tauri-decorum-tb]` height.
- **FILE-002**: `writr/src/lib/layout-store.ts` — Persisted sidebar width/open state and `matchMedia` `< 900px` overlay mode store.
- **FILE-003**: `writr/src/lib/tabs-store.ts` — Valibot-validated workspace tab state machine and persistence.
- **FILE-004**: `writr/src/lib/history-store.ts` — Safe workspace-scoped Back/Forward navigation history store.
- **FILE-005**: `writr/src/components/shell/window-titlebar.tsx` — `38px` unified OS-safe titlebar with toggle, `< >`, tabs, and drag region.
- **FILE-006**: `writr/src/components/shell/titlebar-tabs.tsx` — Shrinkable/scrollable Notion-style tab strip and `TitlebarTabItem`.
- **FILE-007**: `writr/src/components/shell/workspace-sidebar.tsx` — Unified Left Sidebar (account header, search trigger, 4 views, Drafts tree, AI/Theme/Settings footer).
- **FILE-008**: `writr/src/components/shell/page-header.tsx` — `40px` inner contextual header with breadcrumbs, status, and page actions.
- **FILE-009**: `writr/src/components/editor/outline-minimap.tsx` — Right-edge heading minimap ticks + hover/focus TOC popover.
- **FILE-010**: `writr/src/components/shell/floating-assistant-trigger.tsx` — Quiet bottom-right AI assistant trigger.
- **FILE-011**: `writr/src/layouts/dashboardLayout.tsx` — Refactored shell wiring `WindowTitlebar`, docked/overlay `WorkspaceSidebar`, and `<main>`.
- **FILE-012**: `writr/src/components/site-header.tsx` & `writr/src/components/drafts-sidebar.tsx` — Deleted after migration to `components/shell/` (zero dead legacy components).

## 6. Testing

- **TEST-001**: `writr/src/lib/__tests__/tabs-store.test.ts` — Verify tab open deduplication, `max 12` cap, active-tab fallback on close, pin protection, cycle wrap-around, and Valibot rejection of corrupt stored JSON.
- **TEST-002**: `writr/src/lib/__tests__/layout-store.test.ts` — Verify sidebar width clamping (`200..340px`), open/collapse persistence, and `docked` vs. `overlay` mode transitions across the `900px` breakpoint.
- **TEST-003**: `writr/src/lib/__tests__/history-store.test.ts` — Verify Back/Forward traversal, forward stack truncation on new navigation, and workspace boundary clamping (never pops to `/login`).
- **TEST-004**: Static and build gates: `biome lint` (0 errors, 0 warnings, zero `useEffect`, `<= 500` lines/file), `bun test`, `tsc --noEmit`, and Vite production bundle audit (`<= 180 KB` gzip initial shell).
- **TEST-005**: Responsive viewport matrix check across `680x520`, `820x680`, `900x700`, `1200x780`, and `1440x900` verifying zero horizontal scrollbar, zero overlap with `[data-tauri-decorum-tb]` (`138px`), working window drag at every width, keyboard-only tab/sidebar navigation, and clean light/dark contrast.

## 7. Risks & Assumptions

- **RISK-001**: Users accustomed to the centered top `Write / Research / Plan / Library` pill must look left (sidebar) or use `Cmd/Ctrl+1..4` when the sidebar is collapsed; mitigated by keeping open tabs visible in the `38px` titlebar and showing view tabs on first launch (sidebar open by default at `>= 900px`).
- **RISK-002**: Shifting `--header-height` from `48px` (`3rem`) to `38px` (`2.375rem`) affects `AuthLayout` and `SetupStepper` top bars; mitigated by sharing `--titlebar-height: 2.375rem` across `WindowTitlebar`, `AuthLayout`, `SetupStepper`, and `[data-tauri-decorum-tb]` in one atomic commit (`TASK-001`).
- **RISK-003**: Dragging the window when many tabs fill the `38px` titlebar can become hard if tabs eat 100% of width; mitigated by enforcing `min-w-10 shrink-0` on the trailing `data-tauri-drag-region` spacer before the `138px` window controls.
- **ASSUMPTION-001**: Primary target is Tauri v2 desktop (`Windows`, `macOS`, `Linux`) with `minWidth: 680` and default `1200x780`; no mobile phone layout is required.
- **ASSUMPTION-002**: Existing `Library` view keeps its specialized `LibraryToolbar` (search, group filters, grid/list toggle, Import, New Story Doc) inside `<main>` rather than duplicating filters into `WindowTitlebar`.
- **ASSUMPTION-003**: `OutlineMinimap` (`Phase 4`) initially reads headings from `EditorCanvas` / `LibraryReadingSheet` DOM or Tiptap document JSON once ADR-0001 wires Tiptap.

## 8. Related Specifications / Further Reading

- [ADR-0002: OS-Adaptive Desktop UI Architecture](file:///c:/Users/charl/Documents/writr2.0/docs/adr/adr-0002-desktop-hig-ui-architecture.md)
- [HIG UI/UX Implementation Plan](file:///c:/Users/charl/Documents/writr2.0/plan/design-desktop-hig-ui-1.md)
- [ADR-0001: Local SQLite Desktop Workspace Architecture](file:///c:/Users/charl/Documents/writr2.0/docs/adr/adr-0001-workspace-agent-context-architecture.md)
- [Apple Human Interface Guidelines — macOS Windows & Sidebars](https://developer.apple.com/design/)
- [Microsoft Fluent Design — NavigationView & TitleBar](https://learn.microsoft.com/en-us/windows/apps/design/)
- [elementary OS Human Interface Guidelines — HeaderBars](https://docs.elementary.io/hig)

## Visual QA

Cross-checked on 2026-12-16 after dark-mode canvas and WCAG 1.4.11 UI-boundary token updates (`--canvas: #111111`, `--border` / `--sidebar-border: #606060`, `--input: #6e6e6e` in `writr/src/global.css`):

- **WorkspaceSidebar (`TASK-006` — Confirmed, no changes required)**: `writr/src/components/shell/workspace-sidebar.tsx` and `sidebar-menus.tsx` already implement the target Notion-direction unified rail (account switcher, `Cmd/Ctrl+K` search trigger, four primary views, `Drafts` tree, and sticky bottom Writing Assistant status menu) with warm neutral surfaces (`--sidebar: #f3f2ef` light / `#202020` dark) and neutral hover/active fills (`--accent: #e9e7e2` / `--sidebar-accent: #e9e7e2` light; `--accent: #2f2f2f` / `--sidebar-accent: #2c2c2c` dark), plus docked `ResizablePanel` (`>= 900px`) to `Sheet` (`< 900px`) degradation. Do not restructure or re-theme this rail.
- **Library Grid Cards (`TASK-007` — Confirmed, no density/radius changes required)**: `LibraryCardItem` (`writr/src/components/library/library-card.tsx`) retains crisp hairline perimeter visibility post-Phase-1 (`border-border` `#e6e4df` light / `#606060` dark at `3.00:1` vs. `#111111` canvas) with editorial `rounded-lg` (`--radius-lg: 12px`), `p-5` padding, and `shadow-sm` elevation. Softer card spacing and elevation compared to Linear's flat high-density cards are an intentional Story Bible editorial choice (paired with the existing `Compact List View` toggle for dense scanning), not a defect.
- **Identified Library-View Gap (`GOAL-002`)**: The remaining structural gap in `Library` is desktop `LibraryInspector` (`writr/src/components/library/library-inspector.tsx`), which still animates layout `width` (`0 -> 320px`, `will-change-[width]`) on open/close (causing card-grid reflow instead of using a collapsible `ResizablePanel`, tracked in `design-desktop-hig-ui-1.md` `TASK-014`) alongside arrow-key card traversal (`TASK-015`).
