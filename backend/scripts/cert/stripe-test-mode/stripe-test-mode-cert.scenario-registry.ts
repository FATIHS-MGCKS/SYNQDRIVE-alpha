import type { JaStiScenarioId } from './stripe-test-mode-cert.constants';
import type { StripeTestModeEvidenceTier } from './stripe-test-mode-cert.evidence.types';

export interface StripeTestModeCertScenarioDefinition {
  scenarioId: JaStiScenarioId;
  title: string;
  findings: string[];
  evidenceTier: StripeTestModeEvidenceTier;
  /** When true, authorized execute mode may eventually invoke Stripe SDK (none automated in PR-024). */
  automatedLiveExecution: boolean;
  plannedSteps: string[];
  teardownPolicy: string;
  relatedAutomatedTests: string[];
  stripeObjectIdSlots: string[];
}

export const STRIPE_TEST_MODE_CERT_SCENARIO_REGISTRY: StripeTestModeCertScenarioDefinition[] = [
  {
    scenarioId: 'JA-STI-01',
    title: '100% discount commercial subscription',
    findings: ['STI-F004'],
    evidenceTier: 'GENUINE_STRIPE_TEST_MODE',
    automatedLiveExecution: false,
    plannedSteps: [
      'Isolate SynqDrive test org + SUB commercial subscription in trial/active state',
      'Confirm SUB discount intent → STI discount projection command (consumer flag Owner-armed only)',
      'Create or attach Stripe 100% coupon on subscription; capture cus_/sub_/coupon ids',
      'Assert invoice total 0 and mirror rows updated for tenant scope',
    ],
    teardownPolicy: 'Remove subscription discounts and delete ephemeral Stripe coupons when Owner cleanup attestation is recorded',
    relatedAutomatedTests: [
      'backend/src/modules/billing/sti-acc-cat-03-discount-projection.acceptance.spec.ts',
      'backend/src/modules/billing/stripe/discount-projection/discount-projection-financial-safety.spec.ts',
    ],
    stripeObjectIdSlots: ['customerId', 'subscriptionId', 'couponId'],
  },
  {
    scenarioId: 'JA-STI-02',
    title: 'Renewal after discount expiry',
    findings: ['STI-F004'],
    evidenceTier: 'GENUINE_STRIPE_TEST_MODE',
    automatedLiveExecution: false,
    plannedSteps: [
      'Start from JA-STI-01 state with discount end aligned to commercial validTo',
      'Advance billing period or wait for renewal invoice in Test Mode clock',
      'Capture renewal invoice id and charged amount after discount removal',
      'Verify STI mirror + SUB commercial outcome via joint evidence bundle',
    ],
    teardownPolicy: 'Cancel subscription at period end; delete coupons created for scenario',
    relatedAutomatedTests: [
      'backend/src/modules/billing/sti-acc-cat-03-discount-projection.acceptance.spec.ts',
    ],
    stripeObjectIdSlots: ['subscriptionId', 'invoiceId'],
  },
  {
    scenarioId: 'JA-STI-03',
    title: 'Payment method setup (success, abandon, fail)',
    findings: ['STI-F010', 'STI-F020'],
    evidenceTier: 'GENUINE_STRIPE_TEST_MODE',
    automatedLiveExecution: false,
    plannedSteps: [
      'Tenant user invokes SetupIntent or Customer Portal session (STI hybrid PM APIs)',
      'Success path: complete card 4242 in Test Mode; record seti_/pm_ ids',
      'Abandon path: expire session without confirmation',
      'Fail path: use decline test PM; assert no default PM promotion',
    ],
    teardownPolicy: 'Detach test payment methods from customer; invalidate portal sessions',
    relatedAutomatedTests: [
      'backend/src/modules/billing/stripe-payment-method.service.spec.ts',
      'backend/src/modules/billing/tenant-billing-payment-methods.service.spec.ts',
    ],
    stripeObjectIdSlots: ['customerId', 'setupIntentId', 'paymentMethodId'],
  },
  {
    scenarioId: 'JA-STI-04',
    title: 'Invoice list, detail, and PDF mirror',
    findings: ['STI-F012', 'STI-F013', 'STI-F014', 'STI-F015'],
    evidenceTier: 'GENUINE_STRIPE_TEST_MODE',
    automatedLiveExecution: false,
    plannedSteps: [
      'Finalize Test Mode invoice with hosted URL',
      'Trigger invoice.updated / paid webhooks (replay or live)',
      'Assert tenant invoice list, detail fields, PDF/hosted-invoice errors distinct',
    ],
    teardownPolicy: 'Void open invoices; retain webhook replay fixtures only in repo',
    relatedAutomatedTests: [
      'backend/src/modules/billing/stripe-invoice-mirror.service.spec.ts',
      'backend/src/modules/billing/tenant-billing-invoices.service.spec.ts',
    ],
    stripeObjectIdSlots: ['invoiceId', 'customerId'],
  },
  {
    scenarioId: 'JA-STI-05',
    title: 'Duplicate webhook delivery',
    findings: ['STI-F006', 'STI-F007'],
    evidenceTier: 'GENUINE_STRIPE_TEST_MODE',
    automatedLiveExecution: false,
    plannedSteps: [
      'Deliver identical Stripe event id twice to billing webhook ingress',
      'First pass processes; second pass dedupes without double financial effect',
      'Optional UNRESOLVED_MAPPING recovery path for missing org metadata',
    ],
    teardownPolicy: 'No Stripe object cleanup; clear dedup keys only in isolated test org DB',
    relatedAutomatedTests: [
      'backend/src/modules/billing/stripe-webhook.service.spec.ts',
      'backend/src/modules/billing/stripe-webhook.characterization.spec.ts',
    ],
    stripeObjectIdSlots: ['eventId'],
  },
  {
    scenarioId: 'JA-STI-06',
    title: 'Payment failure → SUB evidence (no STI suspension)',
    findings: ['STI-F016', 'OPD-01'],
    evidenceTier: 'GENUINE_STRIPE_TEST_MODE',
    automatedLiveExecution: false,
    plannedSteps: [
      'Force invoice.payment_failed in Test Mode with Smart Retry enabled',
      'Assert STI emits provider settlement/failure evidence toward SUB ingress',
      'Confirm STI does not locally suspend product access',
    ],
    teardownPolicy: 'Mark invoice uncollectible or void; reset SUB test tenant grace state',
    relatedAutomatedTests: ['backend/src/modules/billing/stripe-webhook.matrix.spec.ts'],
    stripeObjectIdSlots: ['invoiceId', 'customerId'],
  },
  {
    scenarioId: 'JA-STI-07',
    title: 'Webhook loop prevention',
    findings: ['STI-F002'],
    evidenceTier: 'POSTGRES_INTEGRATION',
    automatedLiveExecution: false,
    plannedSteps: [
      'Simulate outbound Stripe sync origin marker on subscription update',
      'Replay inbound customer.subscription.updated from Stripe',
      'Assert outbound sync suppressed (no loop)',
    ],
    teardownPolicy: 'Database rollback in isolated Postgres integration environment',
    relatedAutomatedTests: [
      'backend/src/modules/billing/events/billing-stripe-sync.listener.service.spec.ts',
    ],
    stripeObjectIdSlots: ['subscriptionId'],
  },
  {
    scenarioId: 'JA-STI-08',
    title: 'aggregateId outbox consumer',
    findings: ['STI-F003'],
    evidenceTier: 'POSTGRES_INTEGRATION',
    automatedLiveExecution: false,
    plannedSteps: [
      'Emit billing domain outbox event with UUID aggregateId',
      'Run consumer / adapter path',
      'Assert SUB ingress receives correctly keyed aggregate',
    ],
    teardownPolicy: 'Truncate test outbox rows for scenario org',
    relatedAutomatedTests: [
      'backend/src/modules/billing/events/billing-stripe-sync.listener.service.spec.ts',
    ],
    stripeObjectIdSlots: ['aggregateId'],
  },
  {
    scenarioId: 'JA-STI-09',
    title: 'Discount projection fail-closed',
    findings: ['STI-F004', 'OPD-03'],
    evidenceTier: 'GENUINE_STRIPE_TEST_MODE',
    automatedLiveExecution: false,
    plannedSteps: [
      'Submit unsupported discount projection mapping scope in Test Mode org',
      'Assert fail-closed response and optional pause_collection outcome',
      'Verify no silent partial Stripe discount application',
    ],
    teardownPolicy: 'Resume collection if paused; clear failed projection outbox deliveries',
    relatedAutomatedTests: [
      'backend/src/modules/billing/stripe/discount-projection/discount-projection-financial-safety.spec.ts',
      'backend/src/modules/billing/sti-acc-cat-03-discount-projection.acceptance.spec.ts',
    ],
    stripeObjectIdSlots: ['subscriptionId'],
  },
  {
    scenarioId: 'JA-STI-10',
    title: 'Catalog dry-run (no OPD-04 production consumer)',
    findings: ['STI-F005', 'STI-F023'],
    evidenceTier: 'GENUINE_STRIPE_TEST_MODE',
    automatedLiveExecution: false,
    plannedSteps: [
      'Run catalog publish manifest validation + dryRunSyncPriceVersion',
      'Run account verify (read-only accounts.retrieve) against STRIPE_ACCOUNT_ID',
      'Assert no catalog consumer production flag arming',
    ],
    teardownPolicy: 'No Stripe catalog mutations in dry-run; delete only objects created if live publish mistakenly armed',
    relatedAutomatedTests: [
      'backend/src/modules/billing/sti-acc-f005-f023-catalog.acceptance.spec.ts',
    ],
    stripeObjectIdSlots: ['accountId', 'priceVersionId'],
  },
];

export function getScenarioById(id: JaStiScenarioId): StripeTestModeCertScenarioDefinition {
  const found = STRIPE_TEST_MODE_CERT_SCENARIO_REGISTRY.find((s) => s.scenarioId === id);
  if (!found) {
    throw new Error(`Unknown JA-STI scenario: ${id}`);
  }
  return found;
}

export function assertRegistryCoversMandatoryJaStiScenarios(): void {
  const ids = new Set(STRIPE_TEST_MODE_CERT_SCENARIO_REGISTRY.map((s) => s.scenarioId));
  for (const required of [
    'JA-STI-01',
    'JA-STI-02',
    'JA-STI-03',
    'JA-STI-04',
    'JA-STI-05',
    'JA-STI-06',
    'JA-STI-07',
    'JA-STI-08',
    'JA-STI-09',
    'JA-STI-10',
  ] as const) {
    if (!ids.has(required)) {
      throw new Error(`STI Test Mode registry missing mandatory scenario ${required}`);
    }
  }
}