/**
 * P2 pricebook integrity and atomicity certification (disposable PostgreSQL only).
 *
 * This suite intentionally uses real PostgreSQL sessions. It proves physical
 * connection pinning, lock-before-BEGIN, retries, atomic business/audit/outbox
 * writes, revision admission, effective-window behavior and trigger guards.
 */
import { HttpException } from '@nestjs/common';
import {
  BillingPriceVersionStatus,
  BillingProductRole,
  BillingTierMode,
  BusinessType,
  PrismaClient,
} from '@prisma/client';
import { Pool } from 'pg';
import { PricebookMutationAuthorityService } from './pricebook-mutation-authority.service';
import { PricebookService } from './pricebook.service';
import { assertPricebookPublishDisposablePostgres } from './testing/pricebook-publish-disposable-postgres-preflight';
import { syncPriceBookVersionCounterForTest } from './testing/pricebook-version-counter-test.util';

const OPT_IN = 'PRICEBOOK_PUBLISH_POSTGRES_INTEGRATION';
const LIVE = process.env[OPT_IN] === '1';

function pgConnectionString() {
  const parsed = new URL(process.env.DATABASE_URL!);
  parsed.searchParams.delete('schema');
  return parsed.toString();
}

function errorCode(error: unknown): string | undefined {
  if (!(error instanceof HttpException)) return undefined;
  const response = error.getResponse();
  return typeof response === 'object' && response
    ? (response as { code?: string }).code
    : undefined;
}

async function executePg(sql: string) {
  const pool = new Pool({ connectionString: pgConnectionString() });
  try {
    await pool.query(sql);
  } finally {
    await pool.end();
  }
}

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

async function waitUntil(check: () => Promise<boolean>, timeoutMs = 2_000) {
  const deadline = performance.now() + timeoutMs;
  while (performance.now() < deadline) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('Timed out waiting for PostgreSQL test condition.');
}

async function seedBook(prisma: PrismaClient, prefix: string) {
  const key = `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const catalog = await prisma.billingCatalogProduct.create({
    data: {
      key,
      name: key,
      productRole: BillingProductRole.BASE_PLAN,
    },
  });
  const book = await prisma.billingPriceBook.create({
    data: {
      name: key,
      productKey: key,
      billingProductId: catalog.id,
      currency: 'EUR',
    },
  });
  await syncPriceBookVersionCounterForTest(prisma, book.id);
  return { book, catalog };
}

async function seedDraft(
  prisma: PrismaClient,
  bookId: string,
  versionNumber = 1,
  unitPriceCents = 1000,
) {
  const version = await prisma.billingPriceVersion.create({
    data: {
      priceBookId: bookId,
      versionNumber,
      versionLabel: `v${versionNumber}`,
      status: BillingPriceVersionStatus.DRAFT,
      tierMode: BillingTierMode.VOLUME,
      tiers: {
        create: [
          {
            minVehicles: 1,
            maxVehicles: null,
            unitPriceCents,
            sortOrder: 0,
          },
        ],
      },
    },
    include: { tiers: true },
  });
  await syncPriceBookVersionCounterForTest(prisma, bookId);
  return version;
}

(LIVE ? describe : describe.skip)('P2 pricebook integrity and atomicity (postgres)', () => {
  jest.setTimeout(180_000);
  const prisma = new PrismaClient();
  let authority: PricebookMutationAuthorityService;
  let service: PricebookService;

  beforeAll(() => {
    assertPricebookPublishDisposablePostgres(OPT_IN);
    authority = new PricebookMutationAuthorityService();
    service = new PricebookService(prisma as never, authority);
  });

  afterAll(async () => {
    await authority.onModuleDestroy();
    await prisma.$disconnect();
  });

  it('pins session advisory lock and Serializable transaction to the same backend PID', async () => {
    const { book } = await seedBook(prisma, 'P2_PIN');
    const evidence = await authority.withBookMutation(book.id, async (_client, proof) => proof);
    expect(evidence.lockBackendPid).toBeGreaterThan(0);
    expect(evidence.transactionBackendPid).toBe(evidence.lockBackendPid);
    expect(evidence.attempt).toBe(1);
  });

  it('reproduces the old stale snapshot and proves lock-before-BEGIN reads the winner', async () => {
    const { book } = await seedBook(prisma, 'P2_FRESH_SNAPSHOT');
    const draft = await seedDraft(prisma, book.id);
    const pool = new Pool({ connectionString: pgConnectionString() });
    const holder = await pool.connect();
    const oldWaiter = await pool.connect();
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT pg_advisory_xact_lock(hashtext($1))', [book.id]);
      await oldWaiter.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
      const waiterPid = await oldWaiter.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      const oldLock = oldWaiter.query('SELECT pg_advisory_xact_lock(hashtext($1))', [book.id]);
      await waitUntil(async () => {
        const waiting = await holder.query<{ waiting: boolean }>(
          `SELECT wait_event_type = 'Lock' AND wait_event = 'advisory' AS waiting
           FROM pg_stat_activity WHERE pid = $1`,
          [waiterPid.rows[0].pid],
        );
        return waiting.rows[0]?.waiting === true;
      });
      await holder.query('UPDATE billing_price_versions SET version_label = $1 WHERE id = $2', [
        'winner-old-protocol',
        draft.id,
      ]);
      await holder.query('COMMIT');
      await oldLock;
      const stale = await oldWaiter.query<{ version_label: string }>(
        'SELECT version_label FROM billing_price_versions WHERE id = $1',
        [draft.id],
      );
      expect(stale.rows[0].version_label).toBe('v1');
      await oldWaiter.query('ROLLBACK');

      await holder.query('SELECT pg_advisory_lock(hashtext($1))', [book.id]);
      await holder.query('BEGIN');
      await holder.query('UPDATE billing_price_versions SET version_label = $1 WHERE id = $2', [
        'winner-new-protocol',
        draft.id,
      ]);
      const freshRead = authority.withBookMutation(book.id, async (client) => {
        const row = await client.query<{ version_label: string }>(
          'SELECT version_label FROM billing_price_versions WHERE id = $1',
          [draft.id],
        );
        return row.rows[0].version_label;
      });
      await new Promise((resolve) => setTimeout(resolve, 30));
      await holder.query('COMMIT');
      await holder.query('SELECT pg_advisory_unlock(hashtext($1))', [book.id]);
      await expect(freshRead).resolves.toBe('winner-new-protocol');
    } finally {
      await holder.query('ROLLBACK').catch(() => undefined);
      await oldWaiter.query('ROLLBACK').catch(() => undefined);
      await holder
        .query('SELECT pg_advisory_unlock(hashtext($1))', [book.id])
        .catch(() => undefined);
      holder.release();
      oldWaiter.release();
      await pool.end();
    }
  });

  it.each(['40001', '40P01', 'P2034'])(
    'restarts the complete transaction on retryable %s while retaining the session lock',
    async (retryCode) => {
      const { book } = await seedBook(prisma, 'P2_RETRY');
      const attempts: number[] = [];
      const pids: number[] = [];
      const result = await authority.withBookMutation(book.id, async (_client, proof) => {
        attempts.push(proof.attempt);
        pids.push(proof.transactionBackendPid);
        if (proof.attempt === 1) {
          throw Object.assign(new Error('fault injected serialization failure'), {
            code: retryCode,
          });
        }
        return 'committed';
      });
      expect(result).toBe('committed');
      expect(attempts).toEqual([1, 2]);
      expect(new Set(pids).size).toBe(1);
    },
  );

  it('stops after three full transaction attempts with the canonical 409', async () => {
    const { book } = await seedBook(prisma, 'P2_RETRY_EXHAUST');
    const attempts: number[] = [];
    const error = await authority
      .withBookMutation(book.id, async (_client, proof) => {
        attempts.push(proof.attempt);
        throw Object.assign(new Error('fault injected deadlock'), { code: '40P01' });
      })
      .catch((caught) => caught);
    expect(attempts).toEqual([1, 2, 3]);
    expect(errorCode(error)).toBe('CONCURRENT_PRICE_BOOK_MUTATION');
  });

  it('returns typed 409 inside the shared 750ms budget when the raw hashtext lock is held', async () => {
    const { book } = await seedBook(prisma, 'P2_DEADLINE');
    const blockerPool = new Pool({ connectionString: pgConnectionString() });
    const blocker = await blockerPool.connect();
    try {
      await blocker.query('SELECT pg_advisory_lock(hashtext($1))', [book.id]);
      const started = performance.now();
      const error = await authority
        .withBookMutation(book.id, async () => 'impossible')
        .catch((caught) => caught);
      expect(errorCode(error)).toBe('CONCURRENT_PRICE_BOOK_MUTATION');
      expect(performance.now() - started).toBeLessThan(1_100);
    } finally {
      await blocker.query('SELECT pg_advisory_unlock(hashtext($1))', [book.id]);
      blocker.release();
      await blockerPool.end();
    }
  });

  it('derives statement deadlines from the shared monotonic budget', async () => {
    const { book } = await seedBook(prisma, 'P2_STATEMENT_DEADLINE');
    const started = performance.now();
    const error = await authority
      .withBookMutation(book.id, async (client) => {
        await client.query('SELECT pg_sleep(2)');
      })
      .catch((caught) => caught);
    expect(errorCode(error)).toBe('CONCURRENT_PRICE_BOOK_MUTATION');
    expect(performance.now() - started).toBeLessThan(1_100);
  });

  it('releases the advisory lock after exceptions and successful operations', async () => {
    const { book } = await seedBook(prisma, 'P2_CLEANUP');
    await expect(
      authority.withBookMutation(book.id, async () => {
        throw new Error('injected operation failure');
      }),
    ).rejects.toThrow('injected operation failure');
    await expect(authority.withBookMutation(book.id, async () => 'success')).resolves.toBe(
      'success',
    );

    const pool = new Pool({ connectionString: pgConnectionString() });
    const result = await pool.query<{ acquired: boolean }>(
      'SELECT pg_try_advisory_lock(hashtext($1)) AS acquired',
      [book.id],
    );
    expect(result.rows[0].acquired).toBe(true);
    await pool.query('SELECT pg_advisory_unlock(hashtext($1))', [book.id]);
    await pool.end();
  });

  it('saves metadata, tiers, revision and audit atomically', async () => {
    const { book } = await seedBook(prisma, 'P2_SAVE');
    const draft = await seedDraft(prisma, book.id);
    const saved = await service.saveDraftVersion(
      draft.id,
      {
        lockVersion: 0,
        versionLabel: '  Enterprise 2027  ',
        effectiveFrom: null,
        tierMode: BillingTierMode.GRADUATED,
        tiers: [
          { minVehicles: 1, maxVehicles: 4, unitPriceCents: 1200, sortOrder: 0 },
          { minVehicles: 5, maxVehicles: null, unitPriceCents: 900, sortOrder: 1 },
        ],
      },
      'actor-p2',
    );
    expect(saved.versionLabel).toBe('Enterprise 2027');
    expect(saved.lockVersion).toBe(1);
    expect(saved.tiers).toHaveLength(2);
    expect(
      await prisma.billingAuditLog.count({
        where: { entityId: draft.id, action: 'PRICE_DRAFT_SAVED' },
      }),
    ).toBe(1);
  });

  it('rejects a stale revision with an authoritative server snapshot', async () => {
    const { book } = await seedBook(prisma, 'P2_STALE');
    const draft = await seedDraft(prisma, book.id);
    await service.saveDraftVersion(draft.id, {
      lockVersion: 0,
      versionLabel: 'winner',
      effectiveFrom: null,
      tierMode: BillingTierMode.VOLUME,
      tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 500 }],
    });
    const error = await service
      .saveDraftVersion(draft.id, {
        lockVersion: 0,
        versionLabel: 'loser',
        effectiveFrom: null,
        tierMode: BillingTierMode.VOLUME,
        tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 1 }],
      })
      .catch((caught) => caught);
    expect(errorCode(error)).toBe('STALE_DRAFT_REVISION');
    const response = (error as HttpException).getResponse() as {
      serverSnapshot: { versionLabel: string; lockVersion: number };
    };
    expect(response.serverSnapshot.versionLabel).toBe('winner');
    expect(response.serverSnapshot.lockVersion).toBe(1);
  });

  it('rejects empty labels, fractional minor units and discontinuous tiers without mutation', async () => {
    const { book } = await seedBook(prisma, 'P2_VALIDATION');
    const draft = await seedDraft(prisma, book.id, 1, 1000);
    const invalidInputs = [
      {
        lockVersion: 0,
        versionLabel: '   ',
        effectiveFrom: null,
        tierMode: BillingTierMode.VOLUME,
        tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 1000 }],
        expectedCode: 'PRICE_VERSION_LABEL_INVALID',
      },
      {
        lockVersion: 0,
        versionLabel: 'fractional',
        effectiveFrom: null,
        tierMode: BillingTierMode.VOLUME,
        tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 10.5 }],
        expectedCode: 'PRICE_TIER_VALIDATION_FAILED',
      },
      {
        lockVersion: 0,
        versionLabel: 'gap',
        effectiveFrom: null,
        tierMode: BillingTierMode.VOLUME,
        tiers: [
          { minVehicles: 1, maxVehicles: 5, unitPriceCents: 1000 },
          { minVehicles: 7, maxVehicles: null, unitPriceCents: 900 },
        ],
        expectedCode: 'PRICE_TIER_VALIDATION_FAILED',
      },
    ];
    for (const { expectedCode, ...input } of invalidInputs) {
      const error = await service.saveDraftVersion(draft.id, input).catch((caught) => caught);
      expect(errorCode(error)).toBe(expectedCode);
    }
    const persisted = await prisma.billingPriceVersion.findUniqueOrThrow({
      where: { id: draft.id },
      include: { tiers: true },
    });
    expect(persisted).toMatchObject({ versionLabel: 'v1', lockVersion: 0 });
    expect(persisted.tiers[0].unitPriceCents).toBe(1000);
  });

  it('serializes publish→save and save→publish from fresh authoritative state', async () => {
    const pauseFirstMutation = () => {
      const entered = deferred();
      const release = deferred();
      const original = authority.withBookMutation.bind(authority);
      let first = true;
      const spy = jest
        .spyOn(authority, 'withBookMutation')
        .mockImplementation(async (priceBookId, operation) =>
          original(priceBookId, async (client, evidence) => {
            if (first) {
              first = false;
              entered.resolve();
              await release.promise;
            }
            return operation(client, evidence);
          }),
        );
      return { entered, release, spy };
    };

    const firstCase = await seedBook(prisma, 'P2_PUBLISH_THEN_SAVE');
    const firstDraft = await seedDraft(prisma, firstCase.book.id);
    const publishFirst = pauseFirstMutation();
    const publishResult = service.publishVersion(firstDraft.id, 'actor');
    try {
      await publishFirst.entered.promise;
      const losingSave = service.saveDraftVersion(firstDraft.id, {
        lockVersion: 0,
        versionLabel: 'must not persist',
        effectiveFrom: null,
        tierMode: BillingTierMode.VOLUME,
        tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 1 }],
      });
      await new Promise((resolve) => setTimeout(resolve, 30));
      publishFirst.release.resolve();
      await expect(publishResult).resolves.toMatchObject({ status: 'ACTIVE' });
      const saveError = await losingSave.catch((caught) => caught);
      expect(errorCode(saveError)).toBe('PRICE_VERSION_IMMUTABLE');
    } finally {
      publishFirst.release.resolve();
      publishFirst.spy.mockRestore();
    }

    const secondCase = await seedBook(prisma, 'P2_SAVE_THEN_PUBLISH');
    const secondDraft = await seedDraft(prisma, secondCase.book.id);
    const saveFirst = pauseFirstMutation();
    const saveResult = service.saveDraftVersion(secondDraft.id, {
      lockVersion: 0,
      versionLabel: 'validated winner',
      effectiveFrom: null,
      tierMode: BillingTierMode.GRADUATED,
      tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 2222 }],
    });
    try {
      await saveFirst.entered.promise;
      const followingPublish = service.publishVersion(secondDraft.id, 'actor');
      await new Promise((resolve) => setTimeout(resolve, 30));
      saveFirst.release.resolve();
      await expect(saveResult).resolves.toMatchObject({
        lockVersion: 1,
        versionLabel: 'validated winner',
      });
      await expect(followingPublish).resolves.toMatchObject({
        status: 'ACTIVE',
        versionLabel: 'validated winner',
      });
    } finally {
      saveFirst.release.resolve();
      saveFirst.spy.mockRestore();
    }
  });

  it('returns canonical CONCURRENT_PUBLISH to the double-publish loser', async () => {
    const { book } = await seedBook(prisma, 'P2_DOUBLE_PUBLISH');
    const draft = await seedDraft(prisma, book.id);
    const entered = deferred();
    const release = deferred();
    const original = authority.withBookMutation.bind(authority);
    let first = true;
    const spy = jest
      .spyOn(authority, 'withBookMutation')
      .mockImplementation(async (priceBookId, operation) =>
        original(priceBookId, async (client, evidence) => {
          if (first) {
            first = false;
            entered.resolve();
            await release.promise;
          }
          return operation(client, evidence);
        }),
      );
    try {
      const winner = service.publishVersion(draft.id, 'actor');
      await entered.promise;
      const loser = service.publishVersion(draft.id, 'actor');
      await new Promise((resolve) => setTimeout(resolve, 30));
      release.resolve();
      await expect(winner).resolves.toMatchObject({ status: 'ACTIVE' });
      expect(errorCode(await loser.catch((caught) => caught))).toBe('CONCURRENT_PUBLISH');
    } finally {
      release.resolve();
      spy.mockRestore();
    }
  });

  it('rolls back complete SaveDraft when audit insertion fails', async () => {
    const { book } = await seedBook(prisma, 'P2_SAVE_ROLLBACK');
    const draft = await seedDraft(prisma, book.id, 1, 777);
    await executePg(`
      CREATE OR REPLACE FUNCTION p2_fail_price_draft_saved_audit()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.action = 'PRICE_DRAFT_SAVED' THEN
          RAISE EXCEPTION 'p2 injected audit failure';
        END IF;
        RETURN NEW;
      END;
      $$;
      CREATE TRIGGER p2_fail_price_draft_saved_audit_trg
      BEFORE INSERT ON billing_audit_logs
      FOR EACH ROW EXECUTE FUNCTION p2_fail_price_draft_saved_audit();
    `);
    try {
      await expect(
        service.saveDraftVersion(draft.id, {
          lockVersion: 0,
          versionLabel: 'must rollback',
          effectiveFrom: null,
          tierMode: BillingTierMode.GRADUATED,
          tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 1 }],
        }),
      ).rejects.toThrow('p2 injected audit failure');
      const persisted = await prisma.billingPriceVersion.findUniqueOrThrow({
        where: { id: draft.id },
        include: { tiers: true },
      });
      expect(persisted.versionLabel).toBe('v1');
      expect(persisted).toMatchObject({ lockVersion: 0 });
      expect(persisted.tiers[0].unitPriceCents).toBe(777);
    } finally {
      await executePg(`
        DROP TRIGGER IF EXISTS p2_fail_price_draft_saved_audit_trg ON billing_audit_logs;
        DROP FUNCTION IF EXISTS p2_fail_price_draft_saved_audit();
      `);
    }
  });

  it('rolls back SaveDraft metadata, tier replacement and revision when tier insertion fails', async () => {
    const { book } = await seedBook(prisma, 'P2_SAVE_TIER_ROLLBACK');
    const draft = await seedDraft(prisma, book.id, 1, 888);
    await executePg(`
      CREATE OR REPLACE FUNCTION p2_fail_save_tier_insert()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'p2 injected tier insertion failure';
      END;
      $$;
      CREATE TRIGGER p2_fail_save_tier_insert_trg
      BEFORE INSERT ON billing_price_tiers
      FOR EACH ROW EXECUTE FUNCTION p2_fail_save_tier_insert();
    `);
    try {
      await expect(
        service.saveDraftVersion(draft.id, {
          lockVersion: 0,
          versionLabel: 'must rollback too',
          effectiveFrom: new Date('2027-01-01T00:00:00.000Z'),
          tierMode: BillingTierMode.GRADUATED,
          tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 2 }],
        }),
      ).rejects.toThrow('p2 injected tier insertion failure');
      const persisted = await prisma.billingPriceVersion.findUniqueOrThrow({
        where: { id: draft.id },
        include: { tiers: true },
      });
      expect(persisted).toMatchObject({
        versionLabel: 'v1',
        effectiveFrom: null,
        tierMode: BillingTierMode.VOLUME,
        lockVersion: 0,
      });
      expect(persisted.tiers).toHaveLength(1);
      expect(persisted.tiers[0].unitPriceCents).toBe(888);
    } finally {
      await executePg(`
        DROP TRIGGER IF EXISTS p2_fail_save_tier_insert_trg ON billing_price_tiers;
        DROP FUNCTION IF EXISTS p2_fail_save_tier_insert();
      `);
    }
  });

  it('maps trigger and unique-integrity SQLSTATEs to deterministic domain conflicts', async () => {
    const integrityCase = await seedBook(prisma, 'P2_ERROR_TRIGGER');
    const draft = await seedDraft(prisma, integrityCase.book.id);
    await executePg(`
      CREATE OR REPLACE FUNCTION p2_raise_integrity_sqlstate()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'p2 injected integrity violation' USING ERRCODE = '23506';
      END;
      $$;
      CREATE TRIGGER p2_raise_integrity_sqlstate_trg
      BEFORE UPDATE ON billing_price_versions
      FOR EACH ROW EXECUTE FUNCTION p2_raise_integrity_sqlstate();
    `);
    try {
      const error = await service
        .saveDraftVersion(draft.id, {
          lockVersion: 0,
          versionLabel: 'typed',
          effectiveFrom: null,
          tierMode: BillingTierMode.VOLUME,
          tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 1000 }],
        })
        .catch((caught) => caught);
      expect(errorCode(error)).toBe('PUBLISHED_PRICE_INTEGRITY_VIOLATION');
    } finally {
      await executePg(`
        DROP TRIGGER IF EXISTS p2_raise_integrity_sqlstate_trg ON billing_price_versions;
        DROP FUNCTION IF EXISTS p2_raise_integrity_sqlstate();
      `);
    }

    const uniqueCase = await seedBook(prisma, 'P2_ERROR_UNIQUE');
    await executePg(`
      CREATE OR REPLACE FUNCTION p2_raise_unique_sqlstate()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'p2 injected unique violation' USING ERRCODE = '23505';
      END;
      $$;
      CREATE TRIGGER p2_raise_unique_sqlstate_trg
      BEFORE INSERT ON billing_price_versions
      FOR EACH ROW EXECUTE FUNCTION p2_raise_unique_sqlstate();
    `);
    try {
      const error = await service
        .createDraftVersion(uniqueCase.book.id, { versionLabel: 'typed' })
        .catch((caught) => caught);
      expect(errorCode(error)).toBe('VERSION_NUMBER_CONFLICT');
    } finally {
      await executePg(`
        DROP TRIGGER IF EXISTS p2_raise_unique_sqlstate_trg ON billing_price_versions;
        DROP FUNCTION IF EXISTS p2_raise_unique_sqlstate();
      `);
    }
  });

  it('allocates concurrent drafts under one book lock without duplicate numbers', async () => {
    const { book } = await seedBook(prisma, 'P2_ALLOC');
    const results = await Promise.allSettled([
      service.createDraftVersion(book.id, { versionLabel: 'a' }),
      service.createDraftVersion(book.id, { versionLabel: 'b' }),
    ]);
    expect(results.every((result) => result.status === 'fulfilled')).toBe(true);
    const rows = await prisma.billingPriceVersion.findMany({
      where: { priceBookId: book.id },
      orderBy: { versionNumber: 'asc' },
    });
    expect(rows.map((row) => row.versionNumber)).toEqual([1, 2]);
  });

  it('duplicates published metadata and tiers atomically without Stripe/reference inheritance', async () => {
    const { book } = await seedBook(prisma, 'P2_DUP');
    const source = await seedDraft(prisma, book.id);
    await service.publishVersion(source.id, 'actor');
    const duplicate = await service.duplicatePublishedAsDraft(source.id, 'actor');
    expect(duplicate.status).toBe('DRAFT');
    expect(duplicate.lockVersion).toBe(0);
    expect(duplicate.publishedAt).toBeNull();
    expect(duplicate.tiers).toHaveLength(1);
    expect(
      await prisma.billingStripeCatalogMapping.count({
        where: { priceVersionId: duplicate.id },
      }),
    ).toBe(0);
  });

  it.each([
    {
      name: 'tier clone',
      setup: `
        CREATE OR REPLACE FUNCTION p2_fail_duplicate_tier()
        RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'p2 injected duplicate tier failure';
        END;
        $$;
        CREATE TRIGGER p2_fail_duplicate_tier_trg
        BEFORE INSERT ON billing_price_tiers
        FOR EACH ROW EXECUTE FUNCTION p2_fail_duplicate_tier();
      `,
      cleanup: `
        DROP TRIGGER IF EXISTS p2_fail_duplicate_tier_trg ON billing_price_tiers;
        DROP FUNCTION IF EXISTS p2_fail_duplicate_tier();
      `,
      message: 'p2 injected duplicate tier failure',
    },
    {
      name: 'duplication audit',
      setup: `
        CREATE OR REPLACE FUNCTION p2_fail_duplicate_audit()
        RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.action = 'PRICE_VERSION_DUPLICATED_FROM' THEN
            RAISE EXCEPTION 'p2 injected duplicate audit failure';
          END IF;
          RETURN NEW;
        END;
        $$;
        CREATE TRIGGER p2_fail_duplicate_audit_trg
        BEFORE INSERT ON billing_audit_logs
        FOR EACH ROW EXECUTE FUNCTION p2_fail_duplicate_audit();
      `,
      cleanup: `
        DROP TRIGGER IF EXISTS p2_fail_duplicate_audit_trg ON billing_audit_logs;
        DROP FUNCTION IF EXISTS p2_fail_duplicate_audit();
      `,
      message: 'p2 injected duplicate audit failure',
    },
  ])('rolls back atomic duplicate on $name failure', async ({ setup, cleanup, message }) => {
    const { book } = await seedBook(prisma, 'P2_DUP_ROLLBACK');
    const source = await seedDraft(prisma, book.id);
    await service.publishVersion(source.id, 'actor');
    const beforeVersions = await prisma.billingPriceVersion.count({
      where: { priceBookId: book.id },
    });
    const beforeTiers = await prisma.billingPriceTier.count({
      where: { priceVersion: { priceBookId: book.id } },
    });
    await executePg(setup);
    try {
      await expect(service.duplicatePublishedAsDraft(source.id, 'actor')).rejects.toThrow(message);
      expect(await prisma.billingPriceVersion.count({ where: { priceBookId: book.id } })).toBe(
        beforeVersions,
      );
      expect(
        await prisma.billingPriceTier.count({
          where: { priceVersion: { priceBookId: book.id } },
        }),
      ).toBe(beforeTiers);
    } finally {
      await executePg(cleanup);
    }
  });

  it('uses explicit request, then stored draft date, then publication instant precedence', async () => {
    const { book } = await seedBook(prisma, 'P2_DATE');
    const explicitDraft = await seedDraft(prisma, book.id, 1);
    const explicit = new Date(Date.now() - 10_000);
    const first = await service.publishVersion(explicitDraft.id, 'actor', explicit);
    expect(first.effectiveFrom!.toISOString()).toBe(explicit.toISOString());

    const storedDate = new Date(Date.now() + 86_400_000);
    const storedDraft = await service.createDraftVersion(book.id, {
      versionLabel: 'stored',
    });
    await service.saveDraftVersion(storedDraft.id, {
      lockVersion: 0,
      versionLabel: 'stored',
      effectiveFrom: storedDate,
      tierMode: BillingTierMode.VOLUME,
      tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 800 }],
    });
    const scheduled = await service.publishVersion(storedDraft.id, 'actor');
    expect(scheduled.effectiveFrom!.toISOString()).toBe(storedDate.toISOString());
  });

  it('rejects a second future publication and preserves unlimited drafts', async () => {
    const { book } = await seedBook(prisma, 'P2_SINGLE_FUTURE');
    const current = await seedDraft(prisma, book.id, 1);
    await service.publishVersion(current.id, 'actor', new Date(Date.now() - 20_000));
    const futureOne = await seedDraft(prisma, book.id, 2);
    const boundary = new Date(Date.now() + 3_600_000);
    await service.publishVersion(futureOne.id, 'actor', boundary);
    const futureTwo = await seedDraft(prisma, book.id, 3);
    const extraDraft = await service.createDraftVersion(book.id, { versionLabel: 'unlimited' });
    expect(extraDraft.status).toBe('DRAFT');
    const error = await service
      .publishVersion(futureTwo.id, 'actor', new Date(Date.now() + 7_200_000))
      .catch((caught) => caught);
    expect(errorCode(error)).toBe('FUTURE_PRICE_VERSION_ALREADY_EXISTS');
  });

  it('publishes an immediate [now,F) successor while preserving a scheduled successor at F', async () => {
    const { book } = await seedBook(prisma, 'P2_BRIDGE');
    const current = await seedDraft(prisma, book.id, 1);
    await service.publishVersion(current.id, 'actor', new Date(Date.now() - 60_000));
    const scheduledDraft = await seedDraft(prisma, book.id, 2);
    const futureBoundary = new Date(Date.now() + 3_600_000);
    await service.publishVersion(scheduledDraft.id, 'actor', futureBoundary);
    const immediateDraft = await seedDraft(prisma, book.id, 3);
    const immediate = await service.publishVersion(immediateDraft.id, 'actor');
    const scheduled = await prisma.billingPriceVersion.findUniqueOrThrow({
      where: { id: scheduledDraft.id },
    });
    expect(immediate.effectiveTo!.toISOString()).toBe(futureBoundary.toISOString());
    expect(scheduled.effectiveFrom?.toISOString()).toBe(futureBoundary.toISOString());
    expect(scheduled.status).toBe(BillingPriceVersionStatus.ACTIVE);
  });

  it('rejects equal-boundary, backdated and expired-window publication anomalies', async () => {
    const equalCase = await seedBook(prisma, 'P2_EQUAL_BOUNDARY');
    const equalCurrent = await seedDraft(prisma, equalCase.book.id, 1);
    const boundary = new Date(Date.now() - 60_000);
    await service.publishVersion(equalCurrent.id, 'actor', boundary);
    const equalDraft = await seedDraft(prisma, equalCase.book.id, 2);
    expect(
      errorCode(
        await service.publishVersion(equalDraft.id, 'actor', boundary).catch((caught) => caught),
      ),
    ).toBe('CONCURRENT_PUBLISH');

    const backdatedDraft = await seedDraft(prisma, equalCase.book.id, 3);
    expect(
      errorCode(
        await service
          .publishVersion(backdatedDraft.id, 'actor', new Date(boundary.getTime() - 1))
          .catch((caught) => caught),
      ),
    ).toBe('CONCURRENT_PUBLISH');

    const expiredCase = await seedBook(prisma, 'P2_EXPIRED_WINDOW');
    const expiredPublished = await prisma.billingPriceVersion.create({
      data: {
        priceBookId: expiredCase.book.id,
        versionNumber: 1,
        versionLabel: 'expired',
        effectiveFrom: new Date(Date.now() - 120_000),
        effectiveTo: new Date(Date.now() - 60_000),
        tiers: {
          create: {
            minVehicles: 1,
            maxVehicles: null,
            unitPriceCents: 1000,
            sortOrder: 0,
          },
        },
      },
    });
    await prisma.billingPriceVersion.update({
      where: { id: expiredPublished.id },
      data: {
        status: BillingPriceVersionStatus.ACTIVE,
        publishedAt: new Date(Date.now() - 180_000),
      },
    });
    const expiredDraft = await seedDraft(prisma, expiredCase.book.id, 2);
    expect(
      errorCode(await service.publishVersion(expiredDraft.id, 'actor').catch((caught) => caught)),
    ).toBe('CONCURRENT_PUBLISH');
  });

  it('rejects direct SQL creation of overlapping authoritative windows', async () => {
    const { book } = await seedBook(prisma, 'P2_OVERLAP_WINDOW');
    const starts = new Date(Date.now() - 120_000);
    const ends = new Date(Date.now() + 120_000);
    let overlappingCandidateId = '';
    for (const versionNumber of [1, 2]) {
      const overlapping = await prisma.billingPriceVersion.create({
        data: {
          priceBookId: book.id,
          versionNumber,
          versionLabel: `overlap-${versionNumber}`,
          effectiveFrom: new Date(starts.getTime() + versionNumber),
          effectiveTo: ends,
          tiers: {
            create: {
              minVehicles: 1,
              maxVehicles: null,
              unitPriceCents: 1000,
              sortOrder: 0,
            },
          },
        },
      });
      if (versionNumber === 1) {
        await prisma.billingPriceVersion.update({
          where: { id: overlapping.id },
          data: {
            status: BillingPriceVersionStatus.ACTIVE,
            publishedAt: starts,
          },
        });
      } else {
        overlappingCandidateId = overlapping.id;
      }
    }
    await expect(
      prisma.billingPriceVersion.update({
        where: { id: overlappingCandidateId },
        data: {
          status: BillingPriceVersionStatus.ACTIVE,
          publishedAt: starts,
        },
      }),
    ).rejects.toThrow();
    const candidate = await prisma.billingPriceVersion.findUniqueOrThrow({
      where: { id: overlappingCandidateId },
    });
    expect(candidate).toMatchObject({
      status: BillingPriceVersionStatus.DRAFT,
      publishedAt: null,
    });
  });

  it('writes audit and payload-v2 outbox atomically with no v1 consumer delivery', async () => {
    const { book } = await seedBook(prisma, 'P2_OUTBOX');
    const draft = await seedDraft(prisma, book.id);
    await service.publishVersion(draft.id, 'actor');
    const event = await prisma.billingDomainEventOutbox.findFirstOrThrow({
      where: {
        aggregateId: draft.id,
        eventType: 'billing.price_version.published',
      },
      include: { deliveries: true },
    });
    const payload = event.payload as Record<string, unknown>;
    expect(event.payloadVersion).toBe(2);
    expect(payload.payloadVersion).toBe(2);
    expect(payload.externalTarget).toEqual(expect.objectContaining({ kind: 'NONE' }));
    expect(event.deliveries).toHaveLength(0);
    expect(
      await prisma.billingAuditLog.count({
        where: { entityId: draft.id, action: 'PRICE_VERSION_PUBLISHED' },
      }),
    ).toBe(1);
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO billing_domain_event_outbox (
           id, event_type, aggregate_type, aggregate_id, payload_version, payload,
           occurred_at, status, retry_count, idempotency_key, created_at
         ) VALUES (
           $1, 'billing.price_version.published', 'BillingPriceVersion', $2, 1,
           '{"payloadVersion":1}'::jsonb, now(), 'PENDING', 0, $3, now()
         )`,
        `invalid-${Date.now()}`,
        draft.id,
        `invalid-price-publish-${Date.now()}`,
      ),
    ).rejects.toThrow();
  });

  it('refuses an env-only Stripe target without authenticated account verification', async () => {
    const keys = [
      'STRIPE_SECRET_KEY',
      'STRIPE_ENVIRONMENT',
      'STRIPE_ACCOUNT_ID',
      'STRIPE_ACCOUNT_ID_VERIFIED',
      'BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED',
    ] as const;
    const before = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
    try {
      process.env.STRIPE_SECRET_KEY = 'sk_test_not_a_real_secret';
      process.env.STRIPE_ENVIRONMENT = 'TEST';
      process.env.STRIPE_ACCOUNT_ID = 'acct_unverified_fixture';
      process.env.STRIPE_ACCOUNT_ID_VERIFIED = 'true';
      process.env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED = 'true';

      const { book } = await seedBook(prisma, 'P2_TARGET_FAIL_CLOSED');
      const draft = await seedDraft(prisma, book.id);
      await service.publishVersion(draft.id, 'actor');
      const event = await prisma.billingDomainEventOutbox.findFirstOrThrow({
        where: {
          aggregateId: draft.id,
          eventType: 'billing.price_version.published',
        },
      });
      expect((event.payload as Record<string, unknown>).externalTarget).toEqual({
        kind: 'NONE',
        reason: 'STRIPE_TARGET_UNVERIFIED',
      });
    } finally {
      for (const key of keys) {
        const value = before[key];
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it('rolls back publication, audit and outbox together when outbox insert fails', async () => {
    const { book } = await seedBook(prisma, 'P2_PUBLISH_ROLLBACK');
    const draft = await seedDraft(prisma, book.id);
    await executePg(`
      CREATE OR REPLACE FUNCTION p2_fail_publish_outbox()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.event_type = 'billing.price_version.published' THEN
          RAISE EXCEPTION 'p2 injected outbox failure';
        END IF;
        RETURN NEW;
      END;
      $$;
      CREATE TRIGGER p2_fail_publish_outbox_trg
      BEFORE INSERT ON billing_domain_event_outbox
      FOR EACH ROW EXECUTE FUNCTION p2_fail_publish_outbox();
    `);
    try {
      await expect(service.publishVersion(draft.id, 'actor')).rejects.toThrow(
        'p2 injected outbox failure',
      );
      const persisted = await prisma.billingPriceVersion.findUniqueOrThrow({
        where: { id: draft.id },
      });
      expect(persisted.status).toBe(BillingPriceVersionStatus.DRAFT);
      expect(persisted.publishedAt).toBeNull();
      expect(
        await prisma.billingAuditLog.count({
          where: { entityId: draft.id, action: 'PRICE_VERSION_PUBLISHED' },
        }),
      ).toBe(0);
      expect(
        await prisma.billingDomainEventOutbox.count({
          where: { aggregateId: draft.id },
        }),
      ).toBe(0);
    } finally {
      await executePg(`
        DROP TRIGGER IF EXISTS p2_fail_publish_outbox_trg ON billing_domain_event_outbox;
        DROP FUNCTION IF EXISTS p2_fail_publish_outbox();
      `);
    }
  });

  it('does not implicitly change existing subscription price assignments on publish', async () => {
    const { book } = await seedBook(prisma, 'P2_SUB_ASSIGN');
    const existing = await seedDraft(prisma, book.id, 1);
    await service.publishVersion(existing.id, 'actor', new Date(Date.now() - 60_000));
    const org = await prisma.organization.create({
      data: {
        companyName: `P2 Org ${Date.now()}`,
        businessType: BusinessType.RENTAL,
      },
    });
    const subscription = await prisma.billingSubscription.create({
      data: {
        organizationId: org.id,
        priceBookId: book.id,
        priceVersionId: existing.id,
      },
    });
    const next = await seedDraft(prisma, book.id, 2);
    await service.publishVersion(next.id, 'actor');
    const persisted = await prisma.billingSubscription.findUniqueOrThrow({
      where: { id: subscription.id },
    });
    expect(persisted.priceVersionId).toBe(existing.id);
  });

  it('rejects direct SQL commercial mutation for ACTIVE and ARCHIVED published history', async () => {
    const { book } = await seedBook(prisma, 'P2_HISTORY');
    const first = await seedDraft(prisma, book.id, 1);
    const firstPublished = await service.publishVersion(
      first.id,
      'actor',
      new Date(Date.now() - 60_000),
    );
    const second = await seedDraft(prisma, book.id, 2);
    await service.publishVersion(second.id, 'actor');
    const archived = await prisma.billingPriceVersion.findUniqueOrThrow({
      where: { id: first.id },
    });
    expect(archived.status).toBe(BillingPriceVersionStatus.ARCHIVED);

    for (const publishedId of [archived.id, second.id]) {
      for (const [assignment, value] of [
        ['version_label = $1', 'illegal'],
        ['effective_from = $1::timestamp', new Date('2030-01-01T00:00:00.000Z')],
        ['published_at = $1::timestamp', null],
        ['status = $1::"BillingPriceVersionStatus"', 'DRAFT'],
        ['version_number = $1', 999],
        ['tier_mode = $1::"BillingTierMode"', 'GRADUATED'],
        ['created_by_user_id = $1', '00000000-0000-0000-0000-000000000001'],
        ['published_by_user_id = $1', '00000000-0000-0000-0000-000000000001'],
      ] as const) {
        await expect(
          prisma.$executeRawUnsafe(
            `UPDATE billing_price_versions SET ${assignment} WHERE id = $2`,
            value,
            publishedId,
          ),
        ).rejects.toThrow();
      }
      await expect(
        prisma.$executeRawUnsafe('DELETE FROM billing_price_versions WHERE id = $1', publishedId),
      ).rejects.toThrow();
    }
    await expect(
      prisma.$executeRawUnsafe(
        'UPDATE billing_price_versions SET effective_to = $1 WHERE id = $2',
        new Date('2031-01-01T00:00:00.000Z'),
        second.id,
      ),
    ).rejects.toThrow();

    await expect(
      prisma.$executeRawUnsafe(
        'UPDATE billing_price_tiers SET unit_price_cents = 1 WHERE id = $1',
        firstPublished.tiers[0].id,
      ),
    ).rejects.toThrow();
    await expect(
      prisma.$executeRawUnsafe(
        'DELETE FROM billing_price_tiers WHERE id = $1',
        firstPublished.tiers[0].id,
      ),
    ).rejects.toThrow();
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO billing_price_tiers
           (id, price_version_id, min_vehicles, max_vehicles, unit_price_cents, sort_order, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, 2, NULL, 1, 1, now(), now())`,
        archived.id,
      ),
    ).rejects.toThrow();

    const other = await seedBook(prisma, 'P2_HISTORY_REPARENT');
    const otherDraft = await seedDraft(prisma, other.book.id);
    await expect(
      prisma.$executeRawUnsafe(
        'UPDATE billing_price_tiers SET price_version_id = $1 WHERE id = $2',
        otherDraft.id,
        firstPublished.tiers[0].id,
      ),
    ).rejects.toThrow();
    await expect(
      prisma.$executeRawUnsafe(
        'UPDATE billing_price_tiers SET price_version_id = $1 WHERE id = $2',
        archived.id,
        otherDraft.tiers[0].id,
      ),
    ).rejects.toThrow();

    for (const [assignment, value] of [
      ['currency = $1', 'USD'],
      ['interval = $1::"BillingInterval"', 'YEARLY'],
      ['product_key = $1', other.catalog.key],
      ['billing_product_id = $1', other.catalog.id],
    ] as const) {
      await expect(
        prisma.$executeRawUnsafe(
          `UPDATE billing_price_books SET ${assignment} WHERE id = $2`,
          value,
          book.id,
        ),
      ).rejects.toThrow();
    }
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM billing_price_books WHERE id = $1', book.id),
    ).rejects.toThrow();
    const guardDefinition = await prisma.$queryRawUnsafe<Array<{ definition: string }>>(
      `SELECT pg_get_functiondef('billing_guard_published_price_book_v3()'::regprocedure)
         AS definition`,
    );
    expect(guardDefinition[0].definition).toContain(
      'NEW.billing_model IS DISTINCT FROM OLD.billing_model',
    );
  });
});
