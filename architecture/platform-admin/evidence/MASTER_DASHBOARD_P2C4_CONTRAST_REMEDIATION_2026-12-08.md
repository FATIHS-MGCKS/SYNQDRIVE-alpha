# Master Dashboard V2 P2C.4 — accessibility contrast remediation

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_MASTER_DASHBOARD_V2_P2C4_ACCESSIBILITY_CONTRAST_REMEDIATION` |
| Owner decision | OD-P2C-01 |
| Baseline main | `9651fc48ad13732558e1f2072ed87e49d7ff0d0f` |
| Main certification | run `48106919118`; aggregate `147639716730`; 15/15; `EVIDENCE_COMPLETE_OK` |
| P2C.3 merge | #2565 → main |

## P2C.3 final acceptance (canonical)

| Field | Value |
|-------|-------|
| PR | #2565 |
| Merge | `26f2f195d679dfc3395776c3d612ef5c384d3b6b` |
| Pre-merge cert | `f5afd1426` / run `48025015824`; 15/15; `EVIDENCE_COMPLETE_OK` |
| Post-merge main | `9651fc48ad13732558e1f2072ed87e49d7ff0d0f` / run `48106919118` |

## AX01 — Contrast inventory (dashboard scope)

| Surface | Issue | Remediation |
|---------|-------|-------------|
| `sq-chip-*` on soft status fills | FG/BG &lt; 4.5:1 | `--status-chip-*-fg` tokens + chip/tone CSS |
| `text-muted-foreground` on card/muted | AA fail on light | Light `--muted-foreground: #525252`; dark `#B8BFCA` |
| `MasterStaleDataHint` aria-live 12px | muted on hero | `text-foreground/80` |
| Domain glyph badges (P2C.3) | neutral border + foreground text | Unchanged non-color semantics |
| Platform group / incident chips | inherited chip tokens | Token remap |
| Sidebar status chips | shared `sq-chip` | Token remap |

## AX02 — Historical fingerprints (archived)

Pre-P2C.4 baseline (`master-dashboard-p2a-axe-p0-baseline.json` 2026-11-30) — **14** `color-contrast` fingerprints; plus P2C.3-era `.sq-chip-critical` allowance. **Retired** 2026-12-08 after E03 light/dark axe zero serious/critical.

## Before / after (E03, axe wcag2aa)

| Theme | Before (serious/critical FP count) | After |
|-------|-------------------------------------|-------|
| Light | 12 active vs baseline | **0** |
| Dark | (not gated pre-P2C.4) | **0** |

Sample computed token targets (normal text ≥4.5:1 on chip soft fill):

| Token pair (light) | Intent |
|--------------------|--------|
| `--status-chip-critical-fg` on `--status-critical-soft` | Critical chip |
| `--status-chip-warning-fg` on `--status-warning-soft` | Warning chip |
| `--status-chip-neutral-fg` on `--muted` | Neutral platform chips |
| `--muted-foreground` on `--card` | Secondary dashboard copy |

## AX01–AX19 summary

| ID | Status | Evidence |
|----|--------|----------|
| AX01–AX02 | PASS | Inventory + archived fingerprints above |
| AX03–AX05 | PASS | Token chip FG; muted bump; axe verification |
| AX06–AX07 | PASS | Playwright axe E03 light + dark |
| AX08–AX10 | PASS | E03 scenario operational/critical states in axe |
| AX11 | PASS | Existing focus ring tokens preserved (`theme.css` outline) |
| AX12 | PASS | `DomainOperationalStatusBadge` unchanged |
| AX13 | PASS | No i18n dictionary edits |
| AX14 | PASS | P2A viewport matrix + axe desktop 1440 |
| AX15 | PASS | Shared chips improved globally (intentional token authority) |
| AX16 | PASS | Baseline `fingerprints: []` |
| AX17 | PASS | Zero serious/critical on E03 light/dark axe |
| AX18 | PASS | P2C.1–P2C.3 tests unchanged intent |
| AX19 | PENDING_CI | Exact-head `master-dashboard-certification` on PR HEAD |

## Local regression (branch pre-push)

| Suite | Result |
|-------|--------|
| Playwright `master-dashboard-p2a-r3.spec.ts` (desktop-1440) | **67/67** (E03 axe includes P2C.4 dark pass) |
| Playwright `master-organizations-navigation.spec.ts` (all projects) | **96/96** |
| Vitest `src/master/dashboard/` | **232/232** |
| `npm run i18n:check` | PASS |

## VO-5B

Separate technical debt — **no new waiver** in this workstream.

## Deferred

- P2C.5 refresh UX
- Out-of-scope product surfaces outside dashboard P2A/E03 certification paths