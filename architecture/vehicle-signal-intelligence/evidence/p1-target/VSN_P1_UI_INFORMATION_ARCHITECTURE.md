# VSN P1 — Master Admin UI information architecture

**FEUX contract:** [`architecture/frontend-ui-ux/products/master-admin/`](../../frontend-ui-ux/products/master-admin/) + [`SHARED_DESIGN_SYSTEM.md`](../../frontend-ui-ux/design-system/SHARED_DESIGN_SYSTEM.md).

**Scope:** Conceptual IA and interaction flows for **full SYNQDRIVE-native redesign** — no implementation in P1 design phase.

## Top-level structure

```text
Master Admin > Intelligence (or Vehicles > Intelligence — VSN-OD-01)
  ├── VSN  (Vehicle Signal Normalization)
  └── VSI  (Vehicle Signal Intelligence)
```

Remove current **seven-tab** shell (`overview`, `signals`, `profiles`, `queries`, `evidence`, `runs`, `ledger`).

## Tab VSN — registry and platform catalog

**Metaphor:** Airtable-like dense table with saved views.

### Primary views

| View | Rows | Default columns |
|------|------|-----------------|
| Signal-centric | One row per `(canonical_key, provider, native_path)` mapping | Canonical key, provider native, provider, unit, transform, declared interval, delivery mode, consumers count, mapping revision |
| Vehicle / model-centric | Pivot: model / package / HM compatibility row | OEM, model, package, signals available, documented interval |
| Consumer-centric | One row per consumer module × canonical key | Module, key, cutover phase, static refs |

### Interactions

- **Filter bar:** provider, canonical domain tag, declared-only, has-observed-fleet-proof, consumer module, mapping revision.
- **Drill-through:** from signal row → filtered vehicle list (org scope, active link, provider) — uses existing org vehicle list with **`licensePlate` contract fixed** upstream.
- **Detail drawer:** mapping revision history, schema pin link, HM doc excerpt (read-only), unit transform preview.
- **No inline edit** without implementation admission + RBAC; P1 design assumes `MASTER_ADMIN` edit with audit log (**future**).

### i18n

- Tab title, view names, column headers, empty states: `master.intelligence.vsn.*` across **9 locales**.

## Tab VSI — operational intelligence

**Metaphor:** Investigation console — vehicle/link first.

### Consolidated sub-areas (within single tab)

| Sub-area | Absorbs legacy tab | Content |
|--------|-------------------|---------|
| Context header | overview | Org, vehicle identity (**license + VIN + make/model**), active telemetry link, provider badge |
| Capability matrix | profiles + signals | Declared / observed / current availability per canonical key |
| Evidence & runs | evidence + runs + ledger | Unified timeline; FSD run chips; poll/MQTT/webhook ingress markers |
| Query console | queries | Read-only diagnostic queries (existing APIs), advanced collapsed |

### Semantic presentation rules

1. **Three axes never collapsed:** Declared, Observed, Current availability — distinct columns or chips.
2. **Timestamps:** always labeled with evidence class (see lifecycle doc).
3. **FSD overlap:** single row per signal; expand for FSD stage detail.
4. **Terminology:** Owner glossary tier — expand technical ids on demand (VSN-OD-06).

### Responsive / a11y

- Table ↔ card stack at breakpoints per FEUX Master patterns.
- Keyboard navigable filters and drawer; `aria-label` on all icon-only controls (9-locale).

## Interaction flow (Owner review)

```mermaid
sequenceDiagram
  participant U as Master Admin user
  participant VSN as VSN tab
  participant VSI as VSI tab
  participant API as Read APIs

  U->>VSN: Filter signal mapping
  VSN->>API: Registry + consumers
  API-->>VSN: Rows
  U->>VSN: Drill through vehicles
  VSN->>API: Org vehicles by link/signal
  U->>VSI: Open vehicle context
  VSI->>API: Profiles + evidence timeline
  API-->>VSI: Declared/observed matrix
```

## Explicit non-goals (UI)

- No HM registration or clearance actions (HM Master Admin surfaces).
- No APDS shadow toggles in VSN/VSI tabs.
- No new infrastructure admin screens.