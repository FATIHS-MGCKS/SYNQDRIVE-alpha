import { randomUUID } from 'node:crypto';
import { CBE_DISCOUNT_PROJECTION_V1 } from '../contracts/cbe';
import {
  BILLING_OUTBOX_STI_DISCOUNT_PROJECTION_CONSUMER_ID,
  buildDiscountProjectionCommand,
  DiscountProjectionCommandPublisher,
  DiscountProjectionCommandRejectCode,
  isStaleDiscountProjectionRevision,
  nextDiscountProjectionRevision,
  parseDiscountProjectionCommand,
} from './discount-projection-command';

const ORG_ID = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
const SUB_ID = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
const DISCOUNT_ID = 'c3d4e5f6-a7b8-4901-c234-567890abcdef';

function baseCommand(revision = 1) {
  return buildDiscountProjectionCommand({
    operation: 'ATTACH',
    idempotencyKey: `idem-discount-attach-rev-${revision}`,
    revision,
    billingDiscountId: DISCOUNT_ID,
    billingSubscriptionId: SUB_ID,
    organizationId: ORG_ID,
    percentOff: 10,
    currency: 'EUR',
    failSafeBlockCharges: true,
  });
}

describe('discount-projection-command (SUB-P2-PR-029)', () => {
  const publisher = new DiscountProjectionCommandPublisher();

  afterEach(() => {
    delete process.env.DISCOUNT_PROJECTION_COMMAND_EMIT;
    delete process.env.BILLING_COMMERCIAL_BLOCK;
  });

  it('validates command payloads against cbe.discount-projection.v1', () => {
    const parsed = parseDiscountProjectionCommand(baseCommand(1));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      throw new Error('expected valid command');
    }
    expect(parsed.command.schemaVersion).toBe(CBE_DISCOUNT_PROJECTION_V1);
    expect(parsed.command.revision).toBe(1);
  });

  it('rejects schema-invalid commands', () => {
    const parsed = parseDiscountProjectionCommand({ operation: 'ATTACH' });
    expect(parsed).toEqual({
      ok: false,
      rejectCode: DiscountProjectionCommandRejectCode.SCHEMA_VALIDATION_FAILED,
    });
  });

  it('tracks monotonic revisions per discount aggregate', () => {
    expect(isStaleDiscountProjectionRevision({ commandRevision: 1, lastAcceptedRevision: 2 })).toBe(
      true,
    );
    expect(nextDiscountProjectionRevision(2)).toBe(3);
    expect(nextDiscountProjectionRevision(0)).toBe(1);
  });

  it('is a no-op when DISCOUNT_PROJECTION_COMMAND_EMIT is off', async () => {
    const tx = { billingDomainEventOutbox: { findUnique: jest.fn(), create: jest.fn() } };
    const result = await publisher.emitInTransaction(tx as never, {
      command: baseCommand(1),
      lastAcceptedRevision: 0,
      subscriptionOrganizationId: ORG_ID,
    });
    expect(result).toEqual({ emitted: false, reason: 'feature_disabled' });
    expect(tx.billingDomainEventOutbox.findUnique).not.toHaveBeenCalled();
  });

  it('blocks emit when BILLING_COMMERCIAL_BLOCK is armed', async () => {
    process.env.DISCOUNT_PROJECTION_COMMAND_EMIT = 'true';
    process.env.BILLING_COMMERCIAL_BLOCK = 'true';

    const tx = { billingDomainEventOutbox: { findUnique: jest.fn(), create: jest.fn() } };
    const result = await publisher.emitInTransaction(tx as never, {
      command: baseCommand(1),
      lastAcceptedRevision: 0,
      subscriptionOrganizationId: ORG_ID,
    });
    expect(result).toEqual({ emitted: false, reason: 'commercial_block' });
  });

  describe('with emit flag enabled', () => {
    beforeEach(() => {
      process.env.DISCOUNT_PROJECTION_COMMAND_EMIT = 'true';
    });

    it('rejects stale revision after a newer revision was accepted', async () => {
      const tx = {
        billingDomainEventOutbox: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn(),
        },
        billingDomainEventOutboxDelivery: { create: jest.fn() },
      };

      const result = await publisher.emitInTransaction(tx as never, {
        command: baseCommand(1),
        lastAcceptedRevision: 2,
        subscriptionOrganizationId: ORG_ID,
      });

      expect(result).toEqual({
        emitted: false,
        reason: 'rejected',
        rejectCode: DiscountProjectionCommandRejectCode.STALE_REVISION,
      });
      expect(tx.billingDomainEventOutbox.create).not.toHaveBeenCalled();
    });

    it('writes CBE payload to outbox with STI consumer delivery', async () => {
      const outboxEventId = randomUUID();
      const tx = {
        billingDomainEventOutbox: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({
            id: outboxEventId,
            aggregateId: DISCOUNT_ID,
            idempotencyKey: 'idem-discount-attach-rev-1',
          }),
        },
        billingDomainEventOutboxDelivery: {
          create: jest.fn().mockResolvedValue({ id: randomUUID() }),
        },
      };

      const result = await publisher.emitInTransaction(tx as never, {
        command: baseCommand(1),
        lastAcceptedRevision: 0,
        subscriptionOrganizationId: ORG_ID,
      });

      expect(result.emitted).toBe(true);
      if (!result.emitted) {
        throw new Error('expected emit');
      }
      expect(result.acceptedRevision).toBe(1);
      expect(tx.billingDomainEventOutbox.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            aggregateType: 'BillingDiscount',
            aggregateId: DISCOUNT_ID,
            payload: expect.objectContaining({
              schemaVersion: CBE_DISCOUNT_PROJECTION_V1,
              revision: 1,
              operation: 'ATTACH',
            }),
          }),
        }),
      );
      expect(tx.billingDomainEventOutboxDelivery.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            consumerId: BILLING_OUTBOX_STI_DISCOUNT_PROJECTION_CONSUMER_ID,
          }),
        }),
      );
    });

    it('returns existing outbox row for duplicate idempotencyKey without revision re-check', async () => {
      const existingId = randomUUID();
      const tx = {
        billingDomainEventOutbox: {
          findUnique: jest.fn().mockResolvedValue({
            id: existingId,
            aggregateId: DISCOUNT_ID,
            idempotencyKey: 'idem-discount-attach-rev-1',
          }),
          create: jest.fn(),
        },
        billingDomainEventOutboxDelivery: { create: jest.fn() },
      };

      const result = await publisher.emitInTransaction(tx as never, {
        command: baseCommand(1),
        lastAcceptedRevision: 99,
        subscriptionOrganizationId: ORG_ID,
      });

      expect(result).toEqual({
        emitted: true,
        outboxEventId: existingId,
        aggregateId: DISCOUNT_ID,
        idempotencyKey: 'idem-discount-attach-rev-1',
        acceptedRevision: 1,
      });
      expect(tx.billingDomainEventOutbox.create).not.toHaveBeenCalled();
    });
  });
});