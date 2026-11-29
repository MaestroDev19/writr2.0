# Library archive search design

## Intent
Add a screenshot-style search control to the Library toolbar in the Tauri desktop app.

## Goals and non-goals
- Place an accessible search input with a search icon on the left and keep the existing Library actions on the right.
- Match the reference’s compact, single-row desktop layout and allow the toolbar to wrap on narrow windows.
- This is UI-only; do not filter library content because the page currently has no records or search behavior.

## Constraints
Use the existing shadcn `Input` and `Button` components, Lucide icons, and semantic theme tokens. Preserve current action labels and behavior.

## Approaches
- **UI-only search input (recommended):** Implements the requested visual affordance without inventing a data source or filtering contract.
- **Functional search:** Wait until the Library has records and a defined search scope; wiring it now would create behavior without anything to search.

## Design
Use a responsive toolbar with a flexible search field (`Search archive...`) and the existing action buttons aligned to the right. Give the input an accessible label, visible focus styling, and a decorative search icon. Keep styling within existing app tokens and component conventions.
