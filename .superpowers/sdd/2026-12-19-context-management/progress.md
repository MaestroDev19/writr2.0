# SDD ledger — plan: docs/superpowers/plans/2026-12-19-context-management-task0-findings.md

- Ruling: Driver & ID reconciliation — Use live `rusqlite` 0.32 + `crate::db::DbPool` + UUID `TEXT` primary keys instead of draft `sqlx::SqlitePool` + `i64` IDs — Zero extra crate deps, matches `0001_init.sql` and `0002_fts_temporal_chunks_notes.sql`.
- Ruling: Vector mechanism — Lexical FTS5 + structured SQL only for now (user confirmed A1).
- Ruling: Queue vs direct coalescing — Direct `replace_document_chunks` behind Tauri-managed `CoalescingReindexer` (`app.manage`), bypassing unused `index_jobs` (user confirmed A2).
- Ruling: Chunk retirement — SCD-2 supersede (`is_current = 0, superseded_at = now`) on `rag_chunks` + atomic staleness propagation to linked `notes` in one `DbPool::with_tx` transaction (user confirmed A3).
- Task 0: complete (audit + formal postconditions written to `docs/superpowers/plans/2026-12-19-context-management-task0-findings.md`).
- Task 1: complete (insert_chunk_typed + search_current_chunks_fts; doc_type already NOT NULL in 0001, no DEFAULT 'chapter' needed since inserts pass doc_type explicitly).
- Task 2: complete (get_by_doc_type; LIKE-escaped entity_match over section_title/content).
- Ruling: fix-list #1 notes/chunks FK — soft supersede (A3) never deletes chunk rows, so notes.chunk_id FK (ON DELETE SET NULL, already in 0002) never fires on replace. No notes.source_id column; join via chunk. Cost if wrong: hard-purging old versions later orphans notes (chunk_id NULL).
- Ruling: fix-list #2 versioning — soft supersede. 0002 already has version/is_current/valid_from/superseded_at.
- Ruling: fix-list #3 character_name — no column. Entity filter = LIKE on section_title/content.
- Ruling: fix-list #4 re-distillation — no worker. replace report returns stale_note_ids; caller re-distills by direct call later. Cost: nothing auto re-distills yet.
- Ruling: fix-list #5 — CoalescingReindexer = per-key mutex + generation counter. Waiters whose generation is no longer latest return Superseded (latest wins).
- Ruling: fix-list #6 — no T6 exists; skipped.
- Ruling: FTS stale tokens — triggers unchanged: superseded rows stay in FTS (keeps integrity-check valid); search filters is_current=1. Cost: FTS index grows with history until a retention purge exists.
- Ruling: identical re-save (same chunk hashes) is a no-op (no version bump, notes stay current). Autosave fires often; bumping version would stale notes for nothing.
