/**
 * Legacy fallback removed in P2C.1 — Master shell labels live in master-dashboard locale bundles.
 * @deprecated Use `useLanguage().t` with `master.nav.*` keys.
 */
export function tMasterNav(key: string): string {
  return key;
}