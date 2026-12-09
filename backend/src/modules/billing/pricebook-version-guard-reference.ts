import { randomUUID } from 'crypto';
import type { PoolClient } from 'pg';

/** Inserts an OUTBOX_PARENT normalized RESTRICT guard row for publish facts (P3-PR2). */
export async function insertOutboxParentPriceVersionGuardReference(
  client: PoolClient,
  input: { priceVersionId: string; outboxEventId: string },
): Promise<void> {
  await client.query(
    `INSERT INTO billing_price_version_guard_references (
       id, price_version_id, source_kind, outbox_event_id, created_at
     ) VALUES ($1, $2, 'OUTBOX_PARENT', $3, transaction_timestamp())
     ON CONFLICT (outbox_event_id) DO NOTHING`,
    [randomUUID(), input.priceVersionId, input.outboxEventId],
  );
}

/** Inserts a COMMAND normalized RESTRICT guard row (subscription / assignment writers). */
export async function insertCommandPriceVersionGuardReference(
  client: PoolClient,
  input: { priceVersionId: string; commandId: string },
): Promise<void> {
  await client.query(
    `INSERT INTO billing_price_version_guard_references (
       id, price_version_id, source_kind, command_id, created_at
     ) VALUES ($1, $2, 'COMMAND', $3, transaction_timestamp())
     ON CONFLICT (command_id) DO NOTHING`,
    [randomUUID(), input.priceVersionId, input.commandId],
  );
}

/** Inserts an OUTBOX_DELIVERY normalized RESTRICT guard row. */
export async function insertOutboxDeliveryPriceVersionGuardReference(
  client: PoolClient,
  input: { priceVersionId: string; outboxDeliveryId: string },
): Promise<void> {
  await client.query(
    `INSERT INTO billing_price_version_guard_references (
       id, price_version_id, source_kind, outbox_delivery_id, created_at
     ) VALUES ($1, $2, 'OUTBOX_DELIVERY', $3, transaction_timestamp())
     ON CONFLICT (outbox_delivery_id) DO NOTHING`,
    [randomUUID(), input.priceVersionId, input.outboxDeliveryId],
  );
}