# POPS-P0B — Mobile and accessibility audit

**MOBILE_AUDIT_STATUS:** **PARTIAL_CODE_ONLY**  
**ACCESSIBILITY_AUDIT_STATUS:** **PARTIAL_PATTERN_LEVEL**

## Viewports

Representative layouts inspected in code (Tailwind breakpoints, drawer, tables). **No production mobile browser session** in P0B.

## Verified in code

| Scenario | Result |
|----------|--------|
| Horizontal table overflow | `overflow-x-auto` patterns **CODE_VERIFIED** |
| Drawer responsiveness | Shared `DetailDrawer` pattern **CODE_VERIFIED** |
| F24 sticky header overlap | **UNVERIFIED** — scenario **BLOCKED** without runtime |
| Touch targets / focus restoration | Not exhaustively audited beyond design system defaults |

## Inherited scenarios

See `22_REPRODUCTION_AND_REGRESSION_COVERAGE_MATRIX.md` — scenario 21 **BLOCKED**; several **NEEDS_RUNTIME**.

## Accessibility

- Severity/status relies partly on color; structured labels inconsistent on ops hub (**i18n + a11y debt** with `18_`).
- Screen-reader labels on icon-only actions: **PARTIAL** per component grep (not full axe audit).

## P1 candidate

Mobile operational UX acceptance criteria and regression viewport matrix.