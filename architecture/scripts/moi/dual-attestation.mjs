import fs from 'node:fs';
import path from 'node:path';
import { stableAttestationId } from './integration-candidate.mjs';

/**
 * @param {string} requestId
 * @param {string} outDir
 * @param {object} artifacts
 */
export function writeDualAttestationArtifacts(requestId, outDir, artifacts) {
  const dir = path.join(outDir, requestId);
  fs.mkdirSync(dir, { recursive: true });

  const files = {
    'pr_head_attestation.json': artifacts.prHead,
    'integration_candidate.json': artifacts.integrationCandidate,
    'equivalence_record.json': artifacts.equivalence,
    'shadow.json': artifacts.shadowSummary,
  };

  for (const [name, payload] of Object.entries(files)) {
    if (!payload) continue;
    fs.writeFileSync(path.join(dir, name), `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  }
  return dir;
}

/**
 * @param {object} params
 */
export function buildPrHeadAttestation(params) {
  return {
    schema: 'moi.merge.attestation.pr_head.v1',
    attestation_id: stableAttestationId(),
    pr_number: params.prNumber,
    pr_head_sha: params.prHeadSha,
    base_sha: params.baseSha,
    live_base_sha: params.liveBaseSha ?? null,
    mergeable: params.mergeable ?? null,
    head_certification: params.headCertification ?? null,
    mandatory_ci_verified: params.headCertification?.mandatory_ci_verified ?? false,
    captured_at: new Date().toISOString(),
    workflow_run_id: process.env.GITHUB_RUN_ID ?? 'local',
  };
}