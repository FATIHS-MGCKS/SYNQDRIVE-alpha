import type { StripeTestModeCertEvidenceBundle } from '../../../../scripts/cert/stripe-test-mode/stripe-test-mode-cert.evidence.types';
import type { JaObsScenarioId, JOINT_ACCEPTANCE_EVIDENCE_SCHEMA } from './joint-acceptance.constants';

export type JointAcceptanceRunMode = 'plan' | 'validate-config' | 'execute';

export type JointAcceptanceEvidenceTier =
  | 'HARNESS_STUB'
  | 'GENUINE_STRIPE_TEST_MODE'
  | 'PRODUCTION_READ_ONLY_FORBIDDEN';

export interface JointAcceptanceAdmissionEvidence {
  admissionGate: 'STRIPE_TEST_ADMISSION_REQUIRED';
  testAdmissionAuthorized: boolean;
  testAdmissionDenialReason: string | null;
  stripeWriteAuthorized: boolean;
  stripeWriteDenialReason: string | null;
  isolatedTestOrgId: string;
  productionFsMobilityOrgBlocked: boolean;
  t3FinancialTruthEligible: boolean;
  cat03ExecuteEligible: boolean;
  liveStripeCallsAttempted: number;
}

export interface JointObsScenarioEvidence {
  scenarioId: JaObsScenarioId;
  title: string;
  findings: string[];
  jointAcceptanceId: string;
  evidenceTier: JointAcceptanceEvidenceTier;
  status: 'PLANNED' | 'CONFIG_VALIDATED' | 'ADMISSION_GATED' | 'LIVE_NOT_AUTOMATED';
  plannedSteps: string[];
  relatedAutomatedTests: string[];
  notes: string[];
}

export interface JointAcceptanceEvidenceBundle {
  schema: typeof JOINT_ACCEPTANCE_EVIDENCE_SCHEMA;
  harnessVersion: string;
  runMode: JointAcceptanceRunMode;
  admission: JointAcceptanceAdmissionEvidence;
  stiStripeTestModeCert: StripeTestModeCertEvidenceBundle | null;
  subObsScenarios: JointObsScenarioEvidence[];
  summary: {
    subObsPlanned: number;
    stiScenariosPlanned: number;
    admissionGated: number;
  };
  evidenceSha256: string;
  notes: string[];
}