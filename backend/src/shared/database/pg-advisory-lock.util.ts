import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';

type TxClient = Prisma.TransactionClient;
type SqlExecutor = {
  $executeRaw: Prisma.TransactionClient['$executeRaw'];
  $queryRaw: Prisma.TransactionClient['$queryRaw'];
};

/** 64-bit advisory lock keys derived from a stable seed (two signed int4 keys). */
export function pgAdvisoryLockKeysFromSeed(seed: string): [number, number] {
  const hash = createHash('sha256').update(seed).digest();
  return [hash.readInt32BE(0), hash.readInt32BE(4)];
}

/** Serialize critical writes that share a string identity (hashed for pg_advisory_xact_lock). */
export async function acquirePgAdvisoryXactLock(
  tx: TxClient,
  lockKey: string,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
}

/**
 * Transaction-scoped advisory lock with 64-bit key width (two int4 halves of SHA256).
 * Prefer over single hashtext() when collision surface matters.
 */
export async function acquirePgAdvisoryXactLock64(
  tx: TxClient,
  lockKey: string,
): Promise<void> {
  const [k1, k2] = pgAdvisoryLockKeysFromSeed(lockKey);
  await tx.$executeRaw`SELECT pg_advisory_xact_lock((${k1})::int, (${k2})::int)`;
}

/** Session-scoped advisory lock — must pair with `releasePgAdvisorySessionLock64` in `finally`. */
export async function acquirePgAdvisorySessionLock64(
  client: SqlExecutor,
  lockKey: string,
): Promise<void> {
  const [k1, k2] = pgAdvisoryLockKeysFromSeed(lockKey);
  await client.$executeRaw`SELECT pg_advisory_lock((${k1})::int, (${k2})::int)`;
}

export async function releasePgAdvisorySessionLock64(
  client: SqlExecutor,
  lockKey: string,
): Promise<void> {
  const [k1, k2] = pgAdvisoryLockKeysFromSeed(lockKey);
  const rows = await client.$queryRaw<{ released: boolean }[]>`
    SELECT pg_advisory_unlock((${k1})::int, (${k2})::int) AS released
  `;
  if (!rows[0]?.released) {
    throw new Error(`pg_advisory_unlock failed for lock key ${lockKey}`);
  }
}

export function vehicleDimoBindingLockKey(dimoVehicleId: string): string {
  return `vehicle-dimo-binding:${dimoVehicleId}`;
}

export function subscriptionDraftLockKey(organizationId: string): string {
  return `subscription-draft:${organizationId}`;
}

export function organizationOffboardingPrepareLockKey(organizationId: string): string {
  return `organization-offboarding-prepare:${organizationId}`;
}

export function organizationOffboardingExecuteLockKey(organizationId: string): string {
  return `organization-offboarding-execute:${organizationId}`;
}

export function organizationOffboardingFinalizeLockKey(organizationId: string): string {
  return `organization-offboarding-finalize:${organizationId}`;
}

export function userEmailRegistrationLockKey(email: string): string {
  return `user-email-registration:${email.trim().toLowerCase()}`;
}

export function prospectConversionOrgCreateLockKey(lockSeed: string): string {
  return `prospect-conversion-org-create:${lockSeed.trim().toLowerCase()}`;
}

/** Global serialization for MA prospect→org create (rare; avoids per-signal lock divergence). */
export function prospectConversionGlobalOrgCreateLockKey(): string {
  return 'prospect-conversion-org-create:global';
}
