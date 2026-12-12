import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const RELEASE_CHECKLIST_ARTIFACT =
  'architecture/billing-saas/evidence/BILLING_P7_RELEASE_READINESS_CHECKLIST_2026-12-11.md';

export const P7_PR1_EVIDENCE =
  'architecture/billing-saas/evidence/P7_PR1_CERTIFICATION_GATES_2026-12-11.md';

export const P7_PR2_RELEASE_READY_ATTESTATION =
  'architecture/billing-saas/evidence/BILLING_P7_RELEASE_READY_ATTESTATION_2026-12-11.md';

export const P7_P1R_CLASSIFICATION =
  'architecture/billing-saas/evidence/P7_P1R_DISPOSABLE_CLASSIFICATION_2026-12-11.md';

export const TRACEABILITY_CONTRACT =
  'architecture/billing-saas/evidence/BILLING_P7_TRACEABILITY_CONTRACT.json';

const repoRoot = join(__dirname, '../../../..');

const P2_EVIDENCE = [
  'architecture/billing-saas/evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md',
  'backend/scripts/test/pricebook-publish-postgres-ci.sh',
];

const P3_BINDINGS = [
  'backend/src/modules/billing/pricebook-p3-counter.postgres.integration.spec.ts',
  'backend/src/modules/billing/pricebook-p3-commercial-reference.postgres.integration.spec.ts',
  'backend/src/modules/billing/pricebook-p3-scheduled-cancel.postgres.integration.spec.ts',
];

const P4_BINDINGS = [
  'backend/src/modules/billing/pricebook-p4-assignable.postgres.integration.spec.ts',
  'backend/src/modules/billing/pricebook-p4-assign-outbox.postgres.integration.spec.ts',
  'backend/src/modules/billing/pricebook-p4-safe-delete-enable.contract.spec.ts',
];

const P5_BINDINGS = [
  'backend/src/modules/billing/pricebook-p5-stripe-parity.contract.spec.ts',
  'backend/src/modules/billing/pricebook-p5-protocol-v2-consumer.contract.spec.ts',
];

const P6_BINDINGS = [
  'backend/src/modules/billing/pricebook-p6-savedraft-ui.contract.spec.ts',
  'backend/src/modules/billing/pricebook-p6-i18n-playwright.contract.spec.ts',
  'frontend/e2e/billing-pricebook-p6-pricing.spec.ts',
];

const P2_ONLY_BINDINGS = P2_EVIDENCE;

export type TraceabilityGateClass = 'dev-ci' | 'release-checklist' | 'p2-baseline';

export interface TraceabilityRowSpec {
  caseId: string;
  gateClass: TraceabilityGateClass;
  artifactBindings: string[];
}

const RELEASE_CASE_IDS = new Set([
  'G01',
  'CUTOVER-503',
  'COUNTER-CUTOVER',
  'WORKER-PROTOCOL',
  'LEGACY-REVISION',
  'EXACT-SHA',
]);

const P7_IAM_BINDINGS = [
  'backend/src/modules/billing/pricebook-p7-iam-mfa-matrix.contract.spec.ts',
  'backend/src/modules/billing/pricebook-p2-iam-mfa.http-security.spec.ts',
];

const P7_P1R_BINDINGS = [
  'backend/src/modules/billing/pricebook-p7-p1r-disposable.certification.spec.ts',
  P7_P1R_CLASSIFICATION,
  'architecture/billing-saas/evidence/P2_P1R_SCHEMA_VALIDATION_QUERIES_2026-12-08.sql',
];

const P2_ONLY_IDS = [
  'RC-8',
  'RC-9',
  'RC-11',
  'RC-12',
  'RC-13',
  'OWN-05',
  'OWN-10',
  'F01',
  'F02',
  'G03',
  'OD-SCHED-01',
  'LOCK-STALE-SNAPSHOT',
  'LOCK-DEADLINE',
  'CONC-PUBLISH-SAVE',
  'ROLLBACK-SAVE',
  'HIST-VERSION',
  'WINDOW-SINGLE-FUTURE',
  'WINDOW-IMMEDIATE-WITH-FUTURE',
] as const;

function loadReconciliationCaseIds(): string[] {
  const md = readFileSync(
    join(
      repoRoot,
      'architecture/billing-saas/plans/evidence/BILLING_P3_P7_ACCEPTANCE_MATRIX_RECONCILIATION_2026-12-09.md',
    ),
    'utf8',
  );
  const ids = new Set<string>();
  for (const line of md.split('\n')) {
    if (!line.includes('mapped')) continue;
    const cols = line.split('|').map((c) => c.trim());
    const id = cols[1];
    if (!id || id === 'matrixRowId' || id.startsWith('---')) continue;
    ids.add(id);
  }
  for (const extra of ['RC-7', 'G07', 'EXACT-SHA']) {
    ids.add(extra);
  }
  return [...ids].sort();
}

function bindingsForCase(caseId: string): string[] {
  if (caseId === 'IAM-MFA' || caseId === 'S-4' || caseId === 'OWN-04') {
    return P7_IAM_BINDINGS;
  }
  if (caseId === 'P1R-SCHEMA' || caseId === 'P1R-CLASSIFICATION' || caseId === 'G07') {
    return P7_P1R_BINDINGS;
  }
  if (caseId === 'LEGACY-REMOVED-P7') {
    return ['backend/src/modules/billing/pricebook-p7-legacy-removed.contract.spec.ts'];
  }
  if (caseId === 'TRACEABILITY' || caseId === 'F10' || caseId === 'G06') {
    return [
      'backend/src/modules/billing/pricebook-p7-traceability.certification.spec.ts',
      TRACEABILITY_CONTRACT,
    ];
  }
  if (caseId === 'F09') {
    return ['backend/src/modules/billing/pricebook-p2-phase-boundaries.contract.spec.ts'];
  }
  if (P2_ONLY_IDS.includes(caseId as (typeof P2_ONLY_IDS)[number])) {
    return P2_ONLY_BINDINGS;
  }
  if (
    caseId.startsWith('STRIPE-') ||
    ['S-1', 'S-5', 'S-7', 'S-8', 'S-9', 'OWN-03', 'OWN-06', 'OWN-07', 'OWN-08', 'OWN-09', 'F05', 'F06', 'F08', 'G05'].includes(
      caseId,
    )
  ) {
    return P5_BINDINGS;
  }
  if (caseId === 'RC-14' || caseId === 'S-6' || caseId === 'ROLLBACK-AUDIT-OUTBOX' || caseId === 'F03' || caseId === 'RC-7') {
    return P4_BINDINGS;
  }
  if (caseId.startsWith('RC-') || caseId.startsWith('UI-') || caseId === 'I18N-9' || caseId === 'S-2' || caseId === 'S-3' || caseId === 'OWN-11' || caseId === 'OWN-12') {
    return P6_BINDINGS;
  }
  if (
    caseId.startsWith('REF-') ||
    caseId.startsWith('WINDOW-') ||
    caseId === 'VERSION-NON-REUSE' ||
    caseId === 'COUNTER-NEW-BOOK' ||
    caseId.startsWith('CONC-') ||
    caseId === 'ROLLBACK-DUPLICATE' ||
    caseId.startsWith('HIST-') ||
    caseId === 'OWN-01' ||
    caseId === 'OWN-02' ||
    caseId === 'RC-10' ||
    caseId === 'RC-15' ||
    caseId === 'G02' ||
    caseId === 'G04' ||
    caseId === 'F04' ||
    caseId === 'F07' ||
    caseId === 'PR2543-7'
  ) {
    return [...P3_BINDINGS, ...P2_EVIDENCE];
  }
  return [...P2_EVIDENCE, ...P3_BINDINGS, ...P4_BINDINGS, ...P5_BINDINGS, ...P6_BINDINGS];
}

function gateClassForCase(caseId: string): TraceabilityGateClass {
  if (P2_ONLY_IDS.includes(caseId as (typeof P2_ONLY_IDS)[number])) {
    return 'p2-baseline';
  }
  if (RELEASE_CASE_IDS.has(caseId)) {
    return 'release-checklist';
  }
  return 'dev-ci';
}

export function buildTraceabilityRowSpecs(): TraceabilityRowSpec[] {
  const inScope = loadReconciliationCaseIds();
  const allIds = [...new Set([...inScope, ...P2_ONLY_IDS])].sort();
  return allIds.map((caseId) => ({
    caseId,
    gateClass: gateClassForCase(caseId),
    artifactBindings:
      gateClassForCase(caseId) === 'release-checklist'
        ? [RELEASE_CHECKLIST_ARTIFACT, P7_PR2_RELEASE_READY_ATTESTATION]
        : bindingsForCase(caseId),
  }));
}