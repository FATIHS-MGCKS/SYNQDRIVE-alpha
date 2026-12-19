# P8-PR7 governance companion (#2844)

| Field | Value |
|-------|-------|
| Tracker | **MAD-88** |
| Feature PR | [#2843](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2843) (**MAD-85**) |
| Governance PR | [#2844](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2844) |

## Circular CI dependency (resolved)

**Root cause:** `GATE_PHASE_P8_EXIT` shell invoked `master-dashboard-p8-pr7-phase-exit.spec.ts`, which exists only on the feature branch — so governance #2844 could not pass MD backend certification until #2843 merged, while #2843 needed #2844 on `main` for execution-authority manifest/workflow parity.

**Fix (no bypass):** Split certification surfaces:

| Surface | PR | Contents |
|---------|-----|----------|
| **Governance** | #2844 | `master-dashboard-certification.yml` exec-gate; manifest `GATE_PHASE_P8_EXIT` shell = jest wiring + `i18n:check:ci` + P8 `*-nine-locale` vitest (all on `main`); `package.json` script; DB guard hash |
| **Product / axe** | #2843 | Playwright `master-dashboard-p8-pr7-phase-exit.spec.ts` + helpers; wired in **mandatory** `GATE_FRONTEND_DASHBOARD` |

Combined on `main` after both merges: full **P8-A11Y-01** + **P8-I18N-01** + **GATE_PHASE_P8_EXIT** without mixed authority/product diffs or cross-PR file deps.

## Owner review checklist

1. Apply label **`i18n-governance-authority-change`** to **#2844** (authority-only diff).
2. Merge **#2844** first → `main` gains workflow + phase-exit gate wiring.
3. Merge **#2843** → axe/responsive Playwright lands via `GATE_FRONTEND_DASHBOARD`.
4. **Attest path unchanged:** feature → attest (MAD-86) → closeout (MAD-87); no production deploy.

**STOP_AT_OWNER_REVIEW:** agents do not squash-merge without explicit owner merge auth in-thread.