# Workspace Transitions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Drafts sidebar toggles and workspace page navigation a smooth, reduced-motion-aware feel.

**Architecture:** Preserve the existing animated Drafts sidebar and dashboard shell. Animate the dashboard route content with Motion's `AnimatePresence` and a keyed `motion.main`, keeping the header and sidebar mounted during route changes.

**Tech Stack:** React 19, React Router 7, Motion for React (`motion/react`), TypeScript, Biome.

**Spec:** `docs/superpowers/specs/2026-11-29-workspace-transitions-design.md`

## Global Constraints

- Respect reduced-motion preferences.
- Keep transitions scoped to dashboard workspace pages: Write, Research, Plan, Library, and Settings.
- Preserve the dashboard header, sidebar, page content, and editor layout.
- Do not add dependencies or change auth/setup routes.

## Review Focus

- Navigating between workspace paths must animate both the departing and arriving page; verify route changes through the workspace tabs.
- Reduced-motion preference must remove the route animation; verify with the OS/browser reduced-motion setting.
- Toggling Drafts must continue to animate independently of page navigation; verify both open and closed states.
- The Write editor must retain its available size and scrolling behavior after the route transition; verify by opening Write after another workspace page.

---

### Task 1: Animate workspace route changes

**Files:**
- Modify: `writr/src/layouts/dashboardLayout.tsx`

**Interfaces:**
- Consumes: `useLocation()` from React Router and the existing `useReducedMotion()` preference from Motion.
- Produces: A Motion-animated dashboard route container keyed by `location.pathname`; no new exported interface.

- [x] **Step 1: Add route-aware enter and exit animation**

  Use `AnimatePresence` with `mode="wait"` around the main workspace route container. Key the `motion.main` by `location.pathname` so route changes trigger an exit and enter. Use a short opacity transition with a small vertical offset, and set duration to zero and vertical offsets to zero when reduced motion is requested. Keep the existing main flex/overflow classes and leave the header and `DraftsSidebar` outside the presence boundary.

- [x] **Step 2: Verify build and lint**

  `npm.cmd --prefix writr run build` passed (Vite reports an existing large-chunk warning).
  `npm.cmd --prefix writr run lint` reports repository-wide pre-existing lint errors; targeted `biome check src/layouts/dashboardLayout.tsx` passed.

- [ ] **Step 3: Verify workspace behavior**

  In the app, switch between Write, Research, Plan, Library, and Settings and confirm the outgoing page fades away before the incoming page appears. Toggle Drafts open and closed during navigation; confirm its spring animation remains independent. With reduced motion enabled, confirm route changes and sidebar toggles are immediate.

  Not run: the integrated browser verification request was denied.
