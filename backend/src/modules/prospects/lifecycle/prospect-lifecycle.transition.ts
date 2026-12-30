import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ProspectStatus } from '@prisma/client';

type LifecycleFixture = {
  terminalStatuses: ProspectStatus[];
  standardTransitions: Record<string, ProspectStatus[]>;
};

const LIFECYCLE_FIXTURE_RELATIVE =
  'architecture/prospects/fixtures/acquisition-lifecycle-v1-transitions.json';

/** Resolves monorepo root from compiled `dist/.../lifecycle` or source `src/.../lifecycle`. */
function resolveLifecycleFixturePath(): string {
  const candidates = [
    join(__dirname, '../../../../../..'),
    join(__dirname, '../../../../..'),
  ];
  for (const repoRoot of candidates) {
    const fixturePath = join(repoRoot, LIFECYCLE_FIXTURE_RELATIVE);
    if (existsSync(fixturePath)) {
      return fixturePath;
    }
  }
  throw new Error(
    `Missing ${LIFECYCLE_FIXTURE_RELATIVE} (searched from lifecycle module dir=${__dirname})`,
  );
}

const FIXTURE = JSON.parse(readFileSync(resolveLifecycleFixturePath(), 'utf8')) as LifecycleFixture;

export const PROSPECT_LIFECYCLE_TERMINAL_STATUSES: ReadonlySet<ProspectStatus> = new Set(
  FIXTURE.terminalStatuses,
);

export const PROSPECT_LIFECYCLE_STANDARD_TRANSITIONS: Readonly<
  Record<ProspectStatus, readonly ProspectStatus[]>
> = Object.freeze(
  Object.fromEntries(
    Object.entries(FIXTURE.standardTransitions).map(([from, targets]) => [
      from,
      Object.freeze([...targets]),
    ]),
  ) as Record<ProspectStatus, readonly ProspectStatus[]>,
);

export function isProspectLifecycleStatus(value: string): value is ProspectStatus {
  return Object.prototype.hasOwnProperty.call(PROSPECT_LIFECYCLE_STANDARD_TRANSITIONS, value);
}

export function standardProspectLifecycleTargets(from: ProspectStatus): readonly ProspectStatus[] {
  return PROSPECT_LIFECYCLE_STANDARD_TRANSITIONS[from] ?? [];
}

export type ProspectLifecycleTransitionContext = {
  /** Status before entering the current ON_HOLD (when prospect is ON_HOLD). */
  onHoldResumeStatus?: ProspectStatus | null;
  /** Prospect already has durable org linkage. */
  hasConvertedOrg: boolean;
  /** Non-linear sales path (`prospects.lifecycle.override` semantics — WRITE grant). */
  nonLinearOverride?: boolean;
};

export function isProspectLifecycleTransitionAllowed(
  from: ProspectStatus,
  to: ProspectStatus,
  ctx: ProspectLifecycleTransitionContext,
): boolean {
  if (from === to) return false;

  if (to === ProspectStatus.CONVERTED && !ctx.hasConvertedOrg) {
    return false;
  }

  if (ctx.nonLinearOverride) {
    return true;
  }

  if (from === ProspectStatus.ON_HOLD) {
    const resume = ctx.onHoldResumeStatus;
    if (resume && to === resume) return true;
    return standardProspectLifecycleTargets(from).includes(to);
  }

  return standardProspectLifecycleTargets(from).includes(to);
}