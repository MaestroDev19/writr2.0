---
goal: Ship Writr Workspace v1.0 (8-Day Lean MVP) with Canonical SQLite Storage, Backup/Restore, Accessible Agent Diff Staging, Story Bible Generation, 3-Layer Flow Context Engine, and LWW Profile/Settings Sync
version: 2.0
date_created: 2026-11-20
last_updated: 2026-11-27
owner: Writr Engineering
status: 'Planned'
tags: ['architecture', 'feature', 'workspace', 'sqlite', 'security', 'a11y', 'v1.0']
---

# Introduction

![Status: Planned](https://img.shields.io/badge/status-Planned-blue)

This plan delivers an 8-day Writr Workspace v1.0 in `writr/src/pages/workspace.tsx` with **local SQLite (`writr.db`) as the sole canonical store**, automatic rotating snapshots + `integrity_check` + 1-click `.md`/`.txt` export, Stronghold KDF migration, an accessible ProseMirror staging plugin for `writer` and `docwriter` (all 12 TOON templates), a 3-mode 4k/8k context budgeter with a 3-Layer Flow Stack, opt-in/reversible Ollama management, and LWW profile/settings sync with Supabase RLS.

## 1. Requirements & Constraints

- **REQ-001**: `writr.db` (SQLite in WAL mode: `PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;`) is the sole canonical store for `books`, `pages`, and `story_docs`, managed via versioned migrations, parameterized queries, and foreign-key/sort indexes. Never store prose in `Stronghold` or `plugin-store`.
- **REQ-002**: Run `PRAGMA integrity_check` on open, create automatic rotating snapshots (`VACUUM INTO`, keep last 5) on daily launch and pre-migration, and provide 1-click **Backup / Restore Snapshot** and **Export Book (.md / .txt)**.
- **REQ-003**: Render a hierarchical folder-style sidebar dropdown (`Drafts -> Book -> Pages`, `Story Bible -> Docs`) using stable `/workspace/:bookId/:pageId` routes and a centered 68ch Tiptap canvas in `writr/src/components/canvas.tsx` using `writr/src/global.css` tokens.
- **REQ-004**: Implement one unified accessible ProseMirror staging plugin (`{ from, to, streamedText }`) supporting cursor ghost-continue (`from === to`), `Cmd+K` selection diff (`from < to`), and `docwriter` Story Bible generation (all 12 `prompts/data/doc_types.toon` templates).
- **REQ-005**: Enforce WCAG 2.2 / `AGENTS.md` accessibility on diff UI: non-color-only deletion/insertion cues, full keyboard traversal (`Cmd+K`, `Tab`, `Cmd+Enter`, `Esc` focus return), `aria-live="polite"` stream announcements, `44x44px` hit targets, `:focus-visible` rings, and `prefers-reduced-motion`.
- **REQ-006**: Enforce 3-mode inline context budgets (`Micro Line-Edit`, `Scene Rewrite`, `Cursor Continue`) within 4,096 / 8,192 ceilings using the 3-Layer Flow Stack (`pages.summary`, `pages.flow_bullets`, zero-LLM fallback) and exact `story_docs` (`title`/`aliases`) Canon Card matching.
- **REQ-007**: Make local Ollama auto-launch (`OLLAMA_FLASH_ATTENTION=1`, `OLLAMA_KV_CACHE_TYPE=q8_0`) opt-in and reversible with clear status UI (`Managed`, `External`, `CPU Spill`, `Offline`).
- **REQ-008**: Sync `profiles` and `user_settings` (excluding raw BYOK keys) with Supabase Free using strict `(select auth.uid())` RLS and deterministic Last-Write-Wins (`updated_at`) conflict resolution.
- **SEC-001**: Migrate Stronghold off `DefaultHasher` (`writr/src-tauri/src/lib.rs`) to OS Keychain / Argon2id master key with verified legacy vault migration; never log secrets or send BYOK keys to Vercel/Supabase.
- **SEC-002**: Validate all SQLite rows, LLM SSE events, and sync payloads with Valibot at every boundary; wrap `<docs>` and `<flow>` in data delimiters.
- **CON-001**: Zero `useEffect` hooks (`lint/no-use-effect.grit`); <= 500 lines/file, <= 50 lines/function, <= 300 lines/component, <= 5 props/params; no `any`, no Rust `unwrap()`.

## 2. Implementation Steps

### Implementation Phase 1 — Security, SQLite Store, Backup/Restore & Folder-Style Shell (Days 1–3)

- GOAL-001: Migrate Stronghold KDF safely, create canonical SQLite schema + snapshots + `.md`/`.txt` export, and connect hierarchical sidebar + `/workspace/:bookId/:pageId` routes to Tiptap.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-001 | Migrate `tauri_plugin_stronghold` key derivation in `writr/src-tauri/src/lib.rs` from `DefaultHasher` to OS Keychain (`keyring`) / Argon2id with verified legacy vault migration and `cargo clippy -- -D warnings`. | | |
| TASK-002 | Install `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-placeholder`, `@tiptap/pm` in `writr/package.json`. | | |
| TASK-003 | Add versioned SQLite migration (`writr/src-tauri/migrations/0001_workspace.sql`) creating `books`, `pages`, and `story_docs` with foreign-key/sort indexes, WAL mode, busy timeout, and `PRAGMA integrity_check` on open. | | |
| TASK-004 | Build `WorkspaceDbRepo` (`writr/src/lib/workspace/db-repo.ts`) with parameterized queries, Valibot row schemas, debounced autosave (1,500 ms), inline rename, one-time import of legacy `drafts/` folders, rotating `VACUUM INTO` snapshots (keep 5) + restore, and 1-click `.md`/`.txt` export. | | |
| TASK-005 | Build `EditorCanvas` (`writr/src/components/canvas.tsx`) with 68ch centered Tiptap canvas, inline editable title, collapsible `flow_bullets` header, word count, and token budget pill using `writr/src/global.css` tokens. | | |
| TASK-006 | Migrate `NavDrafts`, `CreateFolderDrawer`, `CreatePageDrawer`, and `writr/src/pages/workspace.tsx` from filesystem `drafts.rs` to SQLite `WorkspaceDbRepo` with `/workspace/:bookId/:pageId` routes and TanStack Query (`staleTime: 30_000`). | | |

### Implementation Phase 2 — Accessible Staged Editing & Story Bible Generation (Days 4–5)

- GOAL-002: Ship accessible non-destructive `writer` ghost-continue, `Cmd+K` selection diffs, and canvas-native `docwriter` Story Bible creation for all 12 TOON templates.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-007 | Build unified `agentStagePlugin` (`writr/src/lib/editor/agent-stage-plugin.ts`) with `{ from, to, streamedText }`, non-color-only deletion/insertion cues, `aria-live="polite"` announcements, and single-step undoable Accept. | | |
| TASK-008 | Build `InlineCommandBar` (`writr/src/components/workspace/inline-command-bar.tsx`) triggered by `Cmd+K` or `/` with presets (`Continue`, `Tighten`, `Expand`, `Rewrite`), `@doc` pin picker, and 60% selection-size guard. | | |
| TASK-009 | Build `DiffActionBar` (`writr/src/components/workspace/diff-action-bar.tsx`) with `>= 44x44px` hit targets, `:focus-visible` rings, `Accept (Cmd+Enter)`, `Reject (Esc)` returning editor focus, and `Retry`. | | |
| TASK-010 | Build `NewStoryDocDialog` (`writr/src/components/workspace/new-story-doc-dialog.tsx`) listing all 12 `prompts/data/doc_types.toon` templates, inserting into SQLite `story_docs`, and streaming `docwriter` output + <= 80-token `card` directly into `EditorCanvas`. | | |

### Implementation Phase 3 — 3-Mode Context Budgeter, Flow Stack & Opt-In Ollama (Days 6–7)

- GOAL-003: Assemble cache-friendly prompts inside 4k/8k ceilings and stream directly from opt-in Ollama or BYOK providers.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-011 | Build `AnchorAndFlowExtractor` (`writr/src/lib/context/anchor-flow.ts`) extracting 3-mode windows, `prev_summary` (<= 60 tok), `flow_bullets` (<= 120 tok + zero-LLM fallback), and `story_docs` (`title`/`aliases`) Canon Card matching (<= 80 tok/entity). | | |
| TASK-012 | Build `ContextBudgeter` (`writr/src/lib/context/budgeter.ts`) enforcing `low_local` (4,096) and `standard_local`/`cloud_budget` (8,192) ceilings, cache-friendly prefix order, and deterministic overflow drop priority. | | |
| TASK-013 | Build `FlowRefreshService` (`writr/src/lib/context/flow-refresh.ts`) updating `pages.flow_bullets` and `pages.summary` in SQLite lazily on page switch, +500 net new words, or manual click (`max_tokens: 150`). | | |
| TASK-014 | Build `AgentStreamClient` (`writr/src/lib/agents/stream-client.ts`) streaming Ollama (`127.0.0.1:11434/api/chat`, `num_ctx`, `num_predict`, `keep_alive: "10m"`) and BYOK APIs via `plugin-http` with Valibot validation, `AbortController`, and `/api/ps` CPU-spill detection. | | |
| TASK-014b | Build opt-in, reversible Rust Ollama manager (`writr/src-tauri/src/ollama.rs`, hardcoded args, zero user shell input): disabled until opted-in, auto-spawns `ollama serve` with `OLLAMA_FLASH_ATTENTION=1` and `OLLAMA_KV_CACHE_TYPE=q8_0` when offline, surfaces status pill (`Managed`, `External`, `CPU Spill`, `Offline`), and provides explicit `optimize_and_restart_ollama` + `revert_ollama_env`. | | |

### Implementation Phase 4 — LWW Sync, Supabase RLS & Integration/E2E Gate (Day 8)

- GOAL-004: Ship RLS-guarded LWW profile/settings sync and pass all unit, integration, E2E, a11y, and hardware KPI checks.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-015 | Add Supabase migration (`supabase/migrations/0001_profiles_settings_rls.sql`) with `(select auth.uid())` RLS on `profiles` and `user_settings`, plus Hono sync routes (`backend/src/routes/settings.routes.ts`) rejecting raw BYOK keys. | | |
| TASK-016 | Build `ProfileSettingsSync` (`writr/src/lib/sync/profile-settings-sync.ts`) implementing UTC `updated_at` LWW merge, offline `sync_pending` queue, and non-blocking cloud-paused fallback. | | |
| TASK-017 | Run full verification suite (`npm run lint`, `tsc --noEmit`, `cargo clippy -- -D warnings`, unit + integration/E2E tests `TEST-001`–`TEST-008`, and `KPI-001` / `KPI-002` checks). | | |

### Deferred Backlog — v1.1 (Post-MVP, Do Not Start Until v1.0 Ships)

- GOAL-005: Add local semantic retrieval and multi-agent critique/research drawer over canonical SQLite `pages` and `story_docs`.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-101 | Add SQLite FTS5 + `sqlite-vec` tables over `pages` and `story_docs` as a rebuildable semantic index. | | |
| TASK-102 | Upgrade `AnchorAndFlowExtractor` with hybrid FTS5 + `sqlite-vec` retrieval (`k=2` for 4k, `k=4` for 8k). | | |
| TASK-103 | Build `MarginAnnotationPlugin` and collapsible `AgentDrawer` for `critique`, `analysis`, `research`, and 4-turn chat compaction. | | |
| TASK-104 | Automate the 13 prompt eval cases from `prompts/README.md` in CI against local Ollama + cloud models. | | |

## 3. Alternatives

- **ALT-001**: Raw OS `.md` folders/files as canonical storage. Rejected due to external move/delete drift, broken rename routes, and Windows filename bans (`:`, `?`). Export + rotating SQLite snapshots preserve portability.
- **ALT-002**: Dedicated right-hand chat drawer for Story Bible generation in v1.0. Rejected because streaming `docwriter` directly into `EditorCanvas` reuses 100% of the staging UI.
- **ALT-003**: Full-chapter injection for inline continuity. Rejected because it overflows 4,096-token local windows.

## 4. Dependencies

- **DEP-001**: `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-placeholder`, `@tiptap/pm` (MIT core).
- **DEP-002**: Existing `@tauri-apps/plugin-sql`, `@tauri-apps/plugin-fs` (export/snapshot), `@tauri-apps/plugin-http`, `@tauri-apps/plugin-store`, `@tauri-apps/plugin-stronghold`, `@tanstack/react-query`, `valibot`, and `cmdk`.
- **DEP-003**: Existing prompt assets in `prompts/` (`core.md`, `tier/local.md`, `agents/writer.md`, `agents/docwriter.md`, `data/doc_types.toon`).

## 5. Files

- **FILE-001**: `writr/src-tauri/src/lib.rs` — Stronghold KDF migration + command registration.
- **FILE-002**: `writr/src-tauri/migrations/0001_workspace.sql` — Canonical SQLite `books`, `pages`, `story_docs` migration.
- **FILE-003**: `writr/src-tauri/src/ollama.rs` — Opt-in/reversible Ollama launcher and status inspector.
- **FILE-004**: `writr/src/lib/workspace/db-repo.ts` — Parameterized SQLite CRUD, snapshots/restore, and `.md`/`.txt` export.
- **FILE-005**: `writr/src/pages/workspace.tsx` — Main 2-pane workspace route (`/workspace/:bookId/:pageId`).
- **FILE-006**: `writr/src/components/canvas.tsx` — Centered Tiptap canvas, inline title, flow header, and token budget bar.
- **FILE-007**: `writr/src/components/nav-drafts.tsx` — Hierarchical folder-style book/page dropdown.
- **FILE-008**: `writr/src/lib/editor/agent-stage-plugin.ts` — Unified accessible `{ from, to, streamedText }` ProseMirror plugin.
- **FILE-009**: `writr/src/components/workspace/inline-command-bar.tsx` — `Cmd+K` / `/` prompt bar + `@doc` picker + 60% guard.
- **FILE-010**: `writr/src/components/workspace/diff-action-bar.tsx` — Accessible Accept/Reject/Retry controls.
- **FILE-011**: `writr/src/components/workspace/new-story-doc-dialog.tsx` — 12-template Story Bible creation modal.
- **FILE-012**: `writr/src/lib/context/anchor-flow.ts` — 3-mode window extractor, 3-Layer Flow Stack, and Canon Card matcher.
- **FILE-013**: `writr/src/lib/context/budgeter.ts` — 4k/8k token budgeter and overflow dropper.
- **FILE-014**: `writr/src/lib/context/flow-refresh.ts` — Lazy `flow_bullets` and `summary` updater.
- **FILE-015**: `writr/src/lib/agents/stream-client.ts` — Direct Ollama + BYOK `plugin-http` stream client.
- **FILE-016**: `writr/src/lib/sync/profile-settings-sync.ts` — LWW `profiles` + `user_settings` mirror.
- **FILE-017**: `backend/src/routes/settings.routes.ts` & `supabase/migrations/0001_profiles_settings_rls.sql` — Hono sync route + RLS.

## 6. Testing

- **TEST-001**: Unit test `ContextBudgeter` verifying 4,096 / 8,192 ceilings, static prefix byte stability, drop priority, and 60% selection pre-flight guard.
- **TEST-002**: Unit test `AnchorAndFlowExtractor` verifying `prev_summary`, `flow_bullets`, zero-LLM fallback, and `story_docs` Canon Card matching.
- **TEST-003**: Unit test `agentStagePlugin` verifying Accept commits one undoable step, Reject restores byte-identical doc, and keyboard/ARIA states (`aria-live`, focus return) work without color-only cues.
- **TEST-004**: Integration test SQLite migration + rollback, `PRAGMA integrity_check` failure handling, rotating snapshot backup + restore, and `.md`/`.txt` export round-trip.
- **TEST-005**: Integration test Stronghold KDF migration verifying legacy `DefaultHasher` vault unlocks, re-encrypts to OS Keychain/Argon2id, and retains secrets without leaking to logs/stores.
- **TEST-006**: Integration test `ProfileSettingsSync` + Supabase RLS verifying LWW `updated_at` conflict resolution, offline queue replay, raw BYOK key rejection, and cross-user isolation.
- **TEST-007**: Integration test `ollama.rs` verifying opt-in gate, hardcoded arg sanitization, `/api/ps` spill detection, and `revert_ollama_env`.
- **TEST-008**: Sanitization & E2E smoke test verifying XSS/HTML sanitization on editor/export and prompt-injection delimiters (`<docs>`, `<flow>`).

## 7. Risks & Assumptions

- **RISK-001**: Low-RAM/VRAM laptops (8 GB) running Tauri + Ollama may spill layers to CPU. Mitigation: `low_local` defaults to `num_ctx: 4096`, `num_predict: 512`, `keep_alive: "10m"`; opt-in Flash Attention + `q8_0` and `/api/ps` spill pill.
- **RISK-002**: Single local SQLite file (`writr.db`) holds all user books offline. Mitigation: WAL mode + `PRAGMA integrity_check` + rotating `VACUUM INTO` snapshots + restore + `.md`/`.txt` export.
- **RISK-003**: Supabase Free pauses after 7 days of inactivity. Mitigation: local store is primary for profile/settings; LWW sync replays when cloud resumes.
- **ASSUMPTION-001**: Desktop v1.0 is single-user local editing.
- **ASSUMPTION-002**: Existing `prompts/` files remain the single source of truth for agent prompts and TOON templates.

## 8. Related Specifications / Further Reading

- [ADR-0001: Local SQLite Desktop Workspace, Unified Staged Agent Editing, Story Bible Generation, and 3-Layer Flow Context Engine](../docs/adr/adr-0001-workspace-agent-context-architecture.md)
- [Writr Agent Prompts Specification](../prompts/README.md)
- [Writr Story Doc Templates](../prompts/data/doc_types.toon)
- [Writr Design Tokens](../writr/DESIGN.md)
