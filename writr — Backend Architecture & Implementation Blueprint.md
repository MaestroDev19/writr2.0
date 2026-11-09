# Writr Database v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the desktop and cloud stores one shared model (`documents` + `chunks`, each tagged `canon` or `craft`), remove the desktop's multi-tenant machinery, and cut cloud cost and schema churn.

**Architecture:** Same logical schema on both sides, different physical storage. Desktop: one SQLite file per signed-in user, FTS5 + sqlite-vec, vectors stored once in `vec0` with `kind` as a metadata column. Cloud: Postgres + pgvector, `owner_id`/`kind` denormalized onto `chunks` for RLS and prefiltering, one `match_chunks` RPC for hybrid search, per-agent settings rows instead of per-agent columns. Embeddings never cross between the two stores (different models).

**Tech Stack:** Rust (rusqlite 0.32, sqlite-vec 0.1.6), Tauri 2, Supabase Postgres + pgvector ≥ 0.8, FastAPI, React.

**Delivered, tested artifacts this plan uses:**

| File | Status |
| :--- | :--- |
| `deliverables/db.rs` | Desktop v2 store. 10/10 tests pass against real sqlite-vec. |
| `deliverables/20261103_cloud_v2.sql` | Cloud migration. Passes on Postgres 16 with a pgvector stand-in. **Not yet run against real pgvector.** |
| `deliverables/20261103_cloud_v2_rls.sql` | Cloud RLS + grants. All assertions in `cloud_v2_rls_checks.sql` pass; a deliberately broken policy makes them fail. |
| `deliverables/cloud_v2_test_prelude.sql` | Legacy schema + seed + Supabase-style roles (`anon`, `authenticated`, `service_role`) and `auth.uid()`. |
| `deliverables/cloud_v2_checks.sql` | Data/behaviour assertions for the schema migration. |
| `deliverables/cloud_v2_rls_checks.sql` | Access assertions per role. Raises an error on the first failure. |
| Phase 2 migration (Task 13 Step 1, inline below) | Passes on Postgres 16 with a **pgmq stand-in**. All 10 checks in `queue_checks.sql` pass; five deliberately broken variants each fail the check meant for them. **Not yet run against real pgmq.** |
| `deliverables/queue_test_prelude.sql` | v1-like `background_jobs`, Supabase-style roles, pg_cron stub, and a minimal pgmq stand-in (`create`, `send`, `read`, `archive`, `set_vt`). |
| `deliverables/queue_checks.sql` | Enqueue / claim / retry / dead-letter / redrive / crash-loop / grant assertions. |
| Phase 3 (D9–D11, Tasks 17–24) | Design and procedure only. **No code, nothing tested.** All performance figures are estimates until Tasks 18 and 23 measure them. |

---

## Change log

### 2026-11-04 (later): desktop-first; cloud reduced to optional backup

- **Decision:** Writr ships as a desktop app only (D12). No web app for now. Sign-in and a cloud copy of the author's work come in a later update, as **backup and restore**, not a second app (Phase 4).
- **Shelved, not deleted:** the Greenfield cloud path (G0–G4), Tasks 6–10, Phase 2 (pgmq) and the web parts of Phase 3 (Tasks 19, 20, web half of 24). They stay in this file as reference if a web app is ever built. Each carries a "Shelved" banner.
- **Active now:** desktop Tasks 1–5, Phase 3 desktop track (Tasks 17, 18, 21–23), the new Task 25 (design-now constraints for future backup), and the LLM access work in D13.
- **Supabase today:** not needed by the app. Pause the drain cron (G0 Step 2) so it stops erroring. You can leave the empty project as it is.

### 2026-11-04: cloud tables dropped; cloud path is now greenfield

- **What happened:** Every app table in Supabase except `profiles` was dropped. They held test data only, so nothing needs restoring.
- **Effect:** The rename-and-copy approach in `deliverables/20261103_cloud_v2.sql` can no longer run: the source tables are gone. The cloud schema is now created from scratch (**Task G1**). The RLS migration (`20261103_cloud_v2_rls.sql`) still applies unchanged, because it targets the v2 table names.
- **Tasks changed:**

| Task | Status after this change |
| :--- | :--- |
| Task 0 Steps 2–4 | **Dropped.** No legacy tables to inspect. Step 1 (backup) is still worth doing for `profiles`. |
| Task 6 | **Replaced by G1 + G2.** |
| Task 6b | Unchanged. Run it after G1; Step 3 needs two test users you create yourself. |
| Task 7 Step 1 | Simplified: no renames to chase in the database. Code still needs the new names. |
| Task 10 | **Simplified (G4).** No one-week soak for old tables; no `user_settings` / `embedding_status` drop step. |
| Phase 2 | **Can be folded into G1** (see D8 amendment). Task 12 Steps 1 and 16 Step 3 (backfill) are dropped. |
| Task 19 | **Dropped.** The column is created as `halfvec(768)` from the start. |
| Desktop (Tasks 1–5, 17–18, 21–23) | Unchanged. The desktop store was not affected. |

- **Not verified:** whether `drop ... cascade` also removed functions, triggers or cron jobs that referenced the dropped tables. G0 checks this.

---

## Decisions (ADR summary)

### D1. Desktop isolation by file, not by row

- **Context:** v1 puts every user in one SQLite file and enforces ownership with `owner_id`, a partition key and four triggers.
- **Decision:** One file per user at `{app_data_dir}/users/{supabase_user_id}/writr.db`. No `owner_id`, no ownership triggers, no `profiles` table.
- **Why:** Row filters in a local file are not security. Anyone with the OS account can open the file with any SQLite client. Separate files give the same UX isolation with less code, and deleting a user is deleting a folder.
- **Trade-off:** Real protection on a shared OS account needs OS user accounts or encryption at rest (SQLCipher). Out of scope here.
- **Amended by D12:** there is no sign-in in the first release, so folders are keyed by a **local profile id** (a UUID created on first launch), not the Supabase user id. When sign-in arrives (Phase 4), the account id is stored in that profile's `meta` and linked to the profile. The folder is never renamed.

### D2. `kind` column, not separate canon/craft tables

- **Decision:** `documents.kind IN ('canon','craft')`, copied to `chunks.kind` (cloud) and to the `vec0` metadata column (desktop).
- **Why:** Canon and craft share the whole pipeline (ingest, chunk, embed, search). Two table sets would double it. A metadata column in `vec0` is filtered during KNN, so a canon-only query still returns k results.
- **Not decided here:** Structured canon facts (entity / attribute / value, proposed vs accepted by the author) for the Story Bible agent. That is a separate table and a separate plan.

### D3. Vectors stored once on desktop

- **Decision:** Drop the `embedding BLOB` from `chunks`. `chunks_vec` is the only copy.
- **Why:** v1 stored each 768-dim float vector twice (≈3 KB per chunk wasted). Re-embedding uses chunk text, not the old BLOB.

### D4. No HNSW index in the cloud yet

- **Decision:** B-tree `(owner_id, kind)` + exact cosine distance over the owner's rows.
- **Why:** Every query filters to one owner. A global HNSW index post-filters and can return fewer rows than the limit. Per-user corpora are small, so the prefiltered exact scan is cheaper and has perfect recall.
- **Revisit when:** One owner passes roughly 50k chunks, or `match_chunks` p95 passes ~150 ms. Then add HNSW with `hnsw.iterative_scan = relaxed_order` (Task 11).

### D5. Settings as rows per agent

- **Decision:** `agent_settings(user_id, agent, model, system_prompt, temperature, top_p, max_tokens, context_chunks, extra jsonb)`, primary key `(user_id, agent)`.
- **Why:** v1 has 12 columns for 2 agents; the desktop already has 5 agents. The model allowlist moves from a CHECK constraint to backend config, so a new Gemini release is a config change, not a migration. Provider-specific knobs (penalties) go in `extra`.

### D6. Embedding model pinned per store

- **Decision:** Desktop stores `meta.embed_model` and refuses to open if the app's model differs. Cloud stores `documents.embed_model`.
- **Why:** `nomic-embed-text` and `gemini-embedding-2` are both 768-dim but different vector spaces. Mixing them silently ruins retrieval. Any future sync between stores must sync text and re-embed.
- **Amended by D9 (Phase 3):** the pin becomes a full *embedding profile* (model, dimensions, normalisation, storage type, query/document prefixes), not just a model name. The desktop target moves to 1536 dimensions, which `nomic-embed-text` cannot produce.

### D7. RLS: read-own for clients, writes mostly backend-only

- **Context:** v1 had no visible RLS design. `user_settings` and `background_jobs` showed no policies in the material provided, and renamed tables would keep whatever policies they had.
- **Decision:** Least privilege per role, enforced by two layers. GRANTs decide which operations and columns a role may touch. Policies decide which rows.

| Table | `anon` | `authenticated` (own rows only) | `service_role` |
| :--- | :--- | :--- | :--- |
| `profiles` | none | SELECT; UPDATE `author_name`, `avatar_url` | all |
| `documents` | none | SELECT; UPDATE `title`, `kind` | all |
| `chunks` | none | SELECT | all |
| `agent_settings` | none | SELECT, INSERT, UPDATE, DELETE | all |
| `background_jobs` | none | SELECT (status polling) | all |
| `match_chunks()` | no EXECUTE | EXECUTE (RLS still applies inside) | EXECUTE |
| `has_claimable_jobs()` | no EXECUTE | no EXECUTE | EXECUTE |
| `pgmq` schema, `jobs_*()` (D8) | none | none | EXECUTE on `jobs_*()` only |

- **Why:** Ingest writes documents, chunks and jobs together. Only the backend can keep them consistent, so clients get no INSERT or DELETE on those tables. Column grants stop a client changing `owner_id` even on its own row.
- **Consequence 1:** `documents_propagate_kind` runs as `SECURITY DEFINER`. A client may change `documents.kind` but has no UPDATE right on `chunks`. As invoker, RLS would update 0 chunk rows with no error, and kinds would drift.
- **Consequence 2:** `service_role` bypasses RLS. Every backend query with the secret key must filter by the verified JWT `sub`, or by `background_jobs.owner_id` in the worker. Task 7 makes the backend use the user's JWT for reads, so RLS also guards those.
- **Rule:** every policy uses `(select auth.uid())`, not bare `auth.uid()`, so Postgres evaluates it once per statement instead of once per row.

### D8. Job delivery through Supabase Queues (pgmq); `background_jobs` stays as the status record

- **Context:** v1 queues work as rows in `background_jobs`. A `pg_cron` job calls the Vercel `/internal/drain-jobs` endpoint every minute through `pg_net`. The v1 claim logic (locking, retries, stuck-job recovery) was not in the material provided, so its exact behaviour is unknown.
- **Decision:** Split the two jobs a single table does today.
  - **Delivery** moves to a pgmq queue named `jobs`. A message holds only `{"job_id": <uuid>}`.
  - **Status** stays in `background_jobs` (`status`, `attempts`, `last_error`, `owner_id`, `type`, `payload`). Clients keep polling it under the D7 grants.
  - A second queue, `jobs_dlq`, holds messages that failed too many times.
- **Why pgmq:**
  - The queue tables live in the same database, so the backend can insert the job row and send the message in one transaction. The job row and the message can't drift apart.
  - A worker crash needs no special recovery code. pgmq hides a read message for a visibility timeout (`vt`); if the worker never deletes or archives it, the message becomes readable again.
  - Each message carries `read_ct`, which gives a retry counter without extra columns.
  - Archive tables (`pgmq.a_jobs`) keep a log of finished messages, and the Supabase dashboard can inspect queues.
- **Why keep `background_jobs`:** pgmq tables are not built for client-facing status. Exposing them means turning on `pgmq_public` and writing RLS on `pgmq.q_*` tables. A plain status table already has D7 policies and is simpler to reason about.
- **Delivery guarantee:** pgmq promises a single consumer only *within* the visibility timeout. If a job runs longer than `vt`, a second worker can read the same message. Every handler must therefore be idempotent (see Task 14).
- **Exposure:** `pgmq_public` stays **off**. No client role gets any right on the `pgmq` schema. All queue access goes through `public.jobs_*` wrapper functions that only `service_role` can execute. This keeps the backend on supabase-py RPC calls and avoids a second (direct Postgres) connection path.
- **Not solved by this:** pickup latency. Messages are still drained by a cron that fires once a minute, so a new job can wait up to ~60 s. Lower latency needs a long-running worker (see Open question 6). pgmq makes that switch easy later because `read_with_poll` already supports long-polling.
- **Amended 2026-11-04 (greenfield):** The original reason to delay Phase 2 no longer holds. That reason was not to stack the queue change on a risky table-rename window. Now there are no live tables and no data.
  - **Recommendation:** create the queues in G1 and build the worker on pgmq from day one. That avoids a second migration and the Task 16 backfill.
  - **Cost:** the first deploy now carries two untested pieces at once: the schema on real pgvector and the queue functions on real pgmq. G2 tests both on a branch before anything ships.
  - **If you prefer one change at a time,** keep Phase 2 as written, minus Task 16 Step 3.

### D9. Embedding profiles: web 768 `halfvec`, desktop 1536

- **Context:** The request is 768 dimensions stored as `halfvec` on the web (Supabase), and 1536 dimensions on desktop. Today both sides are 768 (D6).
- **Decision:** Each store has one embedding profile, written into the store and checked on every open or connect.

| Field | Web (Supabase) | Desktop |
| :--- | :--- | :--- |
| Model | `gemini-embedding-2` | **Not chosen.** Picked by Task 18. Candidates below. |
| Dimensions | 768 (`output_dimensionality`) | 1536 |
| Normalisation | Done by the API for truncated sizes (Google docs). The backend still checks the vector norm ≈ 1 on ingest. | Always L2-normalise after truncation. Never assume the runtime does it. |
| Stored as | `halfvec(768)`, 2 bytes per dimension | `float[1536]` in `vec0` (4 bytes per dimension). Optional `int8` copy for fast pre-ranking (Task 23). |
| Distance | Cosine | Cosine |
| Query vs document | Text prefixes in the input (`gemini-embedding-2` takes no `task_type`; Google docs give `task: search result \| query:` for queries) | Whatever the chosen model's card says (for example Qwen3's instruction prefix on queries only) |

- **Why `halfvec` on the web:** It halves storage and the bytes read per scan compared with `vector`. For normalised text embeddings, the precision lost going from 32-bit to 16-bit floats is small next to the gap between models. This is [Likely], not measured; Task 18 measures it. `halfvec` also raises the HNSW index limit from 2,000 to 4,000 dimensions, so Task 11 stays possible.
- **The desktop 1536 has no obvious local model.** As of this plan:
  - No model in the Ollama embedding catalogue outputs 1536 natively.
  - `Qwen3-Embedding-0.6B` tops out at 1024, so it cannot be used.
  - `Qwen3-Embedding-4B` (native 2560) and `-8B` (native 4096) support Matryoshka truncation. Their model cards don't state the allowed range, so 1536 is plausible but unverified.
  - Ollama's `/api/embed` has a `dimensions` field, but its docs don't say which models honour it or how.
  - `gemini-embedding-2` at 1536 works, but it is a cloud API, which breaks offline desktop use.
- **Consequence:** Desktop retrieval quality is decided by the model, not the dimension count. A 1536-dim model is only worth it if Task 18 shows it beats the current 768-dim baseline on Writr's own documents. **Task 18 is a hard gate.** If no candidate beats the baseline by the agreed margin, the desktop stays at 768 and the rest of Phase 3 still applies.
- **Trade-off:** A 4B-parameter embedder is much heavier than `nomic-embed-text` (137M) to download, to hold in RAM, and per chunk at ingest. That cost lands on the author's laptop (Task 18 measures it).

### D10. Desktop store: stay on SQLite (FTS5 + sqlite-vec); do not move to a document DB now

- **Context:** The request allows "local SQLite or a local document DB". There are three realistic embedded options for a Rust/Tauri app.

| | SQLite + FTS5 + sqlite-vec (current) | LanceDB (embedded) | SurrealDB (embedded document DB) |
| :--- | :--- | :--- | :--- |
| Already built and tested | Yes, `db.rs`, 10/10 tests | No | No |
| Hybrid search | FTS5 BM25 + `vec0` KNN, fused with RRF in app code | Built-in FTS + vector, RRF reranker by default | BM25 + HNSW + `search::rrf()` in one query |
| Filter during vector search | `kind` metadata column, filtered during KNN | Prefilter is the default for `where` | Not documented in the sources checked |
| ANN index | Brute force in stable 0.1.9. DiskANN/IVF only in 0.1.10 alphas. | Yes (IVF family) | HNSW |
| Transactions across documents, chunks, vectors | Yes, one SQLite transaction | No multi-table ACID; document metadata would need a second store | Yes |
| Rust maturity | Mature (rusqlite); sqlite-vec is pre-1.0 | Rust SDK exists; hybrid-search docs show Python/TS only | Rust-native; v3.x; frequent major changes |
| One file per user (D1) | Yes | A directory of files | A directory (RocksDB/SurrealKV) |
| Licence | Public domain / MIT-Apache | Apache-2.0 | Not verified for this plan (check before any adoption) |

- **Decision:** Keep SQLite. Raise sqlite-vec from 0.1.6 to the latest stable (0.1.9 at the time of writing). Change the `vec0` dimension from 768 to 1536 through the re-embed migration in Task 21.
- **Why:**
  - Writr's per-user corpora are small: tens of books plus notes, not millions of chunks. Brute-force KNN gives exact recall, and at this size it is fast enough (see the storage table in Phase 3).
  - Ingest must write documents, chunks, FTS rows and vectors together. Only SQLite and SurrealDB give that in one transaction. LanceDB would split the store in two.
  - SurrealDB's main advantage is in-database RRF, about twenty lines of code we already have. That doesn't justify rewriting a tested store, taking on an unverified licence and adopting a new query language.
  - 0.1.7–0.1.9 fix `DELETE` space reclamation and a metadata-text `DELETE` bug, which matter for "move to craft" and document deletes.
- **Revisit when (any one):** one user passes ~100k chunks; desktop hybrid p95 passes ~200 ms on the reference laptop (Task 23); or sqlite-vec has had no stable release for 12 months. First fallback: sqlite-vec's ANN index once it is stable. Second: LanceDB for vectors only, with SQLite kept for documents.

### D12. Desktop-first; the cloud's only future job is backup and restore

- **Context:** Side project. Cost is the main constraint: hosting, and LLM free-tier limits. Scaling may come later. Sign-in and a cloud copy, to survive a lost or replaced device, are planned for a later update.
- **Decision:** Ship desktop only. The future cloud does three things: sign-in, store an encrypted backup of each author's **text and settings**, and restore it onto a new device. It does not search, embed or run agents.
- **Why:**
  - It removes about half the system: RLS on content tables, pgvector, `match_chunks`, the drain cron, the queue worker and the web front end.
  - Free tiers stay viable for longer, because the cloud stores small files rather than running compute.
  - Vercel Hobby is non-commercial only, so a hosted backend would have to move to a paid plan before charging anyone.
- **Backup, not sync:** one device is active at a time, and restore replaces that device's data. Real multi-device sync (edit on two machines, merge) needs conflict rules and a sync log. That is a separate, much bigger project; don't promise it.
- **What a backup contains:** documents, chunk text, `agent_settings` and the profile. **Not vectors.** The restoring device re-embeds from text with its own model, as D6 already requires. That keeps backups small (a novel is roughly 0.5–1 MB of text [Likely]) and independent of the embedding model.
- **Trade-off accepted:** no install-free web trial and no phone or tablet access. If Writr later needs a web trial, the shelved cloud phases are the starting point.

### D13. LLM access on desktop: user-supplied key or local model; no shared Writr key

- **Decision:** Each agent's `agent_settings.model` points to either a local Ollama model or a cloud provider using **the author's own API key**. The key is stored in the OS keychain, never in SQLite or in a backup.
- **Why:** A Writr-owned key makes every user's usage your bill, and it would have to be proxied through a server, which brings back hosting. Bring-your-own key costs you nothing. Local models cost nothing but need a capable machine.
- **Cost:** Setup friction for non-technical authors (getting a key). Design a first-run screen that offers "Use a free local model (needs N GB)" or "Paste a Gemini key", with a link to how to get one.
- **Revisit when:** you charge money. A paid tier can then include a proxied Writr key with per-user quotas; that needs a server and is out of scope here.

### D11. One hybrid-search contract, two implementations

- **Decision:** Web `match_chunks` and desktop `search` take and return the same shapes. Input: query text, query vector, optional `kind`, limit, RRF `k`. Output: chunk id, document id, kind, text, fused score, and the rank in each leg.
- **Shared parameters:** RRF with `k = 60`. Each leg fetches `limit × 4` candidates before fusion. Both legs apply the `kind` filter, not only the vector leg.
- **Why:** The agents' `search_project` / retrieval tools then behave the same on both platforms, and one eval set (Task 18) can score both stores.
- **Not shared:** vectors (D6), tokenisers. Postgres `tsvector` and SQLite FTS5 rank differently; the eval measures that gap rather than hiding it.

---

## File map

| Path | Change |
| :--- | :--- |
| `desktop/src-tauri/src/db.rs` | Replace with `deliverables/db.rs` |
| `desktop/src-tauri/src/lib.rs` (or wherever the DB is opened) | Open per-user path on sign-in; run one-time v1 import |
| `desktop/lib/agents/*` (`search_project` tool) | Add optional `kind` argument |
| `desktop/app/library/*` | Kind picker on upload; reclassify action |
| `supabase/migrations/20261103_cloud_v2.sql` | New, from `deliverables/` |
| `supabase/migrations/20261103_cloud_v2_rls.sql` | New, from `deliverables/` |
| `supabase/tests/rls_checks.sql` | New, from `deliverables/cloud_v2_rls_checks.sql` (adapt UUIDs) |
| `docs/supabase-schema.sql` | Regenerate after migration |
| `docs/supabase-drain-cron.sql` | Guard HTTP call with `has_claimable_jobs()` |
| `write-backend/services/*` (supabase, queue, embeddings) | Table renames, `kind`, `match_chunks` RPC |
| `write-backend/ai/tools*` | Retrieval tool takes `kind` |
| `write-backend/router/*settings*` + `core/config.py` | `agent_settings`; model allowlist in config |
| `write/src/pages/settings*`, `write/src/pages/dashboard*` | Settings per agent; kind picker on upload |
| `supabase/migrations/2026xxxx_queues.sql` | New (Phase 2): `jobs` + `jobs_dlq` queues, `jobs_*` wrapper functions, grants |
| `supabase/tests/queue_checks.sql` | New (Phase 2): enqueue / claim / retry / dead-letter / grant assertions |
| `write-backend/services/queue*` | Phase 2: enqueue and drain through `jobs_*` RPCs |
| `eval/retrieval/` (new) | Phase 3: query set, expected chunks, scoring script, results per model |
| `supabase/migrations/2026xxxx_halfvec.sql` | Phase 3, only if Task 19 finds the column is not already `halfvec(768)` |
| `write-backend/services/embeddings*` | Phase 3: `gemini-embedding-2` at 768, query/document prefixes, norm check |
| `desktop/src-tauri/src/db.rs`, embedder module | Phase 3: profile in `meta`, 1536-dim `vec0`, re-embed migration, hybrid fusion |

Exact backend/web file names were not in the material provided. Confirm them with `rg -n "reference_chunks|reference_documents|user_settings" write-backend write desktop` before Task 7.

---

## Greenfield cloud path (replaces Task 6, simplifies Tasks 0 and 10)

> **Shelved (D12).** Kept for a possible future web app. The only step to do now is G0 Step 2 (pause the drain cron). The future backup feature uses Phase 4, not this section.

Added 2026-11-04 after the cloud tables were dropped (see Change log). Run G0 → G4 in order. The desktop tasks below are unaffected.

### Task G0: Clean-up check (20 min)

- [ ] **Step 1: List what is left in `public`.** That means tables, views, functions, triggers, and policies on `profiles`. Expected: only `profiles` and its own objects. Any leftover v1 function that referenced a dropped table (old search RPCs, old trigger functions) is broken now; drop it so it can't be called.
- [ ] **Step 2: Check `cron.job`.** The once-a-minute drain job may now be failing on every run, if its function reads `background_jobs`. Pause it until G3 is done.
- [ ] **Step 3: Compare `profiles` to D7.** Its policies and grants survived the drop. Clients must have SELECT on their own row and UPDATE on `author_name` and `avatar_url` only. Any extra policy found here gets removed by the RLS migration in Task 6b; write down what it was first.
- [ ] **Step 4: Check that `profiles.id` references `auth.users(id)` with delete cascade.** If not, fix that in G1.
- [ ] **Step 5: Back up `profiles`** (Task 0 Step 1, limited to that table).

### Task G1: Create-from-scratch migration (2 h)

**Files:** `supabase/migrations/20261104_cloud_v2_create.sql`. This replaces `20261103_cloud_v2.sql` in `supabase/migrations/`. Keep the old file in `deliverables/` for reference only.

- [ ] **Step 1: Turn on extensions:** `vector` (pgvector, version recorded; ≥ 0.8 per Tech Stack), `pgmq` if folding in Phase 2, plus the existing `pg_cron` and `pg_net`.
- [ ] **Step 2: Create the tables to this spec.**

| Table | Columns | Keys and constraints |
| :--- | :--- | :--- |
| `documents` | `id` uuid, `owner_id` uuid, `title` text, `kind` text, `status` text, `embed_model` text, `embed_dims` int, `source` jsonb (file name, mime type, storage path), `error` text, `created_at`, `updated_at` | PK `id`. `owner_id` → `auth.users(id)` on delete cascade. `kind` in (`canon`, `craft`). `status` in (`pending`, `ready`, `failed`). `embed_dims` = 768. |
| `chunks` | `id` uuid, `document_id` uuid, `owner_id` uuid, `kind` text, `chunk_index` int, `content` text, `fts` tsvector generated from `content`, `embedding` `halfvec(768)`, `created_at` | PK `id`. `document_id` → `documents(id)` on delete cascade. Unique (`document_id`, `chunk_index`), which makes ingest idempotent (Task 14 Step 3). `owner_id` and `kind` are copied from the document. |
| `agent_settings` | `user_id` uuid, `agent` text, `model` text, `system_prompt` text, `temperature` real, `top_p` real, `max_tokens` int, `context_chunks` int, `extra` jsonb, `updated_at` | PK (`user_id`, `agent`). `user_id` → `auth.users(id)` on delete cascade. Range checks on temperature/top_p only. The model allowlist stays in backend config (D5). |
| `background_jobs` | `id` uuid, `owner_id` uuid, `type` text, `payload` jsonb, `status` text, `attempts` int, `last_error` text, `msg_id` bigint, `created_at`, `updated_at` | PK `id`. `owner_id` → `auth.users(id)` on delete cascade. `status` in (`queued`, `running`, `retrying`, `done`, `failed`). |

- [ ] **Step 3: Create indexes.**
  - `chunks (owner_id, kind)`: D4's prefilter.
  - `chunks` GIN on `fts`.
  - `chunks (document_id)`.
  - `documents (owner_id, kind)`.
  - `background_jobs (owner_id, created_at)`: status polling.
  - No HNSW (D4).
- [ ] **Step 4: Choose the text-search configuration now, while the table is empty.**
  - Changing a generated column later rewrites the table.
  - Default `simple`, so character and place names are not stemmed. This is a guess; Task 20 Step 3 can still switch to `english` before real users arrive, at no cost.
- [ ] **Step 5: Create the functions,** carried over from `20261103_cloud_v2.sql` minus the rename and copy steps.
  - `match_chunks`: hybrid search per D11, with the input cast to `halfvec` kept but no per-row cast, since the column is already `halfvec`.
  - `documents_propagate_kind`: `SECURITY DEFINER`, per D7 Consequence 1.
  - `updated_at` triggers.
  - `has_claimable_jobs()`.
- [ ] **Step 6 (if folding in Phase 2): Add the Task 13 queue objects.**
  - Use the Task 13 migration minus its `alter table background_jobs` block; those columns now exist from Step 2.
  - Add `documents_create_and_enqueue` (Task 13 Step 2).
  - `has_claimable_jobs()` uses the pgmq version.
- [ ] **Step 7: Add the cron jobs.**
  - The drain cron, guarded by `has_claimable_jobs()` (Task 9 is now built in, not retrofitted).
  - The 30-day archive retention, if Phase 2 is folded in.

### Task G2: Test on a branch (1 h)

- [ ] **Step 1:** Create a Supabase branch (or `supabase start` locally) from the current schema, which is `profiles` only.
- [ ] **Step 2: Run G1,** then `20261103_cloud_v2_rls.sql`. Expected: `COMMIT` for each.
- [ ] **Step 3: Rewrite `cloud_v2_checks.sql` as `cloud_v2_create_checks.sql`.**
  - The old file asserts that v1 data was copied correctly, which no longer applies.
  - New assertions: insert two users' documents and chunks; `kind` propagates to chunks on update; deleting a document deletes its chunks; deleting a user deletes everything they own; `match_chunks` returns only the caller's chunks and honours `kind`; the unique (`document_id`, `chunk_index`) rejects a duplicate.
- [ ] **Step 4: Run the RLS checks** (Task 6b Steps 3–5) and, if folded in, the queue checks (Task 15). This is the first run against real pgvector and real pgmq.
- [ ] **Step 5: Run `explain analyze` on `match_chunks`** (Task 6 Step 4). Expected: index scan on `chunks (owner_id, kind)`.
- [ ] **Step 6: Commit** the migration and the rewritten check files.

### Task G3: Backend and web against the new schema (Tasks 7 + 8 + 14)

- [ ] **Step 1:** Do Tasks 7 and 8 as written. Skip Task 7 Step 1's "rename" framing: the code simply targets `documents`, `chunks`, `agent_settings` from the start.
- [ ] **Step 2 (if folded in):** Do Task 14. Enqueue only through `jobs_enqueue` / `documents_create_and_enqueue`.
- [ ] **Step 3:** Seed `agent_settings` defaults lazily. When a user has no row for an agent, the backend uses config defaults and writes a row only when the user saves settings. No sign-up trigger is needed.
- [ ] **Step 4:** Run the backend boundary test (Task 7 Step 3c) on the branch.

### Task G4: Ship (30 min + 3-day watch)

- [ ] **Step 1:** Apply G1 and the RLS migration to the main project, then deploy backend and web. There is no data to migrate, so no maintenance window is needed beyond the deploy itself.
- [ ] **Step 2:** Resume the drain cron paused in G0 Step 2.
- [ ] **Step 3:** Smoke test with two fresh accounts: upload one canon and one craft document each, wait for `ready`, search with and without `kind`, and confirm neither account sees the other's results.
- [ ] **Step 4:** For 3 days, watch failed documents, failed jobs, and (if folded in) the `jobs_dlq` size. Regenerate `docs/supabase-schema.sql`.

---

## Task 0: Pre-flight (15 min)

> **2026-11-04:** Steps 2–4 no longer apply (tables dropped). Use G0 instead. Step 1 still applies to `profiles`.

- [ ] **Step 1: Back up Supabase**

Run: `pg_dump "$SUPABASE_DB_URL" -Fc -f writr-pre-v2.dump`
Expected: file exists and is non-empty.

- [ ] **Step 2: Confirm `fts` is already generated**

The schema export shows `fts ... DEFAULT to_tsvector(... content ...)`, which Postgres rejects as a real default. So the live column is almost certainly generated. Check:

```sql
select is_generated from information_schema.columns
where table_name = 'reference_chunks' and column_name = 'fts';
```

Expected: `ALWAYS`. If it is `NEVER`, stop and tell the plan owner; the migration then needs the generated-column swap.

- [ ] **Step 3: Record current RLS policies**

```sql
select tablename, policyname, cmd, qual from pg_policies
where schemaname = 'public' order by tablename;
```

Save the output. The migration creates owner policies on `documents`, `chunks`, `agent_settings`; existing policies on the renamed tables carry over and may duplicate them.

- [ ] **Step 4: Find every reference to old names**

Run: `rg -n "reference_chunks|reference_documents|user_settings|embedding_status|generate_|critique_" write-backend write desktop docs`
Expected: a list. This is the checklist for Tasks 4, 7, 8.

## Task 1: Desktop store v2 (20 min)

**Files:** Replace `desktop/src-tauri/src/db.rs`. Test: in-file `#[cfg(test)]`.

- [ ] **Step 1:** Copy `deliverables/db.rs` over `desktop/src-tauri/src/db.rs`.
- [ ] **Step 2:** Ensure `Cargo.toml` has `rusqlite = { version = "0.32", features = ["bundled"] }`, `sqlite-vec = "0.1.6"`, `serde` with `derive`.
- [ ] **Step 3:** Run `cargo test -p <tauri crate> db::` in `desktop/src-tauri`.
Expected: `10 passed`.
- [ ] **Step 4:** Fix call sites that used `owner_id`, `hybrid_search`, `insert_reference_chunks_batch`. New API: `open`, `put_document`, `set_kind`, `delete_document`, `list_documents`, `search`, `import_v1`.
- [ ] **Step 5:** Commit: `git commit -am "feat(desktop): per-user v2 store with canon/craft kind"`

## Task 2: Per-user DB path (20 min)

**Files:** Tauri setup where the connection is created.

- [ ] **Step 1:** On sign-in, open the store for that user:

```rust
fn user_db_path(app: &tauri::AppHandle, user_id: &str) -> std::path::PathBuf {
    // user_id is a Supabase UUID; reject anything else so it cannot escape the folder.
    assert!(user_id.len() == 36 && user_id.chars().all(|c| c.is_ascii_hexdigit() || c == '-'));
    let dir = app.path().app_data_dir().expect("app data dir").join("users").join(user_id);
    std::fs::create_dir_all(&dir).expect("create user dir");
    dir.join("writr.db")
}

let conn = db::open(user_db_path(&app, &session.user.id), "nomic-embed-text")?;
```

- [ ] **Step 2:** On sign-out, drop the connection from app state.
- [ ] **Step 3:** Manual check: sign in as A, add a note, sign out, sign in as B. Expected: B's library is empty; two folders under `users/`.
- [ ] **Step 4:** Commit.

## Task 3: One-time v1 import (20 min)

- [ ] **Step 1:** After `open`, if the old shared file exists and `meta.imported_v1` is absent, run `db::import_v1(&mut conn, legacy_path, user_id)` then `INSERT INTO meta VALUES ('imported_v1', <timestamp>)`.
- [ ] **Step 2:** Keep the legacy file. Other OS-account users may still need to import. Delete it in a later release.
- [ ] **Step 3:** Manual check with a copy of a real v1 file. Expected: same document count for that user; search returns their chunks.
- [ ] **Step 4:** Commit.

Imported documents land as `canon`. Task 5 lets the author move craft docs.

## Task 4: Desktop retrieval by kind (30 min)

- [ ] **Step 1:** Add an optional `kind: "canon" | "craft"` argument to `search_project`; omit = both.
- [ ] **Step 2:** Tell each agent's skill file when to use it:

| Agent | Default retrieval |
| :--- | :--- |
| Write | canon for facts, craft for style; both allowed |
| Critique | craft for criteria, canon for continuity checks |
| Story Bible | canon only |
| Research | both |
| Revision Planner | none (unchanged) |

- [ ] **Step 3:** Commit.

## Task 5: Library kind UI (desktop + web) (45 min)

- [ ] **Step 1:** Upload dialog: required radio "Canon (story facts)" / "Craft (how to write)".
- [ ] **Step 2:** Library list: filter tabs All / Canon / Craft; per-row "Move to Craft/Canon" calling `set_kind`.
- [ ] **Step 3:** Commit.

## Task 6: Run cloud migration on a non-prod database (30 min)

> **2026-11-04: Superseded by G1 + G2.** The rename migration has no source tables to run against. Kept for reference only.

- [ ] **Step 1:** Create a Supabase branch or local stack: `supabase start`, then restore the dump from Task 0.
- [ ] **Step 2:** Run `deliverables/20261103_cloud_v2.sql`.
Expected: `COMMIT`, no errors.
- [ ] **Step 3:** Run the assertions in `deliverables/cloud_v2_checks.sql` against the branch, replacing the test UUIDs with real ones. This is the first run with real pgvector, so watch the `halfvec` cast in `match_chunks`.
- [ ] **Step 4:** Run `explain analyze select * from match_chunks('<owner>', 'scar', '<768-dim literal>'::halfvec, null, 8, 60);`
Expected: index scan on `chunks_owner_kind`, no seq scan over all owners.
- [ ] **Step 5:** Copy the file to `supabase/migrations/` and commit.

## Task 6b: RLS migration on the same non-prod database (30 min)

**Files:** `supabase/migrations/20261103_cloud_v2_rls.sql`, `supabase/tests/rls_checks.sql`

- [ ] **Step 1: Snapshot current policies**

```sql
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname = 'public' order by tablename, policyname;
```

Save the output. The RLS migration drops every policy on the five app tables. Anything in this list that is not covered by D7 needs a decision before you continue.

- [ ] **Step 2: Run the RLS migration**

Run: `psql "$BRANCH_DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261103_cloud_v2_rls.sql`
Expected: `COMMIT`.

- [ ] **Step 3: Run the access assertions**

Replace the two test UUIDs and the seed titles in `rls_checks.sql` with two real users on the branch. Then run:
`psql "$BRANCH_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_checks.sql`
Expected last line: `ALL RLS CHECKS PASSED`.

- [ ] **Step 4: Prove the checks can fail**

On the branch only, run `alter policy chunks_select_own on public.chunks using (true);` and rerun Step 3.
Expected: `ERROR: A sees foreign chunks`. Then rerun the RLS migration to restore the policy.

- [ ] **Step 5: Run the Supabase security advisor**

Dashboard → Advisors → Security, or `supabase db lint`.
Expected: no "RLS disabled", "policy uses auth.uid() per row" or "function search_path mutable" findings on the five tables and three functions.

- [ ] **Step 6: Avatars bucket**

Apply the commented `storage.objects` policies at the end of the RLS file. They were not tested here because there is no `storage` schema locally. Check by hand: user A can upload to `avatars/{A}/x.png`, cannot upload to `avatars/{B}/x.png`, and anyone can read.

- [ ] **Step 7: Commit**

```bash
git add supabase/migrations/20261103_cloud_v2_rls.sql supabase/tests/rls_checks.sql
git commit -m "feat(db): least-privilege RLS and grants for v2 tables"
```

## Task 7: Backend on v2 (2–3 h)

- [ ] **Step 1:** Rename table access: `reference_documents` → `documents`, `reference_chunks` → `chunks`, `name` → `title`.
- [ ] **Step 2:** Ingest endpoints accept `kind` (default `canon`); set `documents.status` (`pending` → `ready`/`failed`) instead of `embedding_status`.
- [ ] **Step 3:** Retrieval tool calls `rpc('match_chunks', {p_owner, p_query, p_embedding, p_kind, p_limit, p_rrf_k})`. `p_owner` is always the verified JWT `sub`, never a value from the request body.
- [ ] **Step 3b: Two Supabase clients, not one.** Per request, build a client with the publishable key plus the user's access token (`Authorization: Bearer <jwt>`) for reads and `match_chunks`. RLS then guards those queries even if a filter is missing. Keep the secret-key client only for ingest writes and the job worker, and pass `owner_id` explicitly in every query it runs.
- [ ] **Step 3c: Test the backend boundary.** With user A's token, call retrieval with `p_owner` set to B. Expected: 0 rows. Call document delete for B's document id. Expected: 404, and the row still exists.
- [ ] **Step 4:** Settings router reads/writes `agent_settings` rows. Move the Gemini model allowlist into `core/config.py` and validate there.
- [ ] **Step 5:** Tests: ingest one canon and one craft doc for user A, one doc for user B; assert `kind`-filtered retrieval and that A never sees B.
- [ ] **Step 6:** Commit.

## Task 8: Web app on v2 (1–2 h)

- [ ] **Step 1:** Settings page: one panel per agent backed by `agent_settings`.
- [ ] **Step 2:** Home upload: kind picker (Task 5 design).
- [ ] **Step 3:** `bun run typecheck && bun run lint`. Commit.

## Task 9: Cron guard (10 min)

- [ ] **Step 1:** In the function that `pg_cron` runs every minute, return early unless `public.has_claimable_jobs()` is true, before the `pg_net` call.
- [ ] **Step 2:** Check: with an empty queue, Vercel shows no `/internal/drain-jobs` invocations for 5 minutes. Queue a job; it drains within ~1 minute.
- [ ] **Step 3:** Commit.

## Task 10: Production cut-over (30 min + 1 week soak)

> **2026-11-04: Replaced by G4.** There are no old tables to keep alive or drop.

- [ ] **Step 1:** Deploy backend and web that read the new tables. The old names no longer exist after the migration, so deploy the migration and the code together in one window.
- [ ] **Step 2:** Run `20261103_cloud_v2.sql`, then `20261103_cloud_v2_rls.sql` straight after, then `supabase/tests/rls_checks.sql` adapted to two prod test accounts.
- [ ] **Step 3:** After one week with no errors: drop `user_settings` and `documents.embedding_status` in a new migration. Regenerate `docs/supabase-schema.sql`.

## Task 11: Later, only when D4's trigger fires

```sql
create index concurrently chunks_embedding_hnsw on public.chunks using hnsw (embedding halfvec_cosine_ops);
-- inside match_chunks, before the vec CTE runs:
set local hnsw.iterative_scan = relaxed_order;
```

---

# Phase 2: Job queue on Supabase Queues (pgmq)

> **Shelved (D12).** A desktop-only app has no server-side job queue. Desktop ingest uses a local job table (Task 25 Step 4).

Implements D8. **Start only after Task 10's one-week soak.** Task 10 already changes table names and code in one window; stacking a queue change on top makes any failure hard to attribute. Until Phase 2 ships, Task 9's cron guard is the interim fix.

**Assumed v1 shape of `background_jobs`:** `id uuid`, `owner_id uuid`, `type text`, `payload jsonb`, `status text`. The v1 schema for this table was not in the material provided. Task 12 checks it; adapt column names and status values before running anything.

**Message flow:**

```text
backend ── jobs_enqueue() ──► background_jobs (status=queued) + pgmq 'jobs' {job_id}   [one transaction]
pg_cron (1/min) ── has_claimable_jobs()? ──► pg_net POST /internal/drain-jobs
drain worker ── jobs_claim(n, vt) ──► handler ──► jobs_complete()  → archive, status=done
                                         └──────► jobs_fail()      → set_vt backoff, status=retrying
                                                                    → or jobs_dlq, status=failed
```

## Task 12: Pre-flight for queues (20 min)

- [ ] **Step 1: Record the real `background_jobs` schema and the current claim code**

```sql
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'background_jobs'
order by ordinal_position;

select status, count(*) from public.background_jobs group by status;
```

Then read the current drain endpoint (`rg -n "drain-jobs|background_jobs" write-backend`). Write down: the status values in use, how a job is claimed today, and how retries and stuck jobs are handled. Map each to the Phase 2 equivalent before Task 13.

- [ ] **Step 2: Enable pgmq on the branch and record its version**

Dashboard → Integrations → Queues, or `create extension if not exists pgmq;` on the branch.

```sql
select extversion from pg_extension where extname = 'pgmq';
```

Write the version into this plan. The SQL below uses only `create`, `send`, `read`, `archive`, `set_vt` and the `read_ct` column, which exist in all pgmq 1.x releases. Do not use `last_read_at`; it only exists in newer releases.

- [ ] **Step 3: Confirm `pgmq_public` is not exposed**

Dashboard → Integrations → Queues → Settings: "Expose Queues via PostgREST" must be **off**. Locally, `pgmq_public` must not appear in `[api] schemas` in `supabase/config.toml`.

- [ ] **Step 4: Find the drain endpoint's time limit**

Look up the `maxDuration` configured for `/internal/drain-jobs` in the Vercel project (in `vercel.json` or the function config). Call it `MAX_S`. Every visibility timeout below must be larger than the longest single job, and the worker's time budget must be smaller than `MAX_S`.

## Task 13: Queue migration (1 h)

**Files:** `supabase/migrations/2026xxxx_queues.sql`

- [ ] **Step 1: Write the migration**

```sql
begin;

create extension if not exists pgmq;
select pgmq.create('jobs');
select pgmq.create('jobs_dlq');

-- Status columns used by the worker. Skip any that v1 already has under another name.
alter table public.background_jobs
  add column if not exists attempts   int  not null default 0,
  add column if not exists last_error text,
  add column if not exists msg_id     bigint;

-- 1. Enqueue: job row and message in one transaction.
create or replace function public.jobs_enqueue(
  p_owner uuid, p_type text, p_payload jsonb, p_delay int default 0)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_msg bigint;
begin
  insert into public.background_jobs (owner_id, type, payload, status)
  values (p_owner, p_type, p_payload, 'queued')
  returning id into v_id;

  select pgmq.send('jobs', jsonb_build_object('job_id', v_id), p_delay) into v_msg;
  update public.background_jobs set msg_id = v_msg where id = v_id;
  return v_id;
end $$;

-- 2. Claim: read up to p_qty messages, hidden for p_vt seconds.
--    Messages read more than p_max_attempts times (e.g. the worker kept crashing) go to the DLQ.
--    Messages whose job row is missing or already finished are archived and skipped.
create or replace function public.jobs_claim(
  p_qty int default 3, p_vt int default 300, p_max_attempts int default 5)
returns table (msg_id bigint, read_ct int, job_id uuid,
               job_owner uuid, job_type text, job_payload jsonb)
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select * from pgmq.read('jobs', p_vt, p_qty) loop
    if r.read_ct > p_max_attempts then
      perform pgmq.send('jobs_dlq', r.message);
      perform pgmq.archive('jobs', r.msg_id);
      update public.background_jobs b
         set status = 'failed',
             last_error = coalesce(b.last_error, 'exceeded max attempts')
       where b.id = (r.message->>'job_id')::uuid;
      continue;
    end if;

    update public.background_jobs b
       set status = 'running', attempts = r.read_ct
     where b.id = (r.message->>'job_id')::uuid
       and b.status in ('queued', 'running', 'retrying')
    returning b.id, b.owner_id, b.type, b.payload
         into job_id, job_owner, job_type, job_payload;

    if not found then
      perform pgmq.archive('jobs', r.msg_id);
      continue;
    end if;

    msg_id := r.msg_id;
    read_ct := r.read_ct;
    return next;
  end loop;
end $$;

-- 3. Success.
create or replace function public.jobs_complete(p_msg_id bigint, p_job_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.background_jobs set status = 'done', last_error = null where id = p_job_id;
  perform pgmq.archive('jobs', p_msg_id);
end $$;

-- 4. Failure: exponential backoff via set_vt, or dead-letter after p_max_attempts.
--    Returns 'retry', 'dead' or 'gone' (message no longer in the queue).
create or replace function public.jobs_fail(
  p_msg_id bigint, p_job_id uuid, p_error text, p_max_attempts int default 5)
returns text
language plpgsql security definer set search_path = '' as $$
declare v_read int;
begin
  select q.read_ct into v_read from pgmq.q_jobs q where q.msg_id = p_msg_id;
  if v_read is null then
    return 'gone';
  end if;

  if v_read >= p_max_attempts then
    perform pgmq.send('jobs_dlq',
      jsonb_build_object('job_id', p_job_id, 'error', left(p_error, 2000)));
    perform pgmq.archive('jobs', p_msg_id);
    update public.background_jobs
       set status = 'failed', last_error = left(p_error, 2000)
     where id = p_job_id;
    return 'dead';
  end if;

  -- 30 s, 60 s, 120 s, 240 s ... capped at 1 h.
  perform pgmq.set_vt('jobs', p_msg_id, least(30 * power(2, v_read - 1), 3600)::int);
  update public.background_jobs
     set status = 'retrying', last_error = left(p_error, 2000)
   where id = p_job_id;
  return 'retry';
end $$;

-- 5. Heartbeat for long jobs: push the visibility timeout out again.
create or replace function public.jobs_extend(p_msg_id bigint, p_seconds int)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pgmq.set_vt('jobs', p_msg_id, p_seconds);
end $$;

-- 6. Operator redrive of a dead job.
create or replace function public.jobs_redrive(p_job_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_msg bigint;
begin
  perform pgmq.archive('jobs_dlq', d.msg_id)
     from pgmq.q_jobs_dlq d where d.message->>'job_id' = p_job_id::text;
  select pgmq.send('jobs', jsonb_build_object('job_id', p_job_id)) into v_msg;
  update public.background_jobs
     set status = 'queued', attempts = 0, last_error = null, msg_id = v_msg
   where id = p_job_id;
end $$;

-- 7. Cron guard now asks the queue. Same signature and grants as the v2 version.
create or replace function public.has_claimable_jobs()
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from pgmq.q_jobs where vt <= clock_timestamp());
$$;

-- Grants: service_role only. No client role touches the pgmq schema.
revoke all on function
  public.jobs_enqueue(uuid, text, jsonb, int),
  public.jobs_claim(int, int, int),
  public.jobs_complete(bigint, uuid),
  public.jobs_fail(bigint, uuid, text, int),
  public.jobs_extend(bigint, int),
  public.jobs_redrive(uuid)
from public, anon, authenticated;

grant execute on function
  public.jobs_enqueue(uuid, text, jsonb, int),
  public.jobs_claim(int, int, int),
  public.jobs_complete(bigint, uuid),
  public.jobs_fail(bigint, uuid, text, int),
  public.jobs_extend(bigint, int),
  public.jobs_redrive(uuid)
to service_role;

revoke all on all tables in schema pgmq from anon, authenticated;

-- Archive retention: keep 30 days of finished messages.
select cron.schedule('pgmq-jobs-archive-retention', '17 3 * * *',
  $$delete from pgmq.a_jobs where archived_at < now() - interval '30 days'$$);

commit;
```

- [ ] **Step 2: Make ingest atomic end to end**

`jobs_enqueue` is atomic on its own, but if the backend first inserts the `documents` row with one HTTP call and then calls `jobs_enqueue` with another, a crash between the two leaves a `pending` document with no job. Add one more function in the same migration, `public.documents_create_and_enqueue(p_owner, p_title, p_kind, p_source jsonb)`, which inserts the document and calls `jobs_enqueue` inside one transaction and returns both ids. Same grants as above. Do the same for any other "write a row, then queue work" path found in Task 12.

- [ ] **Step 3: Run on the branch**

Run: `psql "$BRANCH_DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/2026xxxx_queues.sql`
Expected: `COMMIT`.

## Task 14: Worker on pgmq (2 h)

**Files:** `write-backend/services/queue*`, the `/internal/drain-jobs` route.

- [ ] **Step 1: Enqueue through RPC only**

Replace every direct insert into `background_jobs` with `admin.rpc("jobs_enqueue", {...})` or `documents_create_and_enqueue`. `p_owner` is the verified JWT `sub`, as in Task 7.

- [ ] **Step 2: Drain loop with a time budget**

```python
BUDGET_S = MAX_S - 15          # leave room to report failures before Vercel kills the function
VT_S     = 300                 # must exceed the slowest single job; raise it or use jobs_extend
QTY      = 3

def drain():
    deadline = time.monotonic() + BUDGET_S
    while time.monotonic() < deadline:
        rows = admin.rpc("jobs_claim", {"p_qty": QTY, "p_vt": VT_S}).execute().data
        if not rows:
            return
        for r in rows:
            if time.monotonic() >= deadline:
                return  # unprocessed messages reappear after VT_S; no action needed
            try:
                HANDLERS[r["job_type"]](owner=r["job_owner"], payload=r["job_payload"],
                                        extend=lambda s: admin.rpc("jobs_extend",
                                            {"p_msg_id": r["msg_id"], "p_seconds": s}).execute())
                admin.rpc("jobs_complete",
                          {"p_msg_id": r["msg_id"], "p_job_id": r["job_id"]}).execute()
            except Exception as e:
                admin.rpc("jobs_fail", {"p_msg_id": r["msg_id"], "p_job_id": r["job_id"],
                                        "p_error": repr(e)}).execute()
```

Every handler query still passes `owner_id` explicitly (D7 Consequence 2).

- [ ] **Step 3: Make every handler idempotent**

A message can be processed twice if a job outlives its visibility timeout or the worker dies after the work but before `jobs_complete`. Rules:
  - Ingest: delete the document's existing chunks and insert the new ones in **one** transaction (one RPC), then set `documents.status = 'ready'`. A second run gives the same result.
  - Delete document: delete by id; zero rows affected is success.
  - Any handler that calls a paid API (embeddings, Gemini) accepts that a retry costs again. Log it; don't try to deduplicate across runs.

- [ ] **Step 4: Tests**

  - A handler that raises once then succeeds: job ends `done`, `attempts = 2`.
  - A handler that always raises: job ends `failed`, one message in `jobs_dlq`.
  - Kill the worker mid-job (raise `SystemExit` in the handler): after `VT_S` the message is readable again and the job completes on the next drain.

- [ ] **Step 5: Commit.**

## Task 15: Queue assertions (45 min)

**Files:** `supabase/tests/queue_checks.sql`, copied from `deliverables/queue_checks.sql`. Each check is a `do $$ ... $$` block that raises on failure; the last line prints `ALL QUEUE CHECKS PASSED`. The file uses a fixed fake owner id, so it needs no real users.

- [ ] **Step 1: Run the checks against real pgmq on the branch**

`psql "$BRANCH_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/queue_checks.sql`
Expected: `ALL QUEUE CHECKS PASSED`. This is the first run against real pgmq. If `read_ct` types or `set_vt` behaviour differ from the stand-in, fix the migration, not the checks. The checks leave test rows behind, so run them on the branch only.

What the checks cover:

  1. `jobs_enqueue` creates one `background_jobs` row with `status = 'queued'` and one message in `pgmq.q_jobs` whose `job_id` matches.
  2. `jobs_claim` returns that job; a second `jobs_claim` straight after returns 0 rows (visibility timeout holds).
  3. `jobs_fail` returns `'retry'`, sets `status = 'retrying'`, and the message `vt` is about 30 s in the future.
  4. `select pgmq.set_vt('jobs', <msg_id>, 0)` then claim again: `read_ct = 2`, `attempts = 2`.
  5. Repeat fail/claim until `jobs_fail` returns `'dead'`: job `status = 'failed'`, message gone from `q_jobs`, one row in `q_jobs_dlq`.
  6. `jobs_redrive` puts it back: `status = 'queued'`, DLQ empty, new message in `q_jobs`.
  7. A message whose job row is already `done`: `jobs_claim` returns nothing and the message moves to `pgmq.a_jobs`.
  8. `has_claimable_jobs()` is false with an empty queue, true after one enqueue, false again while the only message is invisible.
  9. As `authenticated` and as `anon`: `execute` on every `jobs_*` function raises `insufficient_privilege`; `select` on `pgmq.q_jobs` raises `insufficient_privilege` or `undefined_table`.
  10. (7b in the file) Crash loop: a message read more than 5 times without `jobs_complete`/`jobs_fail` goes to the DLQ inside `jobs_claim`, and the job ends `failed`.

- [ ] **Step 2: Prove the checks can fail**

On the branch only, `grant execute on function public.jobs_claim(int, int, int) to authenticated;` and rerun. Expected: `ERROR: 9: authenticated could run: select * from public.jobs_claim()`. Rerun the migration's grant block to restore.

- [ ] **Step 2b: Check grants on queues created later**

The migration revokes client access on the pgmq tables that exist when it runs. A queue created later (e.g. Open question 7) may get default privileges. After any new `pgmq.create`, rerun the check-9 pattern for that queue's `q_` and `a_` tables.

- [ ] **Step 3: Security advisor**

Run `supabase db lint` or Dashboard → Advisors → Security. Expected: no findings on the `jobs_*` functions or the `pgmq` schema.

- [ ] **Step 4: Commit.**

## Task 16: Queue cut-over (30 min + 3-day soak)

> **2026-11-04:** If Phase 2 is folded into G1, skip this task; G4 covers shipping. If Phase 2 ships separately later, skip Step 3 (there are no v1 jobs to backfill).

- [ ] **Step 1: Pause the old drainer**

```sql
update cron.job set active = false where jobname = '<drain job name>';
```

Wait until no `/internal/drain-jobs` invocation is running.

- [ ] **Step 2: Deploy the Phase 2 backend and run the queue migration.**

- [ ] **Step 3: Backfill unfinished v1 jobs into the queue**

```sql
-- Adapt the status list to the v1 values recorded in Task 12.
update public.background_jobs b
   set msg_id = s.msg_id, status = 'queued'
  from (select id, pgmq.send('jobs', jsonb_build_object('job_id', id)) as msg_id
          from public.background_jobs
         where status in ('queued', 'pending', 'running')) s
 where b.id = s.id;
```

Old `running` rows are included on purpose: the old drainer is stopped, so nothing is working on them, and the handlers are idempotent (Task 14 Step 3).

- [ ] **Step 4: Resume the cron**

`update cron.job set active = true where jobname = '<drain job name>';`
Expected: queued jobs drain within ~1 minute; Vercel shows no invocations while the queue is empty.

- [ ] **Step 5: Soak checks (daily, 3 days)**

```sql
select * from pgmq.metrics('jobs');
select * from pgmq.metrics('jobs_dlq');
select status, count(*) from public.background_jobs
where created_at > now() - interval '1 day' group by status;
```

Expected: `jobs` queue length near 0 between drains; DLQ empty or each entry explained. If `background_jobs` has no `created_at`, drop that filter.

- [ ] **Step 6:** After the soak, delete the old claim code path and its columns in a new migration.

---

# Phase 3: Vector store and hybrid search (web 768 `halfvec`, desktop 1536)

> **D12:** Only the desktop track is active (Tasks 17, 18, 21–23, desktop half of 24). Tasks 19, 20 and the web half of 24 are shelved. Task 17's eval set is desktop-only for now.

Implements D9–D11. This phase is design and procedure only; no code is included. The web and desktop tracks don't depend on each other or on Phase 2. The web track (Tasks 19–20) can start after Task 10's soak. The desktop track (Tasks 18, 21–23) can start after Task 3.

**Order and gates:**

```text
Task 17  eval set ─────────────┬──► Task 18  desktop model gate ──► Task 21 re-embed ──► Task 22 hybrid ──► Task 23 perf
                               │          (fails → desktop stays 768; Tasks 21–23 still run, at 768)
                               └──► Task 19 web halfvec audit ──► Task 20 web embeddings + hybrid tuning
Task 24  cut-over (each track separately)
```

**Storage math (per user, 20k chunks).** 20k chunks is roughly 50 novels at ~400 chunks each. The chunk size is an assumption; the chunker settings were not in the material provided.

| Store | Vector type | Bytes per vector | 20k chunks | 100k chunks |
| :--- | :--- | :--- | :--- | :--- |
| Web | `halfvec(768)` | ~1.5 KB | ~31 MB | ~155 MB |
| Web (for comparison) | `vector(768)` | ~3 KB | ~62 MB | ~310 MB |
| Desktop now | `float[768]` | 3 KB | ~61 MB | ~307 MB |
| Desktop target | `float[1536]` | 6 KB | ~123 MB | ~614 MB |
| Desktop optional pre-rank copy | `int8[1536]` | 1.5 KB | ~31 MB | ~154 MB |

Brute force reads every vector of the user's chosen `kind` on each query. At 20k chunks that is about 123 MB of mostly cached data and ~31M multiply-adds. That should be well under 100 ms on a recent laptop [Likely, not measured]. At 100k it is the D10 revisit trigger.

## Task 17: Retrieval eval set (half a day)

**Files:** `eval/retrieval/`

- [ ] **Step 1: Pick the corpus.** Use one real author project, with permission, or a public-domain novel plus a craft guide. It needs at least 20 canon documents and 5 craft documents. Use the same text on web and desktop.
- [ ] **Step 2: Write 60–100 queries in four groups.**
  - Named-entity lookups ("what colour are Mara's eyes"). These test the keyword leg and proper nouns.
  - Paraphrased facts ("the scene where she loses the ring"). These test the vector leg.
  - Craft questions ("how should I pace a reveal"). Kind = craft.
  - Mixed continuity checks (Critique agent style). Both kinds.
- [ ] **Step 3: Label the expected chunks.** One to three relevant chunk ids per query, by text span so labels survive re-chunking.
- [ ] **Step 4: Fix the metrics.** Recall@8 (8 = the default `context_chunks`), MRR@8, and p50/p95 latency. Report results per query group, not only overall, so a regression in names can't hide behind a gain in paraphrases.
- [ ] **Step 5: Record baselines.**
  - Desktop today: `nomic-embed-text`, 768.
  - Web today: `gemini-embedding-2`, 768.
  - The keyword leg alone and the vector leg alone, on both platforms.
  These numbers are the bar every later task is measured against.

## Task 18: Desktop 1536 model gate (1 day)

- [ ] **Step 1: Shortlist candidates that can produce 1536 locally.**
  - `qwen3-embedding:4b` truncated to 1536 via Matryoshka. Confirm first that truncation to 1536 is supported for this size, both on the model card and through Ollama's `dimensions` field.
  - `qwen3-embedding:8b` truncated to 1536. Only if the reference laptop can run it.
  - Any other local model the research step finds with native or Matryoshka-supported 1536 output.
  - Control 1: current `nomic-embed-text` at 768.
  - Control 2: a smaller non-1536 model (for example `qwen3-embedding:0.6b` at 1024 or `embeddinggemma` at 768). This shows whether gains come from the model or from the dimension count.
- [ ] **Step 2: Fix the reference laptop.** It should be the lowest-spec machine you intend to support, with its RAM and GPU (or none) written into this plan.
- [ ] **Step 3: Measure per candidate.**
  - Recall@8 and MRR@8 from Task 17.
  - Ingest time for the full corpus.
  - Peak RAM while embedding.
  - Model download size.
  - Single-query embed latency.
- [ ] **Step 4: Apply the gate.** Adopt a 1536 model only if it beats the 768 control by an agreed margin (suggested: ≥ 5 points Recall@8 overall, with no query group worse by more than 2 points), **and** ingest of one novel stays under an agreed time on the reference laptop (suggested: 5 minutes).
- [ ] **Step 5: Record the decision in D9.** Write in the model, dimensions, prefixes, and measured numbers. If the gate fails, set the desktop dimensions to the winning control's size and note why. Tasks 21–23 continue either way.

## Task 19: Web `halfvec(768)` audit (1 h)

> **2026-11-04: Dropped.** G1 creates `chunks.embedding` as `halfvec(768)` from the start. Keep only Step 3 (record the pgvector version), which G1 Step 1 now covers.

- [ ] **Step 1: Check the stored column type.** Inspect `chunks.embedding` on the branch. The v2 `match_chunks` casts its input to `halfvec`. If the column itself is `vector(768)`, each exact scan casts every row at query time, and storage is double what D9 intends.
- [ ] **Step 2: If it is not `halfvec(768)`,** plan a migration that converts the column in place and rebuilds anything that depends on it (the `(owner_id, kind)` B-tree is unaffected). Run it on the branch first. Time it against the row count from Task 0, since it rewrites the table and locks it while it runs. If that takes too long for a single window, add a new column, backfill it in batches, then swap.
- [ ] **Step 3: Check pgvector's version** on the project (needs ≥ 0.7 for `halfvec`; the plan already assumes ≥ 0.8 for iterative scans in Task 11).
- [ ] **Step 4: Rerun** `cloud_v2_checks.sql` and the `explain analyze` from Task 6 Step 4. Expected: same plan shape, lower buffer reads.

## Task 20: Web embeddings and hybrid tuning (half a day)

- [ ] **Step 1: Make the embedding call explicit.** `gemini-embedding-2`, `output_dimensionality = 768`.
  - Documents and queries get different text prefixes, following Google's current embeddings guide. This model takes no `task_type`, so any v1 code passing `task_type` must be changed, not left in place.
  - Reject any vector whose norm is not ≈ 1 or whose length is not 768, and mark the document `failed` with that reason.
- [ ] **Step 2: Store the profile.** Record model, dimensions and prefix version on each `documents` row (D6 already stores `embed_model`). A prefix change counts as a model change and needs a re-embed.
- [ ] **Step 3: Choose the text-search configuration with the eval set.** Compare `english` (stemming) against `simple` (no stemming, keeps character and place names intact).
  - Fiction is full of invented proper nouns, and stemming can merge or mangle them.
  - A likely winner is a weighted mix: `simple` on content plus title. This is [Guessing]; let the named-entity query group decide.
- [ ] **Step 4: Tune fusion only if needed.** Try candidate pool sizes (limit × 2, × 4, × 8) and RRF `k` (20, 60). Keep the D11 defaults unless a change wins on the eval by a clear margin; desktop must then change too.
- [ ] **Step 5: Record the web scores.** Write the results and latency next to the Task 17 baselines.

## Task 21: Desktop re-embed migration to the new profile (1 day)

- [ ] **Step 1: Bump sqlite-vec** to the latest stable release and rerun the 10 store tests from Task 1 before any other change.
- [ ] **Step 2: Extend `meta`.** It holds the full D9 profile (model, dimensions, normalisation, prefix version) and a store schema version.
- [ ] **Step 3: Define the migration as a shadow rebuild, not an in-place change.**
  - Create a new vector table at the new dimension next to the old one.
  - Re-embed from chunk text (D3: text is the source of truth), document by document, recording progress in `meta` so it resumes after the app closes.
  - Search keeps using the old table until every chunk is done, then switches in one transaction and drops the old table.
  - The author can keep writing and searching during the rebuild.
- [ ] **Step 4: Design the author-facing flow (USER role).**
  - The new model is a download of several GB. Ask before downloading; show size and estimated time.
  - Show progress in the Library ("Re-indexing 1,240 / 8,000 passages").
  - Allow pause. Never block the editor.
  - If the model can't run (RAM), keep the old index and say why.
- [ ] **Step 5: Define failure handling.** Disk full, model missing, or embedder crash: stop, keep the old index active, show one clear error, and resume from the last finished document next time.
- [ ] **Step 6: Tests.**
  - Store opened with a different profile refuses search on the new table until the rebuild completes.
  - Kill the app at 50%: on restart, progress resumes and no chunk is embedded twice.
  - After the switch, vector count equals chunk count, and every vector has norm ≈ 1.
  - Search results for the Task 17 queries match the Task 18 measurement for the chosen model.

## Task 22: Desktop hybrid search parity (half a day)

- [ ] **Step 1: Make both legs honour `kind`.** The vector leg already filters `kind` inside KNN (D2). Make sure the FTS5 leg filters by `kind` too, not just the vector leg; otherwise a canon-only query can surface craft chunks through keywords.
- [ ] **Step 2: Apply the D11 contract.** Same candidate pool, RRF `k`, output fields and tie-breaking (by chunk id) as `match_chunks`.
- [ ] **Step 3: Match the FTS5 tokeniser to the Task 20 finding.** If `simple` won on the web, use FTS5's `unicode61` tokeniser without the Porter stemmer for content, and keep stemming off for names.
- [ ] **Step 4: Run the Task 17 set on desktop and web with the same corpus.** Expected: each platform meets its own Task 18 / Task 20 numbers. Record the gap between platforms; don't force them to match, since the models differ.

## Task 23: Desktop performance triggers (2 h, then ongoing)

- [ ] **Step 1: Generate a synthetic 100k-chunk store** on the reference laptop by repeating the eval corpus. Measure hybrid p50/p95 and memory.
- [ ] **Step 2: If p95 exceeds ~200 ms,** apply the mitigations in this order and re-measure after each:
  1. Pre-rank with an `int8` copy of the vectors, then re-score the top candidates with the full `float` vectors. This cuts bytes scanned to a quarter.
  2. sqlite-vec's ANN index, only once it ships in a stable release.
  3. D10's second fallback (LanceDB for vectors only).
- [ ] **Step 3: Record the measured numbers in D10's "Revisit when"** so the trigger is based on data, not the estimate.

## Task 24: Cut-over (per track)

- [ ] **Web:** run Task 19's migration (if needed) in a maintenance window. Deploy the Task 20 embedding changes. Re-embed any documents whose stored profile differs, through the Phase 2 queue if it has shipped (otherwise the v2 job path). Watch the `failed` count for documents for 3 days.
- [ ] **Desktop:** ship the new profile behind a setting ("Improved search, downloads N GB") for one release. Make it the default in the next release if crash and failure reports are clean. Keep the old embedder available for one release as a fallback.

## Task 25: Design-now constraints so backup can be added later (half a day; do before Task 1 ships)

These are cheap now and expensive to retrofit once authors have real data.

- [ ] **Step 1: Local profile id (D1 amendment).** On first launch, create a UUID profile and its folder. Store it in `meta`. Add a nullable "linked account id" field for Phase 4. Update Task 2 to use the profile id instead of the Supabase user id.
- [ ] **Step 2: Stable ids everywhere.** Documents and chunks must use UUIDs (or another id that is unique across devices), not auto-increment integers, so a restored backup can't collide with anything created on the new device. Check `deliverables/db.rs`; its id scheme was not confirmed in this plan. If it uses integers, change it before the first public release.
- [ ] **Step 3: Timestamps on every row.** Add `created_at`/`updated_at` to documents and settings. Backup doesn't strictly need them, but any future sync does, and they help with "restore from which backup?" screens.
- [ ] **Step 4: Local job table instead of cloud jobs.** Desktop ingest and re-embed already run locally. Give them a small jobs table in the same SQLite file (status, attempts, last error) so crashes resume. That replaces Phase 2 for desktop.
- [ ] **Step 5: Text is the source of truth.** Nothing user-created may live only in vectors or FTS tables. Everything a backup needs must be rebuildable from documents, chunk text, settings and profile. Task 21's re-embed path already proves this.
- [ ] **Step 6: Keys outside the database (D13).** API keys go in the OS keychain only, so a future backup can't leak them.
- [ ] **Step 7: Export button now.** Library → "Export all" writes a portable archive (documents as text/markdown plus a settings file). It's useful straight away for authors worried about lock-in, and Phase 4's backup format becomes "this export, encrypted and uploaded".

---

# Phase 4 (later update): sign-in and cloud backup

Outline only; detail it when the update is scheduled. It depends on Task 25.

**Shape:**

```text
Desktop ── sign in (Supabase Auth) ──► link account id to local profile
Desktop ── export archive (Task 25 Step 7) ── encrypt on device ── upload ──► Supabase Storage: backups/{user_id}/{timestamp}
New device ── sign in ── list backups ── download ── decrypt ── import ── re-embed locally (Task 21 path)
```

**Cloud pieces (small):** Supabase Auth, the existing `profiles` table, one private Storage bucket with owner-only policies (the avatars policy pattern from Task 6b Step 6), and optionally a `backups` metadata table (owner, created_at, size, app version, encryption version). No pgvector, no functions, no cron.

**Decisions to make when Phase 4 starts:**
1. **End-to-end encryption or not.**
   - With it, the author's passphrase encrypts the archive on the device, and you never hold readable manuscripts. That is a strong privacy promise and lowers your liability.
   - The cost: a forgotten passphrase means the backup is gone for good. You'd need a recovery key the author saves.
   - Without it, account recovery is simple, but you store authors' unpublished work in plain form.
2. **Automatic or manual backups,** and how many to keep per user (storage cost grows with that number).
3. **Size limits per user** on the free tier. Supabase's free plan includes 1 GB of file storage per project [Likely; check current pricing]. At ~1–5 MB per text-only backup, that's a few hundred users with a few backups each before you pay [Guessing].
4. **The free-project pause.** Free Supabase projects pause after a week of inactivity [Likely]. A backup feature that users rely on can't run on a project that might be paused. Budget for the paid plan once real users depend on it.

**Explicitly not in Phase 4:** live multi-device sync, a web reader or editor, cloud search. Each would bring back large parts of the shelved cloud phases.

---

## Open questions

1. **What exactly is "canon" vs "craft"?** This plan assumes canon = facts of the story world (characters, places, timeline) and craft = writing guidance (style guides, technique notes). If you meant something else (for example canon = the manuscript itself), D2 and Task 4 change.
2. **Do you need structured, author-accepted canon facts?** The Story Bible agent "proposes canon; accept stays with the author". A `kind` tag on documents does not model proposed-vs-accepted. That needs a `canon_facts` table in a follow-up plan.
3. **Should desktop and cloud ever sync?** This plan assumes no. If yes, sync documents and chunk text only, re-embed on arrival, and add `updated_at`-based conflict rules.
4. **Does the web app need to delete documents or insert jobs directly?** D7 assumes no: deletes go through the backend `delete_document` job. If the web app writes to these tables today, either route it through the backend or add a narrow DELETE policy.
5. **Frequency penalty range 1.0–1.5 in v1 looks like Ollama's `repeat_penalty` semantics, not Gemini's `frequencyPenalty`.** Not verified. It now lives in `agent_settings.extra`; check the Gemini API docs before exposing it.
6. **Is up to ~60 s pickup latency acceptable?** Phase 2 keeps the once-a-minute cron. If an author uploads a document and expects it searchable in seconds, that needs an always-on worker calling `pgmq.read_with_poll` in a loop, outside Vercel's serverless functions. Hosting choice and cost were not researched for this plan.
7. **One queue or one per job type?** Phase 2 uses a single `jobs` queue. If large ingests start delaying small jobs (deletes, settings-triggered work), split into `jobs_ingest` and `jobs_light` and drain light first.
8. **Is v1's current claim logic already safe?** If it uses `FOR UPDATE SKIP LOCKED` plus a stuck-job sweep, the gain from Phase 2 is atomic enqueue, built-in redelivery, a DLQ and dashboard visibility, not a fix for a live bug. Task 12 answers this; it may lower Phase 2's priority.
9. **Why 1536 on desktop?** If the goal is better retrieval, Task 18 tests that directly, and dimension count is a weak proxy for it. If the goal is compatibility with something specific (an OpenAI-style 1536 index, a future sync, a particular model), name it: that changes the candidate list and may make D6's "never exchange vectors" rule worth revisiting.
10. **Is the desktop allowed to call a cloud embedder?** `gemini-embedding-2` at 1536 is the easiest real 1536 option, but it needs a network connection and sends manuscript text to Google. This plan assumes desktop embedding stays local and offline.
11. **What is the weakest machine you support?** Task 18's gate depends on it. A 4B embedder can be fine on a recent Apple-silicon laptop and painful on an 8 GB Windows laptop. [Guessing]; Task 18 measures it.
12. **Fold Phase 2 (queues) into the greenfield migration, or ship it separately?** The plan recommends folding it in (D8 amendment). This needs your call.
13. **Account deletion wipes data.** G1 cascades every table from `auth.users`, so deleting an account removes all of that user's documents, chunks, settings and jobs. If you need a grace period or export first, deletion must go through the backend instead.
14. **Does `db.rs` use UUIDs or integer ids for documents and chunks?** Task 25 Step 2 depends on it, and it is the most expensive thing to change after launch.
15. **End-to-end encrypted backups?** This decides Phase 4's recovery story and your privacy promise. It doesn't need deciding now, but it's worth knowing which way you lean before marketing anything about privacy.