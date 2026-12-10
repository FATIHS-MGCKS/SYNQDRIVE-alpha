# PDI-P0 — Master Admin UI/UX compliance assessment

**Authorities compared:** [`MASTER_SCREEN_MATRIX.md`](../../frontend-ui-ux/products/master-admin/inventories/MASTER_SCREEN_MATRIX.md) · Shared patterns `MasterPageHeader`, `MasterPageTabs`, `DataTable`, `MetricCard`, `SectionHeader`

## Page framework

| Rule | Stock | Monitoring | Detail |
|------|-------|------------|--------|
| `PageContainer variant="wide"` | Y (parent) | Y | N/A (dialog) |
| `MasterPageHeader` | Y | Y (inherited) | N/A |
| `MasterPageTabs` | Y | Y | N/A |
| `MasterLoadingState` / `MasterErrorState` | N | Y | Partial (spinner only) |

## Hierarchy & density

- Duplicate section title: hub header title + `SectionHeader` with same title on stock tab — weak hierarchy.
- Detail dialog stacks many equal-weight bordered action blocks — high cognitive load vs drawer patterns elsewhere.

## Entity references

- **Gap:** Monitoring uses `vehicleLabel` + plate; stock/detail use UUIDs — inconsistent entity presentation (FEUX entity chip pattern not used).

## Responsive / a11y

- Tables use shared `DataTable` — baseline keyboard row activation on stock (row click).
- Monitoring tab lacks row actions — keyboard users cannot open device from drift row.
- Tabs provide `ariaLabel` via i18n `master.physicalDeviceInventory.tabs.aria`.

## Theming

- Status tones in monitoring use semantic text colors — aligned with design tokens.
- Detail uses default `Dialog` — acceptable in dark mode but not Master drawer layout.

## Reusable canonical components (recommended for V2)

- [`DetailDrawer`](../../../frontend/src/components/patterns/detail-drawer.tsx) (used by Security & Access)
- `MasterLoadingState` / `MasterErrorState` on stock tab
- Intelligence cross-link components already reused from VSI/APDS hygiene utilities

## Visual evidence

**Desktop/mobile screenshots:** **NOT_COLLECTED** — Master Admin requires authenticated session; P0 did not use production credentials. Assessment based on code + Vitest hub render test.

## Verdict

**PARTIAL compliance** — shell/tokens acceptable; detail surface and entity reference patterns below Master Admin standard (Owner F04 **VERIFIED**).