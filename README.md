<p align="center">
  <img src="./writr/src-tauri/icons/128x128.png" alt="Writr icon" width="72" height="72" />
</p>

<h1 align="center">Writr</h1>

<p align="center">
  A local-first desktop writing app for manuscripts, story bibles, and research notes, built with Tauri v2, React, Ollama, and Hono.
</p>

## What it does

Writr keeps long-form writing, reference notes, and AI assistance on the writer's machine. A first-run setup flow connects to a local Ollama instance, pulls `nomic-embed-text` for semantic search, and lets the user pick either a local chat model or a bring-your-own-key cloud provider.

The desktop workspace is split into five areas: Write, Plan, Research, Library, and Settings. Library entries cover story docs, characters, locations, lore, artifacts, research, critiques, editorial notes, and writing tips. File import supports `.txt`, `.md`, and `.docx` files directly in the client.

## Stack

- Desktop shell: Tauri v2 (Rust) with `tauri-plugin-sql` (SQLite), `tauri-plugin-store` (settings), `tauri-plugin-stronghold` (encrypted vault for refresh tokens), and `tauri-plugin-http`.
- Frontend: React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, TanStack Query, React Router, and Valibot.
- Local and cloud AI: LangChain (`@langchain/ollama`, `@langchain/openai`, `@langchain/anthropic`). Local presets include `gemma4:e4b`, `qwen3.5:4b`, `granite4.1:3b`, and `gemma4:e2b`. Cloud providers include Anthropic Claude, Google Gemini, OpenAI, DeepSeek, and xAI Grok.
- Auth API (`backend/`): Hono on Node with Supabase SSR auth, CORS/CSRF protection for Tauri origins, rate limiting, and profile caching.

## Project structure

```text
writr2.0/
├── writr/                  # Tauri v2 desktop app (React + TypeScript)
│   ├── src/
│   │   ├── components/     # Editor, library, setup wizard, and UI components
│   │   ├── lib/            # File/source handlers, Stronghold/store, HTTP client
│   │   ├── pages/          # Setup, workspace, write, plan, research, library, settings
│   │   ├── types/          # Shared TypeScript interfaces
│   │   └── validators/     # Valibot schemas
│   └── src-tauri/          # Rust backend, Tauri plugins, capabilities, icons
├── backend/                # Hono + Supabase authentication API
├── lint/                   # Custom Biome Grit lint rules
├── AGENTS.md               # Coding standards and limits enforced across the repo
└── biome.json              # Shared Biome linter and formatter config
```

## Prerequisites

- Node.js 20+ and Bun (used by Tauri's `beforeDevCommand` and `beforeBuildCommand` in `writr/src-tauri/tauri.conf.json`)
- Rust toolchain and platform dependencies for [Tauri v2](https://v2.tauri.app/start/prerequisites/)
- [Ollama](https://ollama.com/) running locally on `http://127.0.0.1:11434` for local embeddings and local chat models
- A Supabase project for authentication in `backend/`

## Getting started

### 1. Start the auth backend

Create `backend/.env` with your Supabase credentials:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
PORT=3000
# Optional extra origin if running the frontend outside localhost:1420
# WEB_ORIGIN=http://localhost:5173
```

Install dependencies and run the API:

```bash
cd backend
npm install
npm run dev
```

The API listens on `http://localhost:3000`.

### 2. Run the desktop app

```bash
cd writr
bun install
bun run tauri dev
```

Vite serves the frontend on `http://localhost:1420` and Tauri opens the desktop window.

> [!NOTE]
> On first launch, sign in and complete `/setup` to verify Ollama, download `nomic-embed-text` (~270 MB), and choose a local or cloud chat model.

## Scripts and checks

Run from `writr/`:

```bash
bun run dev          # Vite frontend only
bun run build        # Typecheck and production frontend bundle
bun run tauri build  # Build desktop installer
npm run lint         # Biome lint check
npm run lint:fix     # Biome auto-fix
```

Run from `writr/src-tauri/`:

```bash
cargo clippy -- -D warnings
```

Run from `backend/`:

```bash
npm run dev          # Hono dev server with watch
npm run typecheck    # TypeScript check
npm run lint         # Biome lint check
```

## Engineering standards

Repository rules live in [AGENTS.md](./AGENTS.md) and are enforced by Biome (`biome.json`, `lint/`) and Clippy (`writr/src-tauri/Cargo.toml`):

- Validate external inputs at boundaries with Valibot in TypeScript and Serde in Rust.
- Keep functions under 50 lines, files under 500 lines, and cognitive complexity at 15 or below.
- Do not use `useEffect` in React components (enforced by `lint/no-use-effect.grit`); use TanStack Query, event handlers, or derived render state instead.
- Do not use `unwrap()`, `expect()`, or `panic!` in production Rust code.
