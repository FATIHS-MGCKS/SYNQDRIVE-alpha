import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(SCRIPT_DIR, '../../..');

export const LEDGER_REL = 'architecture/platform-reorientation/PROGRESS_LEDGER.md';
export const EVENTS_REL =
  'architecture/merge-orchestration-infrastructure/ledger/events';

export const LEDGER_PATH = path.join(REPO_ROOT, LEDGER_REL);
export const EVENTS_DIR = path.join(REPO_ROOT, EVENTS_REL);

export const SCHEMA_V1 = 'moi.ledger.event.v1';

export const MARKER_FROZEN_END = '<!-- MOI_LEDGER_FROZEN_SNAPSHOT_END -->';
export const MARKER_GENERATED_BEGIN_PREFIX = '<!-- MOI_LEDGER_GENERATED_BEGIN';
export const MARKER_GENERATED_END = '<!-- MOI_LEDGER_GENERATED_END -->';

/** Table columns in PROGRESS_LEDGER.md (order matters for rendering). */
export const LEDGER_COLUMN_COUNT = 12;