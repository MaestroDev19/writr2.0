# Workspace transitions design

## Intent

Make opening and closing the Drafts sidebar and switching workspace pages feel deliberate, like a focused writing app, without slowing down editing.

## Design and approaches

- **Selected:** Keep the existing Motion spring/opacity sidebar transition and add a subtle fade with a small vertical shift for workspace route enter/exit. Use Motion's reduced-motion preference so transitions become immediate when requested.
- **Considered:** Shared-layout or scale transitions would be more expressive but risk distracting movement and editor reflow.
- **Considered:** Enter-only page animation is simpler but leaves navigation without a smooth departure.

## Scope and constraints

- Apply route transitions to Write, Research, Plan, Library, and Settings within the dashboard; do not animate auth or setup pages.
- Keep the dashboard header and sidebar mounted while workspace routes change.
- Do not alter page content, navigation behavior, or the editor's internal layout.
- Motion is already a dependency. Follow existing React Router and Motion patterns and existing repository accessibility/reduced-motion rules.

## Builder decisions

Use the smallest transition that reads clearly, and keep the route transition short so navigation remains responsive.
