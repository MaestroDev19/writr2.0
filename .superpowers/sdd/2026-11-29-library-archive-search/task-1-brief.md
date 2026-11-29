# Task 1: Add Library search toolbar

**Plan:** `docs/superpowers/plans/2026-11-29-library-archive-search.md`
**Base:** `0e39f7b` (`main`)

**Files:** Modify `writr/src/pages/library.tsx`.

Add a left-aligned, accessible search input with decorative `SearchIcon` and placeholder `Search archive...`. Keep existing `Add to Library` and `Create story document` buttons on the right, with a layout that wraps on narrow widths. Do not add search state or filtering.

Verification:
- `npx biome lint src/pages/library.tsx` from `writr/` passed: `Checked 1 file in 520ms. No fixes applied.`
- `npm run build` from `writr/` passed: TypeScript and Vite production build completed; Vite reported the existing 806.19 kB minified JavaScript chunk warning.
- `git diff --check` exited successfully; it reported existing line-ending warnings in unrelated files.
