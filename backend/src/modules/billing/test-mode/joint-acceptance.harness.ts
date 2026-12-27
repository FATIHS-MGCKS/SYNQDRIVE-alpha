import { createHash } from 'node:crypto';
import { runStripeTestModeCertification } from '../../../../scripts/cert/stripe-test-mode/stripe-test-mode-cert.harness.runner';
import type { StripeTestModeCertRunMode } from '../../../../scripts/cert/stripe-test-mode/stripe-test-mode-cert.evidence.types';
import { NoopStripeTestModeCertNetworkPort } from '../../../../scripts/cert/stripe-test-mode/stripe-test-mode-cert.network-port';
import {
  FS_MOBILITY_REPLAY_SCENARIO_REGISTRY,
  assertFsMobilityReplayRegistryComplete,
} from './fs-mobility-scenario.registry';
import {
  JOINT_ACCEPTANCE_EVIDENCE_SCHEMA,
  JOINT_ACCEPTANCE_HARNESS_VERSION,
  STRIPE_TEST_ADMISSION_REQUIRED,
} from './joint-acceptance.constants';
import {
  assertExecuteModeJointAuthorization,
  buildJointAdmissionEvidence,
} from './joint-acceptance.authorization';
import type {
  JointAcceptanceEvidenceBundle,
  JointAcceptanceRunMode,
  JointObsScenarioEvidence,
} from './joint-acceptance.types';
import type { JointAcceptanceNetworkPort } from './joint-acceptance.network-port';
import { defaultJointAcceptanceNetworkPort } from './joint-acceptance.network-port';

export interface RunJointAcceptanceHarnessInput {
  runMode: JointAcceptanceRunMode;
  env?: NodeJS.ProcessEnv;
  networkPort?: JointAcceptanceNetworkPort;
  stiNetworkPort?: NoopStripeTestModeCertNetworkPort;
}

export interface RunJointAcceptanceHarnessResult {
  bundle: JointAcceptanceEvidenceBundle;
}

function mapRunModeToSti(runMode: JointAcceptanceRunMode): StripeTestModeCertRunMode {
  return runMode;
}

function buildSubObsScenarioEvidence(
  runMode: JointAcceptanceRunMode,
  admissionGated: boolean,
): JointObsScenarioEvidence[] {
  return FS_MOBILITY_REPLAY_SCENARIO_REGISTRY.map((def) => {
    const notes: string[] = [
      `isolated org only — production F.S Mobility (${'faa710c9-6d91-4079-a7d5-91fdccdec14a'}) excluded`,
      `STI peer scenarios: ${def.relatedStiScenarioIds.join(', ')}`,
    ];

    let status: JointObsScenarioEvidence['status'] = 'PLANNED';
    if (runMode === 'validate-config') {
      status = 'CONFIG_VALIDATED';
      notes.push('validate-config: registry verified; no Stripe network');
    } else if (runMode === 'execute') {
      status = admissionGated ? 'ADMISSION_GATED' : 'LIVE_NOT_AUTOMATED';
      notes.push(
        admissionGated
          ? `execute blocked: ${STRIPE_TEST_ADMISSION_REQUIRED} + STRIPE_TEST_MODE_WRITE required for T3`
          : 'execute: admission satisfied; automated live OBS replay not enabled in harness v1',
      );
    } else {
      notes.push('plan: dry-run playbook — STI cert plan composed; no Stripe network');
    }

    return {
      scenarioId: def.scenarioId,
      title: def.title,
      findings: def.findings,
      jointAcceptanceId: def.jointAcceptanceId,
      evidenceTier: def.evidenceTier,
      status,
      plannedSteps: def.plannedSteps,
      relatedAutomatedTests: def.relatedAutomatedTests,
      notes,
    };
  });
}

function sealJointBundle(
  partial: Omit<JointAcceptanceEvidenceBundle, 'evidenceSha256'>,
): JointAcceptanceEvidenceBundle {
  const canonical = JSON.stringify({
    schema: partial.schema,
    harnessVersion: partial.harnessVersion,
    runMode: partial.runMode,
    admission: partial.admission,
    stiStripeTestModeCert: partial.stiStripeTestModeCert
      ? partial.stiStripeTestModeCert.evidenceSha256
      : null,
    subObsScenarios: partial.subObsScenarios.map((s) => s.scenarioId),
    summary: partial.summary,
    notes: partial.notes,
  });
  const evidenceSha256 = createHash('sha256').update(canonical).digest('hex');
  return { ...partial, evidenceSha256 };
}

export async function runJointAcceptanceHarness(
  input: RunJointAcceptanceHarnessInput,
): Promise<RunJointAcceptanceHarnessResult> {
  assertFsMobilityReplayRegistryComplete();

  const env = input.env ?? process.env;
  const networkPort = input.networkPort ?? defaultJointAcceptanceNetworkPort;
  const stiPort = input.stiNetworkPort ?? new NoopStripeTestModeCertNetworkPort();

  if (input.runMode === 'execute') {
    assertExecuteModeJointAuthorization(env);
  }

  const stiResult = await runStripeTestModeCertification({
    runMode: mapRunModeToSti(input.runMode),
    env,
    networkPort: stiPort,
  });

  const admissionPreview = buildJointAdmissionEvidence(input.runMode, 0, env);
  const admissionGated = !admissionPreview.testAdmissionAuthorized || !admissionPreview.stripeWriteAuthorized;

  const subObsScenarios = buildSubObsScenarioEvidence(input.runMode, admissionGated);

  if (input.runMode === 'execute' && !admissionGated) {
    for (const def of FS_MOBILITY_REPLAY_SCENARIO_REGISTRY) {
      await networkPort.invokeLiveStripeStep(def.scenarioId, 0);
    }
  }

  const liveStripeCallsAttempted =
    networkPort.attemptedOutboundCalls + stiPort.attemptedOutboundCalls;

  const admission = buildJointAdmissionEvidence(
    input.runMode,
    liveStripeCallsAttempted,
    env,
  );

  const bundle = sealJointBundle({
    schema: JOINT_ACCEPTANCE_EVIDENCE_SCHEMA,
    harnessVersion: JOINT_ACCEPTANCE_HARNESS_VERSION,
    runMode: input.runMode,
    admission,
    stiStripeTestModeCert: stiResult.bundle,
    subObsScenarios,
    summary: {
      subObsPlanned: subObsScenarios.length,
      stiScenariosPlanned: stiResult.bundle.scenarios.length,
      admissionGated: subObsScenarios.filter((s) => s.status === 'ADMISSION_GATED').length,
    },
    notes: [
      'SUB-P2-PR-052 joint harness — default CI: plan mode only',
      `${STRIPE_TEST_ADMISSION_REQUIRED}: set STRIPE_TEST_ADMISSION + STRIPE_TEST_MODE_WRITE + sk_test_* for T3 execute`,
      'No production F.S Mobility mutations (CAT-03)',
      ...stiResult.configValidation.messages,
    ],
  });

  return { bundle };
}

/** Financial-truth / CAT-03 T3 closure — false unless Owner test admission + write auth (no stub bypass). */
export function evaluateT3FinancialTruthClosure(bundle: JointAcceptanceEvidenceBundle): boolean {
  return bundle.admission.t3FinancialTruthEligible && bundle.admission.cat03ExecuteEligible;
}