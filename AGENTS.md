# AGENTS.md: writr production rules

Rules for humans and AI agents. Lint-enforced rules live in `biome.json`, `lint/*.grit`, `writr/src-tauri/Cargo.toml`, `ruff.toml`, `pyproject.toml`, and `.shellcheckrc`. The rest is enforced by code review.

## Prime rule

ALL DATA CROSSING A BOUNDARY MUST BE VALIDATED. Parse at boundary into a typed value. Trust internal types after the boundary.

Boundaries: API requests, API responses, forms, query parameters, headers, cookies, environment variables, database rows, files, AI model outputs, external services, Tauri IPC calls.

Validation tool: Valibot in TypeScript, Pydantic in Python, Serde in Rust.

## Limits

| Unit | Limit | Enforcing tool |
|---|---|---|
| File lines | 500 lines | Biome, Ruff |
| Function lines | 50 lines | Biome, Ruff |
| Component function | 300 lines | Biome |
| Function parameters | 5 parameters | Biome, Clippy |
| Component props | 5 props, else group into an object | Review |
| Cognitive complexity | 15 score | Biome, Ruff |

## TypeScript and JavaScript

- Run with strict mode enabled in every `tsconfig.json`.
- Do not use `any`. Use `unknown` and narrow the type.
- Do not use non-null assertions (`!`). Use explicit narrowing or guards.
- Do not leave floating promises. Use `await` or `void` explicitly.
- Do not use `@ts-ignore` or `@ts-expect-error` to hide errors.
- Use `===` exclusively. Default to `const`. Do not use `var`, `debugger`, or `alert`.
- Isolate all `process.env` access inside a dedicated `env.ts` file per package. Parse and validate values with Valibot.

## React

- `useEffect` is banned. Enforced by `lint/no-use-effect.grit`.
  - Compute derived state during render.
  - Trigger user side effects in event handlers (`onClick`, `onSubmit`).
  - Reset state when props change using `key={id}` on the element.
  - Fetch data using TanStack Query hooks (`useQuery`, `useMutation`).
  - Subscribe to non-React external stores using `useSyncExternalStore`.
- Do not create async waterfalls. Fetch independent data concurrently with `Promise.all`.
- Do not write inline functions inside lists or tables. Extract item components with dedicated handlers.
- Do not declare React components inside other React components.
- Do not access databases or ORM instances directly in UI components.

## TanStack Query

- Define all query keys through dedicated query key factory objects. Never pass raw string arrays.
- Set an explicit `staleTime` for every query. Do not rely on zero-second defaults for static records.
- Handle errors in UI state using query status flags or error boundaries.
- Invalidate affected query keys inside mutation `onSuccess` handlers.

## Next.js (when using App Router)

- Keep components as Server Components by default.
- Use `"use client"` only for components with state, effects, or browser listeners.
- Validate all route parameters, search parameters, headers, and form bodies with schemas.
- Route handlers must delegate business logic to service layers.

## Hono (`backend/`)

- One `Hono` instance per resource; mount with `app.route()`.
- Define handlers inline; to split them out, use `createFactory().createHandlers()`.
- For RPC, chain routes (`new Hono().get().post()`) and export `type AppType = typeof app`.
- Attach validator middleware to every route that accepts input (`param`, `query`, `header`, `cookie`, `json`, `form`) and read via `c.req.valid()`. Never read raw `c.req.json()`.
- Place authentication in middleware under `backend/src/middleware/`.
- Delegate business logic to services and database calls to repositories.
- Use typed JSON responses via `c.json<T>()`.
- Throw `HTTPException` for expected failures; handle it in `onError`, log unexpected errors, and return a generic 500.
- Register global middleware before routes in order: `requestId` -> `logger` -> `secureHeaders` -> `cors` -> `bodyLimit` -> auth -> routes.
- Security: add `csrf()` when auth uses cookies; set `alg` on JWT middleware and `exp` on tokens; rate limit auth and expensive routes.
- Performance: scope middleware to paths that need it; use `compress()` on runtimes that do not compress automatically (skip on Cloudflare Workers); do not use `timeout()` on streaming responses; run independent I/O with `Promise.all`; use `c.executionCtx.waitUntil()` for edge background work.
- Production: validate env at boot in `env.ts`; close server and DB pool on `SIGTERM` on Node; test routes with `app.request()`, covering 400, 401, and 404 paths.

## Tauri (`writr/src-tauri/`)

- Keep the `#[tauri::command]` surface minimal.
- Treat every command argument as hostile input. Validate every field.
- Never pass user input to shell commands. Banned: `Command::new(user_input)`.
- Apply least privilege to capabilities: grant filesystem, network, and IPC access only when required.

## Rust

- Do not use `unwrap()`, `expect()`, or `panic!` in production code. Allowed only in tests.
- Use `Result<T, E>` for every fallible operation. Propagate errors with `?`.
- Run `cargo clippy -- -D warnings` on every change. It must pass cleanly.
- `unsafe` blocks are denied. Any required exception requires a `// SAFETY:` explanation.

## Python

- Run `ruff check .` and `ruff format --check .` for all Python code.
- Run `mypy .` with strict typing enabled. Untyped functions are forbidden.
- Do not use bare `except:`. Catch explicit exception classes.
- Type hints are mandatory on all parameters and return types.
- Do not use mutable default arguments like `def run(items=[])`.
- Use `pathlib.Path` instead of `os.path`.
- In FastAPI: define request bodies with Pydantic models. Never read raw request dicts. Inject dependencies using `Depends()`.
- In PyTorch: pin seeds with `torch.manual_seed(42)`, `numpy.random.seed(42)`, and `random.seed(42)`. Separate data into train, validation, and test splits. Save training checkpoints.
- In scikit-learn: wrap transformations in `Pipeline()`. Execute `train_test_split()` before fitting any estimator.

## Go

- Run `golangci-lint run` and `go vet ./...` before merging.
- Check every returned error. Do not discard errors with `_`.
- Do not use naked goroutines. Manage lifecycles with `context.Context` and `sync.WaitGroup`.
- Prevent race conditions on shared memory. Run tests with `go test -race ./...`.
- Validate all incoming JSON payloads with explicit structs before processing.

## SQL, PostgreSQL, and SQLite

- Use parameterized queries or prepared statements exclusively. String concatenation in queries is forbidden.
- Add indexes to every foreign key and column used in filters or sort clauses.
- Keep all schema changes in versioned migration files. Never edit production schemas manually.
- For SQLite: run in WAL mode (`PRAGMA journal_mode=WAL;`). Set a busy timeout.
- For PostgreSQL: enable Row Level Security (RLS) on every application table. Restrict service role credentials to secure server environments.

## Shell and Bash scripts

- Begin every script with `#!/usr/bin/env bash`.
- Set strict execution flags at the start: `set -euo pipefail`.
- Quote all variable expansions: `"$file"`, `"$target"`.
- Run `shellcheck` against every script. Fix all reported warnings.

## AI and LLM outputs

- Treat all LLM outputs as untrusted external data.
- Parse LLM outputs with structured schemas (Valibot or Pydantic) before using them in application logic.
- Enforce timeouts on all LLM API calls.
- Wrap model requests in retry handlers with exponential backoff.

## UI and UX standards (ui-ux-pro-max standard)

- Maintain a minimum text contrast ratio of 4.5:1 against backgrounds.
- Maintain interactive touch targets of at least 44x44px with 8px minimum spacing.
- Retain visible focus rings. If removing the browser outline, supply a `:focus-visible` replacement.
- Interactive controls must respond to tap and keyboard. Hover-only interactions are forbidden.
- Do not use raw hex colors in components. Use semantic CSS variables and design tokens.
- Do not use emoji as UI icons. Use SVG icons exclusively.
- Every form field requires a visible `<label>`, helper text, and inline error placement.
- Prevent layout shifts. Cumulative layout shift must remain below 0.1. Reserve dimensions for media and dynamic elements.
- Honor `prefers-reduced-motion` in transitions and animations.
## tests
## Mathematical proof-driven development

Every non-trivial function, feature, or algorithm must be grounded in stated
mathematical properties. Proofs here mean explicit, checkable specifications —
preconditions, postconditions, and invariants — not prose hand-waving.

### Design phase: prove before you implement

- Before writing an algorithm, state the properties it must satisfy.
- Define preconditions (what must hold on input), postconditions (what must
  hold on output), and loop/state invariants (what must hold at every step).
- Encode these properties as executable predicates where possible.
- Do not start implementation until the postconditions are written down.

Example — a sorting algorithm must satisfy two requirements:

1. Permutation property: the output is a permutation of the input — every
   element appears with the same multiplicity, no elements added or lost.
2. Order property: for all indices `i < j`, `output[i] <= output[j]`.

Any implementation is incorrect if it violates either property, regardless of
how it behaves on example inputs.

### Testing phase: test against the properties

- Derive test cases from the stated properties, not from arbitrary examples.
- Cover: boundary values, invariant violations, empty/singleton/duplicate
  inputs, and the failure modes implied by each precondition.
- Prefer property-based tests over hand-picked cases where a property can be
  expressed generically. Recommended libraries:
  - TypeScript: `fast-check`
  - Python: `hypothesis`
  - Rust: `proptest`
  - Go: `gopter` / `testing/quick`
- Each test must name the property it verifies and fail with a counterexample
  when the property is violated.
- A feature is not complete until every stated postcondition has at least one
  test that would fail if the postcondition were broken.
## Rules for AI agents

AI agents must not:
- use `useEffect`
- use `any` or `unwrap()`
- disable lint rules or suppress compiler errors
- leave stub or TODO implementations
- duplicate existing abstractions
- swallow errors silently
- exceed the limits table
- hardcode secrets or credentials
- rely on mutable global variables
- claim commands pass without printing verification output
- implement an algorithm without first writing down its required properties
- claim a function is correct on the basis of example inputs alone
- write a test that asserts only a concrete output when a general property
  can be stated instead

AI agents must:
- validate all data at boundaries
- enforce strong static typing
- write unit tests for business logic
- prefer pure functions and composition
- explain architectural choices concisely
- run linters and tests to verify work before declaring completion
- state preconditions, postconditions, and invariants for every non-trivial
  algorithm before implementing it
- derive tests from the stated mathematical properties, not from ad-hoc
  examples
- use property-based testing where a property can be expressed generically
- prove loop and state invariants hold at every step, not only at exit
- reject any implementation that violates a stated postcondition even if all
  example tests pass

## Commands

```sh
npm run lint                  # in backend/ or writr/
npm run lint:fix              # in backend/ or writr/
cargo clippy -- -D warnings   # in writr/src-tauri/
ruff check .                  # Python
mypy .                        # Python
shellcheck **/*.sh            # Shell
npx fast-check              # TypeScript property-based tests (via test runner)
pytest --hypothesis-profile=ci   # Python property-based tests
cargo test --features proptest   # Rust property-based tests
```
