import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Portable SEAL-C screenshot/report root (under e2e test-results by default). */
export const SEAL_C_EVIDENCE_DIR = process.env.SEAL_C_EVIDENCE_DIR
  ? path.resolve(process.env.SEAL_C_EVIDENCE_DIR)
  : path.join(here, 'test-results', 'seal-c-evidence');

export function sealCEvidencePath(filename: string): string {
  return path.join(SEAL_C_EVIDENCE_DIR, filename);
}

export async function ensureSealCEvidenceDir(): Promise<void> {
  await fs.mkdir(SEAL_C_EVIDENCE_DIR, { recursive: true });
}