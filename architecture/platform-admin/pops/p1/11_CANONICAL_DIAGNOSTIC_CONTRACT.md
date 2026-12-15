# POPS-P1 — Canonical diagnostic contract

**Owner binding:** INC-03 (C)

## Purpose

Define a **versioned**, provider-agnostic contract so Operations Center drawer diagnostics are complete, auth-aware, and lazily loaded without coupling UI to domain internals.

## API shape: `IncidentDiagnosticBundleV1`

```typescript
// Logical contract — implementation in P2
interface IncidentDiagnosticBundleV1 {
  incidentId: string;
  fetchedAt: string; // ISO UTC
  providerId: string;
  providerVersion: string;
  completeness: 'full' | 'partial' | 'withheld' | 'unavailable';
  withholdingReason?: SemanticMessageRef; // auth / classification
  sections: DiagnosticSectionV1[];
  suspectedCauses: SuspectedCauseV1[]; // never presented as confirmed without evidence flag
  relatedEntities: RelatedEntityV1[];
  actions: DiagnosticActionV1[]; // runbook, grafana, domain deep links — not remediation
}
```

## Section model

| Section kind | Content |
|--------------|---------|
| `summary` | Key facts table |
| `evidence` | Structured rows (refs to domain ids) |
| `metrics` | Sparkline descriptors or links (OBS-01) |
| `configuration` | Integration flags, last sync |
| `history` | Pointer to event chronology slice |

**Policy:** No empty shell sections — omit or mark `withheld` with reason (F12).

## Semantic messaging (I18N-01)

All user-visible strings use `SemanticMessageRef`:

```json
{ "messageId": "pops.incident.billing.drift.summary", "params": { "count": 3 } }
```

Persistence stores refs; runtime resolves via `frontend/src/i18n/*` and backend catalog mirror.

## Suspected vs confirmed

| Label | Requires |
|-------|----------|
| Suspected | Heuristic / partial evidence |
| Confirmed | Domain authority attestation flag in payload |

## Actions

| Action type | Target |
|-------------|--------|
| `runbook` | RUN-01 registry id |
| `grafana` | `25_` deep link template |
| `domain_route` | Master admin internal route with auth |
| `export` | **P2 Owner** — optional |

## Error taxonomy

| Code | UX |
|------|-----|
| `PROVIDER_TIMEOUT` | Retry CTA; partial bundle |
| `PROVIDER_AUTH_DENIED` | SEC-01 messaging |
| `PROVIDER_NOT_APPLICABLE` | Hide diagnostics tab section |

## Frontend obligations

- On-demand fetch on drawer open / tab switch — not bundled in list poll (performance `27_`).
- Filter controls must not hide backend-stubbed data silently (F12 FE filter anti-pattern removed).