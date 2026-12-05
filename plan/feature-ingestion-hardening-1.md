---
goal: Harden file import, web source fetch, and text ingestion against malicious inputs
version: 1.0
date_created: 2026-12-02
last_updated: 2026-12-02
owner: Writr Engineering
status: 'Completed'
tags: ['feature', 'security', 'ingestion', 'validation']
---

# Introduction

![Status: Completed](https://img.shields.io/badge/status-Completed-brightgreen)

This plan hardens Writr's three ingestion boundaries (`filehandler.ts`, `sourcehandler.ts`, and `handleTextInput`) plus export filename sanitization using targeted controls from the OWASP File Upload Cheat Sheet, OWASP Input Validation Cheat Sheet, and Microsoft Win32 File Naming guidelines. It addresses desktop-specific threats (`.docx` zip bombs, binary-as-text uploads, SSRF bypasses, MIME spoofing, hidden Unicode overrides, and Windows reserved filenames) without adding server-side bloat.

## 1. Requirements & Constraints

- **REQ-001**: Reject `.docx` archives whose `word/document.xml` exceeds `20 * 1024 * 1024` bytes uncompressed or that lack `[Content_Types].xml`.
- **REQ-002**: Reject `.txt` and `.md` files containing invalid UTF-8 sequences or null bytes (`0x00`).
- **REQ-003**: Enforce an exact allowlist check (`text/html`, `application/xhtml+xml`) on the parsed MIME type of fetched web responses.
- **REQ-004**: Normalize all ingested text to Unicode `NFC`, strip null bytes and bidirectional override characters (`U+202A` to `U+202E`, `U+2066` to `U+2069`), and cap output at `2_000_000` characters.
- **REQ-005**: Provide a pure Windows-safe filename sanitizer for future disk exports that strips forbidden Win32 characters, traversal tokens, trailing dots/spaces, and reserved device names.
- **SEC-001**: Reject URLs containing embedded credentials (`username` or `password`) and IPv6 local or IPv4-mapped addresses (`fc00::/7`, `fe80::/10`, `::ffff:`).
- **SEC-002**: Keep `maxRedirections: 0` and `credentials: "omit"` on `@tauri-apps/plugin-http` fetches.
- **CON-001**: Follow `AGENTS.md` limits: max 50 lines per function, max 500 lines per file, max 5 parameters, cognitive complexity 15 or below, no `any`, no non-null assertions (`!`), and Valibot validation at all boundaries.
- **GUD-001**: Do not add heavy third-party MIME-sniffing or antivirus dependencies; use Web APIs (`TextDecoder`, `DOMParser`, `URL`) and existing `fflate` and `valibot`.
- **PAT-001**: Mirror the existing `constants/` -> `validators/` -> `lib/` module layout used by `filehandler` and `sourcehandler`.

## 2. Implementation Steps

### Implementation Phase 1

- GOAL-001: Harden `.txt`, `.md`, and `.docx` ingestion in `filehandler`.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-001 | Update `writr/src/constants/filehandler.ts`: add `DOCX_CONTENT_TYPES_PATH = "[Content_Types].xml"`, `MAX_DOCX_XML_BYTES = 20 * 1024 * 1024`, `MAX_EXTRACTED_CHARS = 2_000_000`, and `ALLOWED_MIME_TYPES` map per extension (`txt`, `md`, `docx`). | | |
| TASK-002 | Update `writr/src/validators/filehandler.ts`: add an advisory MIME check on `FileOptionsSchema` allowing empty `file.type === ""` or membership in `ALLOWED_MIME_TYPES[extension]`. | | |
| TASK-003 | Update `extractDocxText` in `writr/src/lib/filehandler.ts`: filter `fflate` entries to `DOCX_DOCUMENT_PATH` and `DOCX_CONTENT_TYPES_PATH` only when `entry.originalSize <= MAX_DOCX_XML_BYTES`; throw if `[Content_Types].xml` is missing or `documentBytes.byteLength > MAX_DOCX_XML_BYTES`. | | |
| TASK-004 | Add `readUtf8Text(file: File): Promise<string>` in `writr/src/lib/filehandler.ts`: read `Uint8Array`, reject if any byte is `0x00`, decode with `new TextDecoder("utf-8", { fatal: true })`, and use it for `.txt` and `.md` in `importFile`. | | |

### Implementation Phase 2

- GOAL-002: Harden URL validation, MIME parsing, and Markdown extraction in `sourcehandler`.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-005 | Update `writr/src/constants/sourcehandler.ts`: append IPv6 local and mapped regexes (`/^\[?fc/i`, `/^\[?fd/i`, `/^\[?fe[89ab]/i`, `/^\[?::ffff:/i`) to `BLOCKED_HOST_REGEXES`, add `ALLOWED_HTML_MIME_TYPES = new Set(["text/html", "application/xhtml+xml"])`, and add `MAX_EXTRACTED_CHARS = 2_000_000`. | | |
| TASK-006 | Update `SourceUrlSchema` in `writr/src/validators/sourcehandler.ts`: reject URLs where `parsed.username.length > 0 || parsed.password.length > 0`. | | |
| TASK-007 | Update `fetchHtml` in `writr/src/lib/sourcehandler.ts`: parse MIME via `contentType.split(";")[0]?.trim().toLowerCase() ?? ""` and check `ALLOWED_HTML_MIME_TYPES.has(mimeType)` instead of `.includes()`. | | |
| TASK-008 | Update `writr/src/lib/sourcehandler.ts`: remove unused `ALLOWED_PROTOCOLS` and `BLOCKED_HOST_REGEXES` imports, change line 15 to `import type`, skip nested `<p>` inside `<li>`/`<blockquote>` in `htmlToMarkdown`, and strip `[style*="display:none"]` and `[style*="display: none"]` nodes. | | |

### Implementation Phase 3

- GOAL-003: Add shared text canonicalization and Win32 export filename sanitization.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-009 | Create `writr/src/lib/sanitize.ts` with `normalizeIngestedText(text: string, maxChars: number): string` (NFC normalization, strips `\0` and `[\u202A-\u202E\u2066-\u2069]`, throws or caps above `maxChars`) and `sanitizeExportFilename(rawName: string): string` (strips `/`, `\`, `..`, `<>:"/\|?*`, `0x00-0x1F`, trailing dots/spaces, prefixes reserved Win32 names `CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9]`, caps at 120 chars, defaults to `"untitled"`). | | |
| TASK-010 | Call `normalizeIngestedText(..., MAX_EXTRACTED_CHARS)` at the exit of `importFile` (`writr/src/lib/filehandler.ts`), `fetchWebSource`, and `handleTextInput` (`writr/src/lib/sourcehandler.ts`). | | |

### Implementation Phase 4

- GOAL-004: Verify types, lint rules, and security edge cases.

| Task | Description | Completed | Date |
|------|-------------|-----------|------|
| TASK-011 | Run Biome (`biome check`) on all touched files and TypeScript (`tsc -p writr/tsconfig.json --noEmit`); confirm zero errors and compliance with 50-line and complexity-15 limits. | | |
| TASK-012 | Add unit tests covering: `.docx` zip-bomb rejection, missing `[Content_Types].xml`, binary-renamed-to-`.txt` rejection, `SourceUrlSchema` credential and IPv6 blocks, exact `content-type` parsing, bidi/null stripping, and Win32 reserved filename sanitization (`CON.txt`, `NUL`, trailing dots, `../a`). | | |

## 3. Alternatives

- **ALT-001**: Add `file-type` npm package for magic-byte detection across 50+ formats. Rejected because Writr only supports `.txt`, `.md`, and `.docx`, and `ZIP_MAGIC` plus fatal UTF-8 covers all three with zero added dependencies.
- **ALT-002**: Move web fetching to the Hono backend (`backend/`) for server-side DNS-pinning. Rejected for desktop because it introduces cloud SSRF risk, triggers datacenter IP blocks, adds JSDOM server overhead, and breaks local-first offline-from-API usage.
- **ALT-003**: Integrate antivirus scanning on uploaded files. Rejected because Writr is a single-user local desktop app that only extracts plain text and Markdown into SQLite and never executes or redistributes uploaded binaries.

## 4. Dependencies

- **DEP-001**: `fflate` (`^0.8.3`, installed in `writr/package.json`) for filtered `.docx` ZIP extraction and `entry.originalSize` inspection.
- **DEP-002**: `valibot` (`^1.5.0`, installed in `writr/package.json`) for boundary validation schemas.
- **DEP-003**: `@mozilla/readability` (must be installed in `writr/package.json` if not yet present) for article extraction in `sourcehandler.ts`.
- **DEP-004**: `@tauri-apps/plugin-http` (`^2.9.0`, installed in `writr/package.json`) for desktop HTTP requests.

## 5. Files

- **FILE-001**: `writr/src/constants/filehandler.ts` — Add `.docx` XML byte cap, OOXML content-types path, extracted char cap, and advisory MIME allowlist.
- **FILE-002**: `writr/src/validators/filehandler.ts` — Add advisory MIME check on `FileOptionsSchema`.
- **FILE-003**: `writr/src/lib/filehandler.ts` — Add zip-bomb guard, `[Content_Types].xml` check, fatal UTF-8/null-byte check, and text normalization.
- **FILE-004**: `writr/src/constants/sourcehandler.ts` — Add IPv6 private/mapped host regexes, exact HTML MIME allowlist, and extracted char cap.
- **FILE-005**: `writr/src/validators/sourcehandler.ts` — Reject credentialed URLs in `SourceUrlSchema`.
- **FILE-006**: `writr/src/lib/sourcehandler.ts` — Exact MIME parsing, nested `<p>` dedup, hidden-style removal, unused import cleanup, and text normalization.
- **FILE-007**: `writr/src/lib/sanitize.ts` — New shared module for `normalizeIngestedText` and `sanitizeExportFilename`.

## 6. Testing

- **TEST-001**: `.docx` archive with valid `PK\x03\x04` header but missing `[Content_Types].xml` throws an error.
- **TEST-002**: `.docx` archive whose `word/document.xml` exceeds `MAX_DOCX_XML_BYTES` throws before full XML parsing.
- **TEST-003**: Binary buffer with `0x00` bytes or invalid UTF-8 named `notes.txt` or `notes.md` throws an error.
- **TEST-004**: `SourceUrlSchema` rejects `https://user:pass@example.com`, `http://[::ffff:127.0.0.1]`, `http://[fc00::1]`, and `http://[fe80::1]`.
- **TEST-005**: `fetchHtml` rejects `content-type: application/json; charset=utf-8` and `image/svg+xml`, and accepts `text/html; charset=utf-8`.
- **TEST-006**: `normalizeIngestedText` strips `\0` and `U+202E`, normalizes to `NFC`, and rejects input exceeding `MAX_EXTRACTED_CHARS`.
- **TEST-007**: `sanitizeExportFilename` neutralizes `../secret.txt`, `CON`, `CON.txt`, `file... `, and strings longer than 120 characters.

## 7. Risks & Assumptions

- **RISK-001**: DNS rebinding (a public domain resolving to `127.0.0.1`) cannot be prevented from JavaScript alone because `URL` validation does not perform DNS resolution. Full protection requires a future Rust `#[tauri::command]` HTTP fetcher that inspects resolved `IpAddr` values before connecting.
- **RISK-002**: `fflate`'s `entry.originalSize` comes from the ZIP header and can be spoofed in a crafted archive; checking `documentBytes.byteLength > MAX_DOCX_XML_BYTES` post-unzip provides a second check, though streaming unzip would be needed to cap peak RAM during decompression of a spoofed header.
- **ASSUMPTION-001**: Writr stores imported library content in SQLite rows and only uses `sanitizeExportFilename` when writing user-facing export files to disk.
- **ASSUMPTION-002**: `@mozilla/readability` is installed before running `tsc --noEmit` on `writr/src/lib/sourcehandler.ts`.

## 8. Related Specifications / Further Reading

- [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
- [OWASP Input Validation Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html)
- [Microsoft Learn: Naming Files, Paths, and Namespaces (Win32)](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file#naming-conventions)
- [Writr Engineering Rules (AGENTS.md)](../AGENTS.md)
