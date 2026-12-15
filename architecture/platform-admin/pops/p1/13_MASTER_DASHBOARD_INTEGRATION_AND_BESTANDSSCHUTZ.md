# POPS-P1 — Master Dashboard integration and Bestandsschutz

**Owner binding:** XWS-01 (B)  
**German product term:** *Bestandsschutz* — preservation of existing Dashboard value (PAD-DEC, OD-MD, Action Center, KPI ports).

## Preservation guarantees

The following **remain** Master Dashboard responsibilities — not relocated to POPS:

| Capability | Evidence / plan anchor |
|------------|------------------------|
| Executive KPI rollup | MAD plan pack |
| Action Center attention composition | `MasterDashboardActionCenterSectionReader` |
| Financial / billing KPI cards | `BillingDashboardKpiPort` (to be unblocked per `14_`) |
| Attention Aggregator | Existing MAD services |
| Org-level attention sets | Dashboard-only presentation |

POPS becomes the **authoritative operational investigation** surface; Dashboard becomes a **certified read consumer**.

## Shared read contracts

| Contract | Version | Consumers |
|----------|---------|-----------|
| `OperationalIncidentReadV1` | v1 | Ops UI, Action Center, legacy operational dashboard adapter |
| `PlatformHealthReadV1` | v1 | Ops Overview, Dashboard health widgets |
| `OperationalAttentionReadV1` | v1 | Dashboard attention strip (filtered) |

Contracts defined in `26_API_AND_SHARED_CONTRACT_SPECIFICATION.md`.

## Ingress change (target)

```mermaid
flowchart LR
  INC[Incident Authority]
  HLT[Health Authority]
  MAD[Master Dashboard readers]
  POPS[Operations Center]
  INC --> API[Ops Read API v1]
  HLT --> API
  API --> MAD
  API --> POPS
```

**Removals (post M3):** `buildDashboardIncidents()` as authority — adapter only during M1–M2 (`33_`).

## Presentation filters (allowed)

Dashboard may:

- Limit count (top N critical)
- Hide `info` severity
- Apply org filter for executive scope

Dashboard may **not**:

- Recompute lifecycle state
- Drop incidents because KPI port returned `null` (XWS-01 billing)
- Substitute queue-only health stub for Action Center (XWS-03)

## Caching coordination

| Surface | Target policy |
|---------|---------------|
| Dashboard Action Center | Redis TTL may remain; cache keys include contract version + permission hash |
| Ops Center | Coordinated snapshot version — `27_` |

Stale indicators: Dashboard shows `evaluatedAt` from contract; Ops shows same field for parity (P0B `evaluatedAt` divergence).

## Certification gate

MAD integrated certification **in progress** at P1 baseline (`00_`) — XWS migration adapters **gated** on bilateral acceptance tests (`36_`).

## Documentation cross-links

- Conflict detail: `14_`
- Ownership: `32_`
- Traceability: `34_`