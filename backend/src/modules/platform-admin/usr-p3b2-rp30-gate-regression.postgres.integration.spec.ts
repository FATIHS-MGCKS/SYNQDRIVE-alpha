/**
 * USR-P3B.2 — RP30 gate manifest + P3B.1 non-regression wiring.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { createUsrP3a3IdentityPgStack } from '@modules/users/testing/usr-p3a3-identity-pg-stack.helper';
import { assertUsrP3b2DisposableDb, USR_P3B2_PG_OPT_IN } from './testing/usr-p3b2-pg.harness';
import { assertUsrP3b1DisposableDb } from './testing/usr-p3b1-pg.harness';

const run = process.env[USR_P3B2_PG_OPT_IN] === '1';

(run ? describe : describe.skip)('USR-P3B.2 RP30 gate regression (PostgreSQL)', () => {
  jest.setTimeout(60_000);
  let prisma: PrismaClient;

  beforeAll(() => {
    assertUsrP3b2DisposableDb();
    assertUsrP3b1DisposableDb();
    prisma = new PrismaClient();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('RP30 — P3B.2 gate suites wired with evidence validator + P3B.1 manifest parity', async () => {
    const p3b2Manifest = JSON.parse(
      readFileSync(resolve(process.cwd(), 'scripts/test/usr-p3b2-gate-suite-manifest.json'), 'utf8'),
    ) as { suites: Array<{ specSuffix: string; id: string }> };
    expect(p3b2Manifest.suites.length).toBeGreaterThanOrEqual(8);
    for (const suite of p3b2Manifest.suites) {
      const candidates = [
        resolve(process.cwd(), `src/modules/platform-admin/${suite.specSuffix}`),
        resolve(process.cwd(), `src/modules/users/${suite.specSuffix}`),
      ];
      expect(candidates.some((p) => existsSync(p))).toBe(true);
    }
    expect(existsSync(resolve(process.cwd(), 'scripts/test/usr-p3b2-postgres-gate-evidence.mjs'))).toBe(
      true,
    );
    expect(
      existsSync(resolve(process.cwd(), 'scripts/test/usr-p3b2-postgres-gate-evidence-negative-harness.sh')),
    ).toBe(true);

    const p3b1Manifest = JSON.parse(
      readFileSync(resolve(process.cwd(), 'scripts/test/usr-p3b1-gate-suite-manifest.json'), 'utf8'),
    ) as { suites: Array<{ specSuffix: string }> };
    expect(p3b1Manifest.suites.length).toBeGreaterThanOrEqual(7);
    for (const suite of p3b1Manifest.suites) {
      expect(
        existsSync(resolve(process.cwd(), `src/modules/platform-admin/${suite.specSuffix}`)),
      ).toBe(true);
    }

    const p3 = createUsrP3a3IdentityPgStack(prisma);
    expect(p3.lifecycle).toBeDefined();
    expect(p3.inviteAccept).toBeDefined();
  });
});