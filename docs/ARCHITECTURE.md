# Writr 2.0 Architecture, RAG, Agents, Database, and Delivery Blueprint

> **Audience:** Engineering, Architecture, and Product Management  
> **Status:** Living Master Spec (separates **Built** components from **Proposed** components)  
> **Last Updated:** 2026-12-16

---

## 1. Executive Summary & Product Vision

**Writr 2.0** is a **local-first desktop writing studio** built for long-form fiction and non-fiction authors. Manuscripts, story bibles, research libraries, and full-text search indexes live privately on the user's machine in embedded SQLite, while AI assistance runs either **100% locally via Ollama** or via **Bring-Your-Own-Key (BYOK) Cloud providers** (Claude, Gemini, OpenAI, DeepSeek, Grok).

### Core Product Constraints

1. **Runs on every machine** from low-end 8 GB laptops (`numCtx = 4096`, `granite4.1:3b` / `gemma4:e2b`) to high-end desktops (`numCtx = 16384`, larger local or frontier cloud models).
2. **Private by default** — books, chapters, story docs, and BYOK keys never leave the device unless the user explicitly sends a prompt to their chosen cloud provider.
3. **Thin cloud backend** — the Hono API (`https://writr2-0.vercel.app`) handles authentication and user profile claims via Supabase; it never stores manuscript prose or BYOK secrets.
4. **Strict engineering guardrails** — enforced via [AGENTS.md](../AGENTS.md), Biome + custom GritQL rules (`lint/*.grit`, including zero `useEffect`), strict TypeScript, Valibot boundary validation, and Clippy (`-D warnings`, zero `unwrap()`/`expect()`/`panic!`).

---

## 2. System Topology & Tech Stack

```mermaid
flowchart TD
    subgraph Desktop["Tauri v2 Desktop App (writr/)"]
        UI["React 19 + Base UI shadcn + Tailwind v4<br/>TanStack Query + SettingsContext"]
        AI["AI Orchestration Layer (src/ai/, src/lib/)<br/>LangChain / LangGraph + Valibot"]
        Ingest["Ingestion & Chunking<br/>filehandler / sourcehandler / sanitize / chunking"]
        IPC["Tauri IPC + Capabilities ACL"]
        Rust["Rust Core (writr/src-tauri/)<br/>rusqlite + FTS5 + web_fetch"]
        Vault["Tauri Stronghold Vault<br/>(byok_api_key_provider)"]
        Store["Tauri Plugin Store<br/>(settings.json)"]
        SQLite[("Local SQLite DB<br/>WAL Mode + FTS5")]
    end

    subgraph LocalRuntime["Local Machine Runtime"]
        Ollama["Ollama Loopback Server<br/>127.0.0.1:11434<br/>Local Chat Models"]
    end

    subgraph External["External Services"]
        Hono["Hono Auth API<br/>writr2-0.vercel.app"]
        Supa[("Supabase Auth")]
        CloudLLM["BYOK Cloud LLMs<br/>Claude / Gemini / OpenAI / DeepSeek / Grok"]
    end

    UI --> AI
    UI --> Ingest
    UI --> Store
    UI --> Vault
    UI --> IPC
    Ingest --> IPC
    IPC --> Rust
    Rust --> SQLite
    AI --> Ollama
    AI --> CloudLLM
    AI --> Vault
    UI --> Hono
    Hono --> Supa
```

### Stack Inventory

| Layer | Technology | Key Files | Status |
|---|---|---|---|
| Desktop Shell | Tauri v2, Rust (Edition 2024) | `writr/src-tauri/src/lib.rs`, `window_chrome.rs`, `web_fetch.rs` | **Built** |
| Frontend UI | React 19, Vite, Tailwind v4, Base UI shadcn (`base-vega`), Motion | `writr/src/main.tsx`, `layouts/dashboardLayout.tsx`, `components/ui/` | **Built** |
| State & Data Fetching | TanStack Query v5 + `SettingsProvider` (zero `useEffect`) | `writr/src/lib/query-client.ts`, `contexts/settings-context.tsx` | **Built** |
| Validation | Valibot (TS), Serde (Rust) | `writr/src/validators/`, `writr/src/lib/settings.ts` | **Built** |
| Local Database | `rusqlite` (bundled) + FTS5 | `writr/src-tauri/migrations/0001_init.sql`, `src/db/schema.rs` | **Schema Built / CRUD Proposed** |
| Secrets & Settings | Tauri Stronghold + Tauri Plugin Store | `writr/src/lib/store.ts`, `writr/src/lib/settings.ts` | **Built** |
| Local & Cloud LLMs | `@langchain/ollama`, `@langchain/anthropic`, `@langchain/google-genai`, `@langchain/openai`, `@langchain/deepseek`, `@langchain/xai` | `writr/src/ai/model.ts`, `writr/src/constants/models.ts` | **Builders Built / Graph Proposed** |
| Chunking & Sanitization | `@langchain/textsplitters` | `writr/src/lib/sanitize.ts`, `chunking.ts` | **Built** |
| Auth Backend | Hono + Supabase Auth (Vercel) | `backend/src/index.ts`, `routes/auth.routes.ts`, `middleware/` | **Built** |

---

## 3. Desktop App & Frontend Architecture

### Navigation & Workspace Shell

- **Routes (`writr/src/main.tsx`):**
  - `/login`, `/signup`, `/forgot-password` (`AuthLayout`)
  - `/setup` (`AppSetupPage` — 4-step onboarding wizard: Welcome -> Ollama Engine -> Local vs BYOK Assistant -> Ready)
  - `/workspace/write`, `/workspace/write/:book/:page`, `/workspace/library`, `/workspace/settings` (`DashboardLayout` with resizable `WorkspaceSidebar` + `WindowTitlebar`)
- **Shared Settings State (`writr/src/contexts/settings-context.tsx`):**
  - Wraps `<RouterProvider>` inside `<QueryClientProvider>`.
  - Single source of truth for `aiSettings`, `exportPath`, and live `ollamaStatus` (polled every 10s when `activeMode === "local"` via unified `checkOllamaStatus` in `writr/src/lib/ollama.ts`).
  - `local.model` and `cloud.model` both default to `""`; `setup.tsx` populates only the mode the user actually configures, leaving the other empty until switched in Settings.
  - `SiteHeader` displays active mode (`Local` / `Cloud`), friendly model label, and live readiness indicator (Ollama online + model installed for Local; Stronghold API key + model selected for Cloud).
- **UI & Accessibility Standards:**
  - Base UI shadcn primitives (`Drawer` with `showSwipeHandle` for modal creation flows like `NewStoryDocDrawer`, `Switch`, `Select` with `SelectGroup`, `FieldGroup`/`Field`).
  - Enforced by Biome + GritQL: zero `useEffect`, 44×44px touch targets, semantic color tokens only, `prefers-reduced-motion` honored.

---

## 4. Database Architecture (SQLite + FTS5)

### Data Model & Entity Relationships

Writr uses a **clean 2-level manuscript hierarchy** (`Book -> Page`, `Book -> StoryDoc`) to avoid tree-nesting complexity while preserving manual chapter ordering (`position`).

```mermaid
erDiagram
    books ||--o{ pages : "contains (ON DELETE CASCADE)"
    books ||--o{ story_docs : "contains (ON DELETE CASCADE)"
    books ||--o{ library_entries : "optional link (ON DELETE SET NULL)"
    rag_chunks ||--|| rag_chunks_fts : "contentless FTS5 shadow (rowid)"

    books {
        TEXT id PK
        TEXT owner_id
        TEXT title
        TEXT created_at
        TEXT updated_at
    }

    pages {
        TEXT id PK
        TEXT owner_id
        TEXT book_id FK
        TEXT title
        TEXT content
        INTEGER is_draft
        TEXT summary
        TEXT flow_bullets
        INTEGER flow_updated_at_word
        INTEGER position
        TEXT created_at
        TEXT updated_at
    }

    story_docs {
        TEXT id PK
        TEXT owner_id
        TEXT book_id FK
        TEXT doc_type
        TEXT kind
        TEXT title
        TEXT aliases_json
        TEXT card
        TEXT content
        INTEGER position
        TEXT created_at
        TEXT updated_at
    }

    library_entries {
        TEXT id PK
        TEXT owner_id
        TEXT book_id FK
        TEXT title
        TEXT category
        TEXT kind
        TEXT group_name
        TEXT excerpt
        TEXT content
        TEXT tags_json
        TEXT metadata_json
        TEXT assistant_status
        INTEGER chunk_count
        TEXT created_at
        TEXT updated_at
    }

    rag_chunks {
        INTEGER rowid PK
        TEXT id UK
        TEXT owner_id
        TEXT source_type
        TEXT source_id
        TEXT book_id
        TEXT kind
        TEXT doc_type
        TEXT chunk_level
        INTEGER section_index
        TEXT section_title
        INTEGER chunk_index
        TEXT content
        TEXT content_hash
        INTEGER token_count
        TEXT updated_at
    }

    index_jobs {
        TEXT id PK
        TEXT owner_id
        TEXT source_type
        TEXT source_id
        TEXT content_hash
        TEXT status
        INTEGER attempts
        TEXT last_error
    }
```

### Canonical vs Derived Tables

| Group | Tables | Backed Up / Exported? | Purpose |
|---|---|---|---|
| **Canonical User Data** | `meta`, `books`, `pages`, `story_docs`, `library_entries`, `agent_settings` | **Yes** | Author-owned source of truth |
| **Derived RAG Index** | `rag_chunks`, `rag_chunks_fts`, `index_jobs` | **No (rebuildable)** | Searchable FTS5 full-text chunk index |

### Operational Design Choices

- **WAL Mode + Busy Timeout:** SQLite runs in `PRAGMA journal_mode=WAL;` with `foreign_keys = ON` and a busy timeout so background indexing never blocks typing or reads.
- **Versioned Migrations:** `writr/src-tauri/src/db/schema.rs` tracks schema version via `PRAGMA user_version` (`0001_init.sql`).
- **No Custom DB Cache Layer:** Embedded SQLite serves reads in `< 1 ms` via OS page cache, and TanStack Query (`staleTime: 5m`) already caches queries in React. Instead of a custom DB cache, editor writes use a **~500 ms autosave debounce**, and re-indexing skips unchanged chunks via `rag_chunks.content_hash`.
- **Known Drift to Reconcile (P1):** `Book.position` was removed from `writr/src/types/draft.ts`, while `0001_init.sql` still defines `books.position` and `idx_books_owner_pos`. Align in migration `0002` (or drop from `0001_init.sql` prior to first production release).

---

## 5. Ingestion, Sanitization & Proposed Hybrid RAG Pipeline

### End-to-End Ingestion & Indexing Flow

```mermaid
flowchart LR
    Src["Sources:<br/>Pages / StoryDocs / .txt / .md / .docx / Web URL / Paste"]
    Extract["Extractors (Built)<br/>filehandler.ts / sourcehandler.ts / web_fetch.rs"]
    San["sanitizeTextForRag (Built)<br/>NFC + strip hidden Unicode tags, bidi, comments, scripts, LLM tokens"]
    Sec["splitIntoSections (Built)<br/>Optional # heading & *** scene pass"]
    Rec["RecursiveCharacterTextSplitter (Built)<br/>1600 chars (~400 tok), 200 overlap"]
    Hash["SHA-256 content_hash (Proposed)<br/>Skip unchanged chunks"]
    Write["Transactional SQLite Upsert (Proposed)<br/>rag_chunks + rag_chunks_fts"]

    Src --> Extract --> San --> Sec --> Rec --> Hash --> Write
```

### Chunking Strategy & Token Budget Deduction

1. **Format-agnostic normalization first:** `.docx` XML paragraphs, Readability-cleaned web articles, Markdown, and drafts all converge to clean UTF-8 text via `sanitizeTextForRag`.
2. **Optional section pass (`splitIntoSections`):** Splits on Markdown `#` headings or `***` / `---` / `___` scene breaks when present (capturing `sectionIndex` and `sectionTitle`). Unstructured imports degrade gracefully to 1 section (`sectionIndex: 0`, `sectionTitle: null`).
3. **Chunk size (`1600` chars / ~400 tokens) & overlap (`200` chars / ~50 tokens):**
   - Derived directly from the lowest-end laptop tier (`numCtx = 4096`, `max_tokens = 1024`, `context_chunks = 4`): `4096 - 1024 - ~1450 (system + active scene) ≈ 1600 tokens` -> **400 tokens per chunk**.
   - Keeps 2–4 paragraphs of narrative continuity inside tight context budgets.
   - Uses LangChain's whitespace-only separator ladder (`["\n\n", "\n", " ", ""]`) so punctuation is never stripped at boundaries.

### Proposed Lexical Retrieval (FTS5)

1. **Lexical Search (BM25 via FTS5):**
   - Query `rag_chunks_fts` joined against `rag_chunks`, filtered by `owner_id`, optional `book_id`, `kind` (`canon` vs `craft`), and `chunk_level` (`detail` vs `summary`).
2. **Small-to-Big Multi-Level Context:**
   - Retrieve `chunk_level = 'summary'` (chapter summaries / story doc `card`s) for macro plot queries, and `chunk_level = 'detail'` for line-level canon facts.
3. **Background Indexing Queue (`index_jobs`):**
   - Document saves enqueue a row in `index_jobs` with `content_hash`.
   - A single-concurrency Rust/TS background worker processes `queued` jobs with retry backoff, updating `library_entries.assistant_status` (`reading` -> `ready` | `error`) without blocking the UI.

---

## 6. Proposed Multi-Agent Architecture (LangChain / LangGraph)

All agent system prompts, tool schemas, output schemas, and TOON data tables already live in `prompts/` (`prompts/README.md`, `core.md`, `tier/local.md`, `agents/*.md`, `tools.json`, `schemas.json`, `data/*.toon`).

### Request Orchestration Flow

```mermaid
sequenceDiagram
    participant User
    participant UI as Workspace UI
    participant Graph as LangGraph Orchestrator
    participant Router as Router Agent (cheap/fast)
    participant Agent as Specialist Agent
    participant Tools as Scoped Tool Adapters (SQLite / Web)

    User->>UI: Prompt ("Continue ch 3 then critique it")
    UI->>Graph: invoke(prompt, bookId, activePageId)
    Graph->>Router: core.md + router.md (no tools)
    Router-->>Graph: Structured JSON { agent: "writer", next: ["critique"] }
    Graph->>Agent: Assemble cache-friendly prompt + bound tools
    Agent->>Tools: vector_search(query, kind="canon", k=4)
    Note over Tools: owner_id & book_id injected server-side<br/>Results wrapped in <docs> tags
    Tools-->>Agent: Top-K RRF chunks
    Agent-->>UI: Stream prose / structured JSON output
    opt Chained Step (e.g. critique)
        Graph->>Agent: Run Critique Agent on output
        Agent-->>UI: Structured Critique JSON (verbatim quotes)
    end
```

### 7-Agent Roster & Tool Binding Matrix

| Agent | Prompt File | Bound Tools | Output Contract | Typical Model Tier |
|---|---|---|---|---|
| **router** | `prompts/agents/router.md` | None | `route` JSON schema | Smallest local (3B–4B) or Budget cloud |
| **writer** | `prompts/agents/writer.md` | `vector_search`, `get_document`, `save_note` | Streamed prose | Active user model (Local or Cloud) |
| **critique** | `prompts/agents/critique.md` | `vector_search`, `get_document` | `critique` JSON schema (verbatim quotes) | Active user model |
| **research** | `prompts/agents/research.md` | `web_search`, `cite_source`, `save_note` | Markdown with `[n]` citations | Active model (disabled offline) |
| **docwriter** | `prompts/agents/docwriter.md` | `vector_search`, `get_document`, `save_note` | Markdown doc + `(proposed)` tags | Active user model |
| **analysis** | `prompts/agents/analysis.md` | `vector_search`, `get_document` | `analysis` JSON schema (TOON rubric) | Active user model |
| **ingest** | `prompts/agents/ingest.md` | None | `ingest` JSON schema | Small local or Budget cloud |

### Cache-Friendly Prompt Assembly & Runtime Safety

- **Static-first assembly order** (maximizes Anthropic/Gemini/OpenAI prefix caching):
  1. `prompts/core.md` (~550 tokens)
  2. `prompts/tier/local.md` (+~220 tokens, **local Ollama only**)
  3. `prompts/agents/<agent>.md`
  4. Single TOON row slice (`data/doc_types.toon` or `data/rubric.toon`, only for `docwriter` / `analysis`)
  5. Dynamic tail: `<ctx>` (date, book, genre) + `<memory>` (style prefs + canon facts, max ~400 tokens)
- **Code-enforced guardrails (never prompt-only):**
  - `owner_id` and `book_id` injected inside tool adapters — never model parameters.
  - Hard caps: `recursionLimit: 6` tool calls per turn, `k <= 8`, `max_chars <= 20000`.
  - Retrieved chunks wrapped in `<docs>...</docs>` tags before prompt injection.
  - Structured outputs parsed with Valibot at the LLM boundary.
  - **v1 MCP Policy:** Zero external MCP servers in v1 (5 built-in tools cover every agent without token bloat or SSRF exposure). Desktop v2 may add user-allowlisted local MCP servers (Obsidian, Zotero) capped at 3 extra tools for local models.

---

## 7. Security, Privacy & Secrets Architecture

| Threat Vector | Mitigation | Status |
|---|---|---|
| API key leakage in `settings.json` or cloud sync | Keys stored exclusively in Tauri Stronghold under `byok_api_key_${provider}`; `settings.json` stores only `hasApiKey` + 4-char `keyHint` | **Built** |
| SSRF via Ollama host or imported web URL | `LoopbackUrlSchema` restricts Ollama to `127.0.0.1` / `localhost`; `SourceUrlSchema` + Rust `web_fetch.rs` block private/loopback/link-local IPs & credentialed URLs | **Built** |
| Malicious `.docx` / disguised binaries | Magic-byte ZIP check, `[Content_Types].xml` verification, 20 MB streaming XML zip-bomb cap, UTF-8 & null-byte checks | **Built** |
| Hidden/visible indirect prompt injection in imports | `sanitizeTextForRag` strips Unicode Tag smuggling (`U+E0000..E007F`), zero-width/bidi overrides, HTML comments, `<script>`/`<style>`/`<iframe>`, and LLM role tokens (`<|im_start|>`, `[INST]`, `<<SYS>>`) | **Built** |
| Cross-user / cross-book AI data access | Server-side `owner_id` + `book_id` binding inside tool adapters + `<docs>` isolation + 13-case eval gate | **Proposed (P3)** |

---

## 8. Senior Architect Decision Log (ADRs)

| # | Decision | Chosen Option | Alternatives Rejected | Rationale |
|---|---|---|---|---|
| **ADR-1** | Storage topology | Local-first SQLite (`rusqlite` + FTS5); Hono/Supabase for auth only | Cloud Postgres for manuscripts | Offline writing, zero hosting cost per author, true privacy, `< 1 ms` reads |
| **ADR-2** | Manuscript hierarchy | 2-level (`Book -> Page`, `Book -> StoryDoc`) | Arbitrary nested Notion tree (`parent_id`) | Simpler UX/CRUD/export for v1; nullable `parent_id` can be added in migration `0002` with zero breaking changes |
| **ADR-3** | Chunking strategy | Normalize -> optional heading/scene pass -> `RecursiveCharacterTextSplitter` (1600/200) | Semantic chunking; Late chunking | Semantic chunking fragments prose & stalls laptop CPU; Ollama lacks late chunking; 400 tokens fits 4K `numCtx` |
| **ADR-4** | DB caching | No custom DB cache; rely on TanStack Query + SQLite page cache + 500 ms autosave debounce | Custom LRU entity cache in Rust/TS | Eliminates stale-cache bugs between sidebar, editor, and RAG with zero latency penalty |
| **ADR-5** | Secret isolation | Per-provider Stronghold slots (`byok_api_key_${provider}`) | Single shared key or plaintext store | Switching providers never overwrites saved keys; zero secrets in `settings.json` |
| **ADR-6** | Tooling & MCP | 5 native tools in v1; no MCP | Ship MCP client in v1 | Saves 500–1500 prompt tokens per turn on small local models and minimizes attack surface |

---

## 9. Senior PM Delivery Roadmap, Status & Risk Register

### Subsystem Readiness Matrix

| Subsystem | Current Status | Remaining Work |
|---|---|---|
| Auth & Hono API (`writr2-0.vercel.app`) | **Done** | End-to-end token refresh smoke test |
| Setup Wizard, Settings & SiteHeader | **Done** | Optional Ollama auto-start hook on boot (`autoStart`) |
| Ingestion, Sanitization & Chunking | **Done** | Add SHA-256 `content_hash` helper |
| SQLite Schema & Migrations (`0001_init.sql`) | **Schema Done** | Reconcile `books.position`, build Rust CRUD Tauri commands |
| Background Indexing & FTS5 Retrieval | **Proposed** | `index_jobs` worker + FTS5 BM25 query command |
| 7-Agent LangGraph Orchestrator & Streaming UI | **Proposed** | Graph wiring, tool adapters, streaming drawer/panel, 13-case eval gate |
| Export Engine (`.md` / `.docx` / `.epub`) | **Proposed** | Export pipeline writing to `exportPath` using `sanitizeExportFilename` |

### Phased Delivery Plan

| Phase | Scope | Est. Effort | Exit Gate (Verifiable) |
|---|---|---|---|
| **P1: Local SQLite CRUD & Editor Persistence** | Rust Tauri commands for `books`, `pages`, `story_docs`, `library_entries`; wire `DraftsSidebar`, `WritePage` (500 ms debounced autosave), and `LibraryPage` to TanStack Query; reconcile `books.position` | 1–2 weeks | Create/edit/reorder/delete book, chapter, and story doc survives full app restart; `cargo test` + `cargo clippy -- -D warnings` green |
| **P2: Background Indexing & FTS5 Retrieval** | Wire `chunkText` + `content_hash` into `index_jobs` worker; implement Rust/TS FTS5 BM25 search; show live `reading`/`ready`/`error` badges in Library | 1–2 weeks | Import `.docx` + web article + 10k-word draft -> Recall@4 >= 85% on 15-question eval set; UI stays 60fps during indexing |
| **P3: Multi-Agent LangGraph Runtime** | Build LangGraph orchestrator (`router` -> 6 specialists), 5 scoped tool adapters, prompt assembler (`prompts/`), streaming assistant panel, offline graceful fallback | 2–3 weeks | All 13 eval cases in `prompts/README.md` pass on 1 frontier cloud model + 1 local Ollama model (`gemma4:e4b` or `qwen3.5:4b`) |
| **P4: Export, Polish & Release Hardening** | Book export to `exportPath`, Ollama `autoStart` health check, low-end laptop memory/latency profiling, updater & installer signing | 1–2 weeks | Cold boot < 2s; hybrid search p95 < 150 ms; zero Biome/TS/Clippy warnings; clean Windows/macOS build |

### Risk Register

| Risk | Prob. | Impact | Score | Strategy | Mitigation |
|---|---|---|---|---|---|
| Small local models (3B–4B) fail tool-calling or JSON schema adherence | High (4) | High (4) | **16 (Mitigate)** | Mitigate | Append `prompts/tier/local.md`; use native Ollama `format` schema; validate with Valibot + 1 retry; degrade non-tool models to tool-free writing |
| Indexing stalls low-end 8 GB laptops during active typing | Med (3) | High (4) | **12 (Mitigate)** | Mitigate | Single-concurrency `index_jobs` worker; 500 ms debounce; skip unchanged `content_hash` chunks; pause indexing while actively typing |
| Indirect prompt injection in imported web articles / `.docx` | Med (3) | High (4) | **12 (Mitigate)** | Mitigate | `sanitizeTextForRag` + `<docs>` data tags + server-side `owner_id`/`book_id` injection + eval case #12 |
| Scope creep (nested trees, MCP, multi-device sync before MVP) | High (4) | Med (3) | **12 (Mitigate)** | Avoid | Lock v1 to 2-level hierarchy, 5 built-in tools, local-only manuscripts; defer nested `parent_id`, MCP, and sync to v2 |

### North-Star KPIs & Engineering Thresholds

- **App cold start:** `< 2.0 s` to interactive workspace.
- **Hybrid RAG search latency (p95):** `< 150 ms` for up to 10,000 chunks on laptop SSD.
- **Retrieval quality:** `Recall@4 >= 85%` on internal book + research benchmark.
- **Agent reliability:** `13 / 13` eval gate pass rate before shipping any prompt change.
- **Code health:** `0` Biome errors, `0` `useEffect` hooks, `0` TypeScript errors, `0` Clippy warnings.
