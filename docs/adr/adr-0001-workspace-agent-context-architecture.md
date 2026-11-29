---
title: "ADR-0001: Local SQLite Desktop Workspace, Unified Staged Agent Editing, Story Bible Generation, and 3-Layer Flow Context Engine"
status: "Accepted"
date: "2026-11-27"
authors: "Founder, Senior Architect, Senior PM"
tags: ["architecture", "workspace", "context-engineering", "sqlite", "security", "decision"]
supersedes: ""
superseded_by: ""
---

# ADR-0001: Local SQLite Desktop Workspace, Unified Staged Agent Editing, Story Bible Generation, and 3-Layer Flow Context Engine

## Status

Proposed | **Accepted** | Rejected | Superseded | Deprecated

## Context

Writr is a Tauri v2 desktop writing application backed by a Hono API on Vercel Hobby (free tier) and Auth/Postgres on Supabase (free tier). Currently `writr/src/pages/workspace.tsx` is a route shell without a rich-text editor, `writr/src-tauri/src/drafts.rs` uses temporary filesystem folders, and `writr/src-tauri/src/lib.rs` derives Stronghold keys with non-cryptographic `DefaultHasher`.

The workspace must satisfy seven constraints:

1. **Single canonical local storage**: All user books, chapters, and Story Bible documents stay on the user's desktop in one canonical store. Loose OS files introduce external move/delete drift, Windows filename bans (`:`, `?` in `"Chapter 1: The Ferryman"`), and broken routes on rename.
2. **Backup and crash safety**: Local-only storage requires automatic snapshots, `PRAGMA integrity_check`, and verified restore—not just manual export.
3. **Non-destructive agent editing & accessibility**: Writers must approve every AI change before it mutates saved prose, with full keyboard control, screen-reader semantics, and non-color-only diff cues.
4. **Story Bible & story-doc authoring**: Writers must generate and edit all 12 story-doc types (`prompts/data/doc_types.toon`) inside the same workspace canvas.
5. **Narrative continuity inside 4k–8k windows**: Inline editing (`Cmd+K` / continue) must know both *canon facts* and *story flow* without dumping full chapters, optimized for quantized 3B–8B Ollama models and low-token cloud tiers.
6. **Secret & sync hygiene**: Stronghold must migrate off `DefaultHasher` without losing existing tokens. Supabase Free (500 MB DB, 5 GB egress, 7-day pause) stores only Auth, `profiles`, and `settings` with strict RLS and deterministic conflict resolution.
7. **Opt-in local engine management**: Ollama KV-cache optimizations must be opt-in, reversible, and clearly surfaced in UI.

## Decision

Adopt **local SQLite (`writr.db`) as the sole canonical store** (`tauri-plugin-sql`, WAL mode) with a **hierarchical folder-style sidebar dropdown**, **Tiptap v2 (ProseMirror)**, a **unified accessible staging Decoration state machine**, **canvas-native `docwriter` Story Bible generation**, **3-mode inline context engine with a 3-Layer Flow Stack**, **Argon2id/OS-keychain Stronghold migration**, **LWW cloud sync**, and **opt-in Ollama lifecycle management**.

### 1. Canonical Storage: Local SQLite (`writr.db`) + Automatic Snapshots + Export
- **Single source of truth**: `writr.db` is the sole canonical store for books, pages, and Story Bible docs. Opened with `PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;`. Versioned SQL migrations live in `writr/src-tauri/migrations/`.
  - `books(id, title, position, created_at, updated_at)`
  - `pages(id, book_id FK, title, content, summary, flow_bullets, flow_updated_at_word, position, created_at, updated_at)`
  - `story_docs(id, book_id FK, doc_type, kind, title, aliases, card, content, position, created_at, updated_at)`
- **Indexes**: B-tree indexes on `pages(book_id, position)` and `story_docs(book_id, kind, doc_type)`.
- **Backup, integrity, and restore**:
  - Run `PRAGMA integrity_check` on DB open; if corrupted, prompt restore from latest verified snapshot.
  - Create automatic rotating snapshots (`VACUUM INTO` to `{app_data_dir}/backups/`, retaining last 5) on app launch (once per 24h) and before every schema migration.
  - Provide 1-click **Backup / Restore Snapshot** and **Export Book (.md / .txt)** in Settings and Binder.
- **Hierarchical folder-style UI & stable routes**: Sidebar renders `Drafts` -> expandable book dropdowns -> page rows (strict 1-level book -> pages) and `Story Bible` -> doc rows. Dynamic route `/workspace/:bookId/:pageId` stays stable across inline title renames.
- **Never `Stronghold` or `plugin-store` for prose**: Stronghold holds secrets only; `plugin-store` holds small app preferences and sync metadata only.

### 2. Workspace UX, Accessible Staging Protocol, and Story Bible Generation
- **Layout**: Quiet 2-pane default inside `DashboardLayout` (collapsible left binder querying `books`, `pages`, `story_docs` from SQLite; centered 68ch Tiptap canvas using `writr/DESIGN.md` tokens and Space Grotesk).
- **Unified staging state machine (`agentStagePlugin`)**: Ghost-continue, selection inline diff, and Story Bible generation share one ProseMirror Decoration state `{ from, to, streamedText }`:
  - `from === to`: renders `streamedText` as inline ghost text at cursor (`Tab` or `Cmd+Enter` commits one undoable transaction; `Esc` discards).
  - `from < to`: renders `from..to` with strikethrough + `<del>`/deletion semantics and streams `streamedText` inline with `+` insertion styling and `[Accept]` `[Reject]` `[Retry]` controls.
- **Accessibility (WCAG 2.2 / `AGENTS.md`)**:
  - Non-color-only diff cues: strikethrough + `Removed:`/`Added:` `aria-label` or visual prefix markers alongside semantic diff tokens.
  - Full keyboard flow: `Cmd/Ctrl+K` opens command bar, `Tab`/`Cmd+Enter` accepts, `Esc` rejects and restores editor focus, arrow/tab traversal reaches `[Accept]`, `[Reject]`, `[Retry]` with visible `:focus-visible` rings and `>= 44x44px` hit targets.
  - `aria-live="polite"` status region announces stream start, completion, and errors; honor `prefers-reduced-motion`.
- **Story Bible generation (`docwriter`)**:
  - `+ New Story Doc` dialog lists all 12 types from `prompts/data/doc_types.toon`.
  - User enters title + brief (or "Extract from active chapter"). App inserts a `story_docs` row in SQLite, opens `/workspace/:bookId/bible/:docId`, injects only that single TOON row (+60 tokens) into `prompts/agents/docwriter.md`, and streams Markdown + <= 80-token `card` summary directly into Tiptap via `agentStagePlugin` (`from === to`).

### 3. Context Engineering (3 Inline Modes + 3-Layer Flow Stack)
Context assembly reads directly from SQLite (`pages` + `story_docs`) so 4k local models never overflow:

| Inline Mode | Injected Context | Excluded | 4k / 8k Input Cap |
|---|---|---|---|
| **Micro Line-Edit** (`Tighten`, `Fix`, <= 150 words) | Static prefix + `style_guide` card (<= 80 tok) + selection + 1 sentence before/after | No Story Bible, no flow stack, no chat | ~1,200 / 1,500 tok |
| **Scene Rewrite** (`Rewrite`, `Expand`) | Static prefix + `style_guide` card + **3-Layer Flow Stack** + **auto-matched Canon Cards** + cursor ± 2 paragraphs + 1 paragraph after + `@doc` pins | No full chapter, no unmatched bible docs | ~2,400 / 3,700 tok |
| **Cursor Continue** (`/continue`, ghost draft) | Static prefix + `style_guide` card + **3-Layer Flow Stack** + **auto-matched Canon Cards** + last 600–1,000 tok before cursor (+ 150-tok suffix if mid-chapter) + `@doc` pins | No full chapter, no chat history | ~2,800 / 4,800 tok |

- **3-Layer Flow Stack (+180 tokens max)**:
  1. `prev_summary` (<= 60 tokens): Read from previous `pages.summary` row (ordered by `position`).
  2. `chapter_flow` (<= 120 tokens): Read from current `pages.flow_bullets` column. Updates lazily on page switch, every +500 net new words, or manual refresh (`max_tokens: 150`), never on keystroke. Writers can edit bullets directly.
  3. **Zero-LLM instant fallback**: If `flow_bullets` is empty, `AnchorExtractor` pulls headings + opening sentence + first sentence of every 3rd paragraph above cursor (<= 120 tokens).
- **Zero-vector Canon Card matching (v1.0)**: Scans local window for case-insensitive matches against `story_docs.title` and `story_docs.aliases` for the active `book_id`, injecting each matched row's <= 80-token `card` into `<docs>` at 0 ms latency.
- **Overflow drop priority**: Never drop static prefix, user instruction, or selection. Trim: (1) outer surrounding paragraphs -> (2) unpinned Canon Cards outside selection -> (3) pinned `@doc` excerpts.
- **Pre-flight selection guard**: Block locally if selection exceeds 60% of the active tier's input budget.
- **Cache-friendly static prefix**: Exact byte order `core.md` -> `[tier/local.md]` -> `agent.md` -> `[TOON row]` -> `<ctx>` (`YYYY-MM-DD` only) -> `<style>` -> `<flow>` -> `<docs>` -> `<window>` -> instruction. Pass `keep_alive: "10m"` to Ollama.

### 4. Security, Secret Handling, and Sync (Supabase Free + Vercel Hobby)
- **Stronghold KDF migration**:
  - Replace `DefaultHasher` key derivation in `writr/src-tauri/src/lib.rs` with a random 32-byte master key stored in the OS credential manager (`keyring` crate), or Argon2id-derived key.
  - On first boot after upgrade: if legacy `vault.hold` exists, unlock once with legacy key, copy `refresh_token` and BYOK keys into memory, write new vault, verify read-back, then delete legacy vault. Never log secrets; never store BYOK keys in `localStorage`, `settings.json`, or Supabase.
- **Supabase RLS & Sync conflict resolution**:
  - Supabase Free (< 10 KB/user) stores only Auth, `profiles(id, author_name, avatar_url, updated_at)`, and `user_settings(user_id, key, value, updated_at)`.
  - RLS policies: `anon` denied; `authenticated` restricted to `(select auth.uid()) = id` / `(select auth.uid()) = user_id` for SELECT/INSERT/UPDATE. Raw BYOK keys are schema-rejected from `user_settings`.
  - Conflict resolution: **Last-Write-Wins (LWW)** per row using UTC `updated_at` timestamp. Local edits mark `sync_pending = true` in `plugin-store`; on reconnect/sign-in, newer `updated_at` wins and an optional non-blocking toast notifies if cloud overwrote local.
- **Direct desktop inference & opt-in Ollama management**:
  - Ollama (`127.0.0.1:11434/api/chat`) and BYOK cloud providers stream directly via `tauri-plugin-http`.
  - **Opt-in & reversible Ollama launcher (`writr/src-tauri/src/ollama.rs`)**: Disabled by default until user enables "Auto-manage local Ollama" in Setup/Settings. When enabled and `127.0.0.1:11434` is offline, Writr spawns `ollama serve` with `OLLAMA_FLASH_ATTENTION=1` and `OLLAMA_KV_CACHE_TYPE=q8_0` and surfaces clear status (`Managed by Writr`, `External Daemon`, `CPU Spill Detected`, `Offline`). Any `optimize_and_restart_ollama` action requires explicit user click and has a 1-click **Revert Ollama Settings** action.

## Consequences

### Positive

- **POS-001**: Single canonical SQLite store (`writr.db`) eliminates filesystem sync drift, broken rename routes, and Windows filename errors while rotating snapshots + `integrity_check` protect against corruption.
- **POS-002**: Writers generate and edit all 12 Story Bible doc types inside the same accessible Tiptap canvas with zero extra drawer bloat.
- **POS-003**: 3-Layer Flow Stack + 80-token Canon Cards deliver canon accuracy and chapter continuity inside a 4,096-token local window.
- **POS-004**: Stronghold KDF migration + strict Supabase RLS protect user credentials while keeping Supabase Free and Vercel Hobby at $0.

### Negative

- **NEG-001**: Exact `title`/`aliases` matching misses unnamed lore concepts until v1.1 adds `sqlite-vec` semantic indexing over `pages` and `story_docs`.
- **NEG-002**: Lazy `flow_bullets` updates can lag up to ~500 words behind rapid drafting unless refreshed manually (mitigated by zero-LLM fallback).
- **NEG-003**: Direct desktop BYOK adapters require shipping provider API updates via `@tauri-apps/plugin-updater`.

## Alternatives Considered

### Raw OS Folders and `.md` Files as Canonical Storage

- **ALT-001**: **Description**: Store every book and chapter as loose OS directories and `.md`/`.txt` files on disk.
- **ALT-002**: **Rejection Reason**: External move/delete drift, broken routes on rename, and Windows filename bans (`:`, `?`). On-demand `.md`/`.txt` Export + SQLite snapshots provide portability without filesystem fragility.

### Separate Right-Hand Story Bible Chat Drawer in v1.0

- **ALT-003**: **Description**: Build a multi-turn chat sidebar to draft Story Bible docs and copy them into pages.
- **ALT-004**: **Rejection Reason**: Duplicates editor UI, adds 2+ days of scope, and burns context tokens on chat history.

### Full-Chapter Injection for Inline Continuity

- **ALT-005**: **Description**: Send the entire chapter above the cursor on every `Cmd+K` edit.
- **ALT-006**: **Rejection Reason**: Overflows 4,096-token local windows and multiplies cloud input cost 5x to 10x compared with the 180-token 3-Layer Flow Stack.

## Implementation Notes

- **IMP-001**: Migrate `writr/src-tauri/src/drafts.rs` one-time: if existing `{app_data_dir}/drafts/*` folders exist on first SQLite launch, import them into `books` + `pages` inside one transaction, then archive the folder (do not delete until verified).
- **IMP-002**: Install only MIT core Tiptap packages (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-placeholder`, `@tiptap/pm`).
- **IMP-003**: Validate all SQLite row shapes, LLM SSE chunks, and profile/settings sync payloads with Valibot at every boundary.
- **IMP-004**: Pass explicit `num_ctx` (`4096` for <= 8 GB VRAM/CPU, `8192` for 8–12 GB with `q8_0`, `16384` for 16 GB+), `num_predict`, and `keep_alive: "10m"` on every Ollama `/api/chat` request.

## References

- **REF-001**: `plan/architecture-workspace-v1.md` (Locked 8-day v1.0 + v1.1 implementation plan)
- **REF-002**: `writr/src-tauri/src/lib.rs` (Stronghold KDF migration target)
- **REF-003**: `prompts/README.md`, `prompts/agents/docwriter.md`, `prompts/data/doc_types.toon`
- **REF-004**: `writr/DESIGN.md` and `writr/src/global.css` (Warm paper design tokens and Space Grotesk)
