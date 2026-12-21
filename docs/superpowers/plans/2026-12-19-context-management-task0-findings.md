# Context Management & Staleness Handling: Task 0 Audit & Reconciliation Findings

**Date:** 2026-12-21  
**Status:** Task 0 Complete — Reconciliations surfaced before Tasks 1–7 implementation

---

## 1. Schema & Database Driver Findings (Task 0 Step 1)

- **Schema files:**
  - `writr/src-tauri/migrations/0001_init.sql` (version `1`)
  - `writr/src-tauri/migrations/0002_fts_temporal_chunks_notes.sql` (version `2`)
  - Runner & pooled WAL store: `writr/src-tauri/src/db/{schema.rs, pool.rs, config.rs, error.rs, types.rs}`
- **Driver mismatch with draft plan snippets:**
  - The pasted plan snippets reference `sqlx::SqlitePool`, `anyhow::Result`, and `i64` autoincrement primary keys.
  - The live Rust backend uses **`rusqlite` (`0.32`, `bundled`)** wrapped in **`crate::db::DbPool`** (`DbSessionManager` registered via `.manage(...)` in `writr/src-tauri/src/lib.rs`), typed `DbPoolError`, strict Clippy lints (`unwrap_used = "deny"`, `expect_used = "deny"`, `panic = "deny"`), and **UUID `TEXT` primary keys** (`rag_chunks.rowid INTEGER PRIMARY KEY` + `rag_chunks.id TEXT NOT NULL UNIQUE`).
- **Already implemented in `0001_init.sql` + `0002_fts_temporal_chunks_notes.sql`:**
  1. `rag_chunks` table with exact columns:
     `rowid`, `id`, `owner_id`, `source_type` (`'draft' | 'story_doc' | 'library'`), `source_id`, `book_id`, `kind` (`'canon' | 'craft'`), `doc_type` (`TEXT NOT NULL`), `chunk_level` (`'detail' | 'summary'`), `section_index`, `section_title`, `chunk_index`, `content`, `content_hash`, `token_count`, `version` (`>= 1`), `is_current` (`0 | 1`), `valid_from`, `superseded_at`, `updated_at`.
  2. `idx_rag_chunks_doc_type ON rag_chunks(doc_type, owner_id, is_current)` and partial unique index `idx_rag_chunks_current_slot` (`WHERE is_current = 1`).
  3. `rag_chunks_fts` virtual table (`content='rag_chunks', content_rowid='rowid'`) + all three external-content `AFTER` sync triggers (`rag_chunks_fts_ai`, `rag_chunks_fts_ad`, `rag_chunks_fts_au` with `'delete'` + `old.content`).
  4. `notes` table with `id TEXT PRIMARY KEY`, `owner_id`, `book_id`, `chunk_id TEXT REFERENCES rag_chunks(id) ON DELETE SET NULL`, `kind`, `source`, `content`, `version`, `is_current`, `valid_from`, `superseded_at`, `created_at`, `updated_at`, and indexes `idx_notes_owner_current`, `idx_notes_book_id`, `idx_notes_chunk_id`.

---

## 2. Vector Mechanism & `index_jobs` Audit ("Must Reconcile" Items)

- **Vector store status:**
  - `rag_chunks_vec`, `rag_centroids`, `cluster_id`, and `sqlite-vec` were removed from `0001_init.sql`, `schema.rs`, and `Cargo.toml` in the current working tree diff.
  - Neither `embedding BLOB` nor `tract` exists in `0001_init.sql`, `0002_fts_temporal_chunks_notes.sql`, or `writr/src-tauri/Cargo.toml`.
  - Current retrieval foundation is SQLite FTS5 (`rag_chunks_fts`) + relational metadata filtering on `rag_chunks`.
- **`index_jobs` status:**
  - `CREATE TABLE IF NOT EXISTS index_jobs (...)` **does exist** in `writr/src-tauri/migrations/0001_init.sql` (lines 104–115) with `idx_index_jobs_active`.
  - **Zero code** in `writr/src-tauri/src/` or `writr/src/` reads, writes, or polls `index_jobs`.
- **Prerequisite retrieval module check (`2026-12-17-lexical-retrieval-stack.md`):**
  - `writr/src-tauri/src/` currently contains only `lib.rs`, `main.rs`, `web_fetch.rs`, `window_chrome.rs`, and `db/`.
  - Neither `src-tauri/src/retrieval/` (`insert_chunk`, `quick_search`) nor `src-tauri/src/notes/` exists yet.

---

## 3. Save-Trigger Pipeline, Debounce & Document Identity (Task 0 Steps 2–4)

- **Chapter save pipeline (Step 2):**
  - No `save_chapter`, `on_save`, or `save_document` function exists in `writr/src-tauri/` or `writr/src/`.
  - `writr/src/components/canvas.tsx` (33 lines) is currently a read-only display component (`DraftDocument { bookId, pageId, title, content }`), and `writr/src/lib/manuscript-store.ts` holds chapters in memory (`Page`).
- **Existing debounce utility (Step 3):**
  - None found across `writr/src/` (`grep` for `debounce` / `useDebounce` returned 0 matches). Task 5 must add a pure timer-based trailing debounce utility (no `useEffect`, compliant with `lint/no-use-effect.grit`).
- **Document identity (Step 4):**
  - Chapters are `Page` records identified by UUID `id: string` (`pageId`), scoped under `bookId: string` and `ownerId: string`.
  - In `rag_chunks`, a chapter maps to `(owner_id, source_type = 'draft', source_id = page.id)`. Story Bible docs map to `(owner_id, source_type = 'story_doc', source_id = storyDoc.id, doc_type = storyDoc.docType)`. Library items map to `(owner_id, source_type = 'library', source_id = entry.id)`.

---

## 4. Formal Specifications (AGENTS.md Proof-Driven Preconditions, Postconditions & Invariants)

1. **`structured_filter` (`get_chunks_by_doc_type`)**
   - **Preconditions:** `owner_id` non-empty; `doc_type` non-empty; optional `book_id` and entity/title filter substring.
   - **Postconditions:** Every returned `RagChunk` satisfies `chunk.owner_id == owner_id && chunk.doc_type == doc_type && chunk.is_current == true` (plus `book_id` and case-insensitive substring predicate when supplied), ordered deterministically by `(source_id, section_index, chunk_index)`, bypassing FTS5 BM25 ranking.
2. **`notes` Staleness Propagation & Lineage**
   - **Preconditions:** `note.chunk_id == Some(c.id)` where `c.is_current == true` at creation time.
   - **Invariant:** For every row in `notes` and `rag_chunks`, `(is_current == true && superseded_at.is_none()) || (is_current == false && superseded_at.is_some())`.
   - **Postconditions on chunk replacement:** Whenever chunk `c` is superseded (`c.is_current -> false`, `c.superseded_at -> Some(ts)`), every note referencing `c.id` with `is_current == true` transitions atomically in the same transaction to `is_current = false, superseded_at = Some(ts)`, and `current_notes_for_source(owner_id, source_type, source_id)` returns zero notes pointing to superseded chunks.
3. **Transactional `replace_document_chunks` + `CoalescingReindexer`**
   - **Preconditions:** Valid `(owner_id, source_type, source_id)` and ordered slice of replacement chunk payloads.
   - **Invariants:**
     - At most one active (`is_current = 1`) chunk exists per `(owner_id, source_type, source_id, chunk_level, chunk_index)`.
     - `rag_chunks_fts` passes FTS5 `'integrity-check'` before and after every transaction.
     - Single-flight per `(owner_id, source_type, source_id)`: concurrent calls serialize on a shared `Arc<Mutex<()>>` inside Tauri-managed `CoalescingReindexer`; if N calls queue behind an in-flight run, the latest generation wins and intermediate stale payloads are skipped (coalesced) rather than written and immediately overwritten.
   - **Postconditions:** After `replace_document_chunks` commits at version `v_next = max(prev_version) + 1`, active chunks for `(owner_id, source_type, source_id)` equal the exact replacement slice with `version == v_next && is_current == true`, all prior active chunks for that document have `is_current == false && superseded_at == Some(ts)` (or are deleted if hard-delete is chosen), and all notes attached to those superseded chunks have `is_current == false`.
