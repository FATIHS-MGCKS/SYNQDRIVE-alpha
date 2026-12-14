# POPS-P0A — Production / `main` parity

| Field | Value |
|-------|-------|
| **`origin/main` SHA** | `a75cd36a743d362789b9a49f17cb3dede5dfebad` |
| **Production release** | `/opt/synqdrive/releases/20261207204716_v4994` |
| **Production SHA** | `1f8e09136a367354eb57c309d3b20152e50e30f5` |
| **Verification** | Read-only SSH `synqdrive-admin@srv1374778.hstgr.cloud` (2026-12-14) |

## Parity status

**MAIN_AHEAD** — production release predates at minimum Master Dashboard P6-PR3 merge on `main`. Owner production screenshots are **consistent** with deployed behavior lagging `main`.

## Authority drift

`architecture/platform-admin/evidence/PRODUCTION_BASELINE.md` still records release `20261128120347_v4994` / SHA `e8c24220` — **stale** vs live current symlink (not updated in P0A; flagged for Platform Admin authority refresh in a future docs PR).

## Implications for findings

| Finding class | Parity note |
|---------------|-------------|
| Owner UI symptoms | Likely **production** |
| P6 processing / queue intelligence on Dashboard | **Main only** until deploy |
| Shared projection fixes (P3-PR3) | May be on production if included in `1f8e0913` — **not diffed** in P0A |
| i18n / ops hub strings | Code-level on `main`; prod follows deployed SHA |

## P0B requirement

Record **deployed SHA** on every production repro session; diff `platform-ops` + projection files between prod and main for each verified defect.