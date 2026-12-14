# POPS-P1 — Responsive UX and accessibility specification

**Owner binding:** NAV-02 (C) — WCAG 2.2 AA target

## Responsive breakpoints

Align with Shared Design System / Master Admin shell (`architecture/frontend-ui-ux/`).

| Breakpoint | Ops layout |
|------------|------------|
| ≥1280px | Full table + side-by-side overview grid |
| 1024–1279px | Collapsible health grid; drawer 480px |
| <1024px | Stacked cards; drawer full-screen sheet |

## Mobile findings

| ID | Target |
|----|--------|
| F24 | UNVERIFIED in P0B — P2 must execute overlap tests on incidents table |
| F19 | Table horizontal scroll with sticky first column + focus order |

## Accessibility requirements

| Requirement | Implementation |
|-------------|----------------|
| Tabs | `tabsAriaLabel` via i18n key `pops.ops.tabs.ariaLabel` (F02, AF01) |
| Drawer | Focus trap, `aria-modal`, return focus to activator |
| Severity chips | Text + icon — not color alone |
| Timestamps | ISO in `datetime` attribute; visible localized string |
| Live regions | Poll updates announce count change optionally (polite) |

## Keyboard

- `Esc` closes drawer
- Tab order: shell → tab list → content → drawer controls

## Motion

Respect `prefers-reduced-motion` for drawer slide.

## Localization tie-in

All a11y strings in nine locales (`23_`).