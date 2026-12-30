import { registerAs } from '@nestjs/config';

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw == null || raw.trim() === '') return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : fallback;
}

/** Explicit `ENV=true` only — default **false** (no AI research worker without Owner opt-in). */
function envExplicitTrue(name: string): boolean {
  return (process.env[name] ?? '').trim().toLowerCase() === 'true';
}

/** PRS P6 — BullMQ `prospects.ai.research` processor skeleton (Mistral body U-P6-003). */
export default registerAs('prsAiResearch', () => {
  const workerEnabled = envExplicitTrue('PRS_AI_RESEARCH_WORKER_ENABLED');

  const executionEnabled = envExplicitTrue('PRS_AI_RESEARCH_EXECUTION_ENABLED');

  const applyEnabled = envExplicitTrue('PRS_AI_RESEARCH_APPLY_ENABLED');

  return {
    workerEnabled,
    executionEnabled,
    applyEnabled,
    jobAttempts: Math.max(1, intEnv('PRS_AI_RESEARCH_JOB_ATTEMPTS', 3)),
    /** Stub reserve when execution gate off (released on terminal — no provider spend). */
    stubReserveEurMicros: 1n,
    /** Skeleton reconcile amount when execution gate on (tests mock gateway — no live spend). */
    executionReconcileEurMicros: 1n,
  };
});