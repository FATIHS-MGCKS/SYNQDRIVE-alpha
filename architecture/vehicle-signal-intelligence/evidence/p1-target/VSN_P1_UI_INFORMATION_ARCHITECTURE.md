# VSN P1 — Master Admin UI information architecture

**FEUX contract:** [`architecture/frontend-ui-ux/products/master-admin/`](../../frontend-ui-ux/products/master-admin/) + [`SHARED_DESIGN_SYSTEM.md`](../../frontend-ui-ux/design-system/SHARED_DESIGN_SYSTEM.md).

**Owner seal:** [`VSN_P1_FINAL_OWNER_DECISION_SEAL.md`](VSN_P1_FINAL_OWNER_DECISION_SEAL.md) — **VSN-OD-01 C+**, read-only VSN (**OD-09** phase B).

## Top-level structure

```text
Master Admin > Master Intelligence (existing VSI navigation anchor — unchanged route)
  ├── Tab VSN  (Vehicle Signal Normalization)   — read-only catalog initially
  └── Tab VSI  (Vehicle Signal Intelligence)    — operational intelligence
```

**Exactly two tabs.** Remove legacy **seven-tab** shell (`overview`, `signals`, `profiles`, `queries`, `evidence`, `runs`, `ledger`) inside Intelligence.

## Tab VSN — canonical signal catalog (read-only initially)

**Metaphor:** Dense registry table — **one row per canonical signal** (`canonical_key` at active ontology revision).

### Primary table (default view)

| Column (conceptual) | Content |
|---------------------|---------|
| Canonical key | Stable id; Owner-facing label (i18n) |
| Domain tags | Powertrain, location, OBD, … |
| Providers present | Badges: DIMO / HM / … (from mapping children) |
| Consumers count | From module consumer registry |
| Declared coverage | Summarized declared status (not collapsing observed) |
| Ontology revision | Active revision id |

**Not** one row per `(canonical_key, provider, native_path)` — those live in **signal detail**.

### Signal detail (drawer / panel)

| Section | Content |
|---------|---------|
| Provider mappings | Per provider: native path/id, unit, transform, provenance class, mapping revision, schema pin |
| HM declared delivery | Per **model + package + signal** when applicable: interval, **event-triggered conditions**, delivery mode, `source_ref`; **UNKNOWN** explicit |
| DIMO declared | Declared native paths from preflight / inventory metadata |
| Consumers | Module registry drill-down |
| Revision history | Ontology + mapping supersession chain |

### Secondary views

| View | Rows |
|------|------|
| Consumer-centric | Module × canonical key (unchanged) |
| Compatibility (HM) | Model / package / signal interval rows (from import extract) — not a duplicate canonical table |

### Interactions

- **Filter bar:** provider, canonical domain tag, has-mapping, has-declared-interval, consumer module, UNKNOWN-only.
- **Drill-through:** from canonical signal → **signal-filtered vehicle / model list** for **each provider** (org scope, active telemetry link) — uses org vehicle list with **`licensePlate` alias** (**VSN-OD-02 B**).
- **Edit:** **disabled** until implementation admission + RBAC; seal assumes read-only catalog (**OD-09** phase B).

### i18n

- Tab title, view names, column headers, empty states: `master.intelligence.vsn.*` across **9 locales**.

## Tab VSI — operational intelligence

**Metaphor:** Investigation console — vehicle/link first (existing anchor behavior preserved).

### Consolidated sub-areas (within single tab)

| Sub-area | Absorbs legacy tab | Content |
|--------|-------------------|---------|
| Context header | overview | Org, vehicle identity (**licensePlate + VIN + make/model**), active telemetry link, provider badge |
| Capability matrix | profiles + signals | Declared / observed / current availability per canonical key |
| Evidence & runs | evidence + runs + ledger | Unified timeline; FSD run chips; poll/MQTT/webhook ingress markers |
| Query console | queries | Read-only diagnostic queries (existing APIs), advanced collapsed |

### Semantic presentation rules

1. **Three axes never collapsed:** Declared, Observed, Current availability — distinct columns or chips.
2. **Timestamps:** always labeled with evidence class (see lifecycle doc).
3. **FSD overlap:** single row per **canonical** signal; expand for FSD stage detail.
4. **Terminology:** Owner glossary tier — expand technical ids on demand (**VSN-OD-06 A**).
5. **Profile revisions:** show root `mapping_revision` + per-signal refs when present (**VSN-OD-04**).

### Responsive / a11y

- Table ↔ card stack at breakpoints per FEUX Master patterns.
- Keyboard navigable filters and drawer; `aria-label` on all icon-only controls (9-locale).

## Interaction flow

```mermaid
sequenceDiagram
  participant U as Master Admin user
  participant VSN as VSN tab
  participant VSI as VSI tab
  participant API as Read APIs

  U->>VSN: Select canonical signal row
  VSN->>API: Signal + nested mappings + HM intervals
  API-->>VSN: Detail drawer
  U->>VSN: Drill through vehicles (per provider)
  VSN->>API: Filtered org vehicles by signal + link
  U->>VSI: Open vehicle context
  VSI->>API: Profiles + evidence timeline
  API-->>VSI: Declared/observed matrix
```

## Explicit non-goals (UI)

- No HM registration or clearance actions (HM Master Admin surfaces).
- No APDS shadow toggles in VSN/VSI tabs.
- No new infrastructure admin screens.