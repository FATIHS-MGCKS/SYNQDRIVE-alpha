# WBI P2 — Normative plan bundle digest procedure

| Field | Value |
|-------|-------|
| **Purpose** | Reproducible `NORMATIVE_PLAN_BUNDLE_SHA256` for Owner Master Plan admission pinning |
| **Script** | [`../scripts/compute-normative-plan-bundle-digest.sh`](../scripts/compute-normative-plan-bundle-digest.sh) |
| **Manifest output** | [`NORMATIVE_PLAN_INTEGRITY_MANIFEST.sha256`](NORMATIVE_PLAN_INTEGRITY_MANIFEST.sha256) |

## Included paths (relative to repository root)

1. `architecture/whatsapp/MASTER_IMPLEMENTATION_PLAN.md`
2. All `architecture/whatsapp/decisions/*.md`
3. All `architecture/whatsapp/p1/*.md`
4. All `architecture/whatsapp/p2/*.md`

**Excluded:** this manifest file (`NORMATIVE_PLAN_INTEGRITY_MANIFEST.sha256`) — self-referential bundle line must not feed the bundle hash.

**Not included:** `architecture/whatsapp/evidence/*` (certification artifacts), `research/`, runtime code.

## Algorithm

1. Collect included paths; sort with `LC_ALL=C sort -u`.
2. For each path: `sha256sum` on file bytes (UTF-8 text as stored).
3. Write one line per file: `{hex}  {path}` (two spaces).
4. `NORMATIVE_PLAN_BUNDLE_SHA256` = SHA256 of the **concatenation** of those lines including trailing newline after each line (i.e. SHA256 of the manifest body before the `# BUNDLE_SHA256=` footer).

## Historical references (non-binding)

| Label | SHA256 | Note |
|-------|--------|------|
| Pre–14-OD consolidation (PR #2649 @ `d50912087`) | `316ff510ca6b2b7fc96f6b97755de711af9d6544df3fc0ec8e64b2879820a137` | Master-plan-only historical attestation — superseded after Owner commercial consolidation |

## Master plan document hash

`MASTER_PLAN_CONTENT_SHA256` = SHA256 of `MASTER_IMPLEMENTATION_PLAN.md` alone (same `sha256sum` tool).