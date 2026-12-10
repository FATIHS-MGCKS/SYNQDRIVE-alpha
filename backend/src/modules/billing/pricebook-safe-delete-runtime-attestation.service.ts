import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '@shared/database/prisma.service';

const REQUIRED_TRIGGERS = [
  'billing_guard_draft_price_version_delete_v1',
  'billing_release_guard_on_outbox_v1',
  'billing_release_guard_on_delivery_v1',
] as const;

@Injectable()
export class PricebookSafeDeleteRuntimeAttestationService implements OnModuleInit {
  private readonly logger = new Logger(PricebookSafeDeleteRuntimeAttestationService.name);
  private httpDeleteEnabled = false;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    if (process.env.BILLING_PRICEBOOK_SAFE_DELETE_ATTESTATION_SKIP === '1') {
      this.logger.warn(
        'BILLING_PRICEBOOK_SAFE_DELETE_ATTESTATION_SKIP=1 — HTTP DELETE attestation bypassed (tests only)',
      );
      this.httpDeleteEnabled = true;
      return;
    }

    await this.assertDatabaseGuardsPresent();
    this.httpDeleteEnabled = true;
    this.logger.log('Pricebook safe DELETE runtime attestation passed');
  }

  isHttpDeleteEnabled(): boolean {
    return this.httpDeleteEnabled;
  }

  private async assertDatabaseGuardsPresent(): Promise<void> {
    const guardTable = await this.prisma.$queryRaw<{ regclass: string | null }[]>`
      SELECT to_regclass('public.billing_price_version_guard_references')::text AS regclass
    `;
    if (!guardTable[0]?.regclass) {
      throw new Error(
        'Pricebook safe DELETE attestation failed: billing_price_version_guard_references missing',
      );
    }

    for (const triggerName of REQUIRED_TRIGGERS) {
      const rows = await this.prisma.$queryRaw<{ present: boolean }[]>`
        SELECT EXISTS (
          SELECT 1
          FROM pg_trigger t
          JOIN pg_class c ON c.oid = t.tgrelid
          WHERE t.tgname = ${triggerName}
            AND NOT t.tgisinternal
        ) AS present
      `;
      if (!rows[0]?.present) {
        throw new Error(
          `Pricebook safe DELETE attestation failed: trigger ${triggerName} missing`,
        );
      }
    }

    const restrictFk = await this.prisma.$queryRaw<{ present: boolean }[]>`
      SELECT EXISTS (
        SELECT 1
        FROM pg_constraint con
        JOIN pg_class rel ON rel.oid = con.conrelid
        JOIN pg_attribute att ON att.attrelid = con.conrelid AND att.attnum = ANY (con.conkey)
        WHERE rel.relname = 'billing_subscriptions'
          AND att.attname = 'price_version_id'
          AND con.contype = 'f'
          AND con.confdeltype = 'r'
      ) AS present
    `;
    if (!restrictFk[0]?.present) {
      throw new Error(
        'Pricebook safe DELETE attestation failed: billing_subscriptions.price_version_id RESTRICT FK missing',
      );
    }
  }
}