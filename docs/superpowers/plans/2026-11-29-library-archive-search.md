# Library Archive Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the screenshot-style, UI-only search input to the Library toolbar.

**Architecture:** Keep the implementation local to the existing Library page. Use its existing shadcn `Input` and `Button`, plus a decorative Lucide search icon; do not introduce filtering or data dependencies.

**Tech Stack:** React, TypeScript, Tailwind CSS, shadcn UI, lucide-react.

**Spec:** `docs/superpowers/specs/2026-11-29-library-archive-search-design.md`

## Global Constraints

- Preserve the existing `Add to Library` and `Create story document` buttons and behavior.
- Do not add a dependency or implement filtering without library records.
- Keep keyboard focus visible and use an accessible name for the search input.
- Keep styling within existing app tokens and patterns.

## Review Focus

- Empty search input remains usable and does not imply filtering behavior.
- Narrow desktop windows can fit or wrap the search control and actions without clipping.
- Search icon is decorative; assistive technology announces the input label once.
- Existing action buttons retain their labels and remain keyboard accessible.
- Search input uses existing focus and theme styling.

---

### Task 1: Add Library search toolbar

**Files:**
- Modify: `writr/src/pages/library.tsx`

**Interfaces:**
- Consumes: existing `Input`, `Button`, and `lucide-react` components.
- Produces: a responsive toolbar with an accessible `Search archive...` input and the existing action buttons.

- [x] **Step 1: Add the search control**

Add a left-aligned search field with a decorative `SearchIcon`, an accessible label, and the placeholder `Search archive...`. Keep the existing buttons grouped on the right, with a narrow-window layout that can wrap cleanly. Do not add search state or filtering.

- [x] **Step 2: Run focused lint and TypeScript/build validation**

Run: `npx biome lint src/pages/library.tsx` from `writr/`
Expected: no lint errors.

Run: `npm run build` from `writr/`
Expected: TypeScript and Vite build complete successfully.
