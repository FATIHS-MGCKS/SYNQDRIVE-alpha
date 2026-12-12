import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(SCRIPT_DIR, '../../..');

export const MOI_ROOT = path.join(
  REPO_ROOT,
  'architecture/merge-orchestration-infrastructure',
);

export const INTENTS_RECORDS_DIR = path.join(MOI_ROOT, 'intents/records');
export const INTENTS_EVENTS_DIR = path.join(MOI_ROOT, 'intents/events');
export const INTENTS_FIXTURES_DIR = path.join(MOI_ROOT, 'intents/fixtures');
export const ATTESTATIONS_DIR = path.join(MOI_ROOT, 'evidence/attestations');

export const INTENT_SCHEMA_V1 = 'moi.merge.intent.v1';
export const INTENT_EVENT_SCHEMA_V1 = 'moi.merge.intent.event.v1';

/** Admitted MOI Lite master plan pin (Owner admission). */
export const ADMITTED_LITE_PLAN_SHA =
  'cfc7875d661e6311f366a3726336e3ad66e1b9b9';

export const TRUSTED_INTENT_WRITERS = new Set(['FATIHS-MGCKS', 'cursor[bot]']);

export const INTEGRATION_CONCURRENCY_GROUP = 'synqdrive-main-integration';

/** MOI-AMD-001 documented native queue depth. */
export const NATIVE_QUEUE_MAX_PENDING = 100;

/** Fairness: max reschedules before escalation event. */
export const MAX_DEFERRAL_BEFORE_ESCALATION = 8;