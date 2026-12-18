/**
 * HM-P4-D — retention + tenant-safe delete posture (PostgreSQL).
 * Gate: `HM_P4D_RETENTION_DELETE_PG=1`
 */
import { BusinessType, PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import retentionConfig from '@config/retention.config';
import { PrismaService } from '@shared/database/prisma.service';
import { DataRetentionScheduler } from '../../workers/schedulers/data-retention.scheduler';
import { SchedulerLeaderGuardService } from '@shared/scheduler-leader/scheduler-leader-guard.service';

const run = process.env.HM_P4D_RETENTION_DELETE_PG === '1';

(run ? describe : describe.skip)('HM P4-D retention delete (PostgreSQL)', () => {
  let prisma: PrismaClient;
  let scheduler: DataRetentionScheduler;

  beforeAll(async () => {
    process.env.DATA_RETENTION_ENABLED = 'true';
    process.env.RETENTION_HM_STREAM_SYNC_LOGS_DAYS = '7';
    process.env.RETENTION_HM_STATUS_HISTORY_DAYS = '7';
    prisma = new PrismaClient();
    await prisma.$connect();

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, load: [retentionConfig] })],
      providers: [
        DataRetentionScheduler,
        { provide: PrismaService, useValue: prisma },
        { provide: SchedulerLeaderGuardService, useValue: { shouldRun: () => true } },
        ConfigService,
      ],
    }).compile();
    scheduler = moduleRef.get(DataRetentionScheduler);
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('P4D-PG-01 age retention prunes old HM stream logs without touching recent rows (any org)', async () => {
    const oldMsg = `hm-p4d-old-${randomUUID()}`;
    const newMsg = `hm-p4d-new-${randomUUID()}`;
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);

    await prisma.highMobilityStreamSyncLog.create({
      data: {
        messageId: oldMsg,
        topic: 'test',
        ingestStatus: 'STORED',
        isDuplicate: false,
      },
    });
    await prisma.highMobilityStreamSyncLog.create({
      data: {
        messageId: newMsg,
        topic: 'test',
        ingestStatus: 'STORED',
        isDuplicate: false,
      },
    });
    await prisma.highMobilityStreamSyncLog.update({
      where: { uq_hm_stream_message_id: oldMsg },
      data: { createdAt: tenDaysAgo },
    });

    const results = await scheduler.runOnce('manual');
    const hmResult = results.find(r => r.table === 'high_mobility_stream_sync_logs');
    expect(hmResult?.deleted ?? 0).toBeGreaterThanOrEqual(1);

    const oldRow = await prisma.highMobilityStreamSyncLog.findUnique({
      where: { uq_hm_stream_message_id: oldMsg },
    });
    const newRow = await prisma.highMobilityStreamSyncLog.findUnique({
      where: { uq_hm_stream_message_id: newMsg },
    });
    expect(oldRow).toBeNull();
    expect(newRow).not.toBeNull();
  });

  it('P4D-PG-02 status history retention is scoped by age only (other org vehicles unaffected when recent)', async () => {
    const orgA = randomUUID();
    const orgB = randomUUID();
    await prisma.organization.createMany({
      data: [
        { id: orgA, companyName: 'Org A P4D', businessType: BusinessType.RENTAL },
        { id: orgB, companyName: 'Org B P4D', businessType: BusinessType.RENTAL },
      ],
    });

    const hmA = randomUUID();
    const hmB = randomUUID();
    const vinA = `VIN_A_${randomUUID().replace(/-/g, '').slice(0, 8)}`;
    const vinB = `VIN_B_${randomUUID().replace(/-/g, '').slice(0, 8)}`;
    await prisma.highMobilityVehicle.createMany({
      data: [
        {
          id: hmA,
          organizationId: orgA,
          vin: vinA,
          brand: 'BMW',
          packageType: 'FULL_TELEMETRY',
          clearanceStatus: 'APPROVED',
          hmVehicleReference: `ref-${hmA.slice(0, 8)}`,
          registrationState: 'NOT_REGISTERED',
        },
        {
          id: hmB,
          organizationId: orgB,
          vin: vinB,
          brand: 'BMW',
          packageType: 'FULL_TELEMETRY',
          clearanceStatus: 'APPROVED',
          hmVehicleReference: `ref-${hmB.slice(0, 8)}`,
          registrationState: 'NOT_REGISTERED',
        },
      ],
    });

    const oldHistId = randomUUID();
    const recentHistId = randomUUID();
    await prisma.highMobilityStatusHistory.createMany({
      data: [
        { id: oldHistId, highMobilityVehicleId: hmA, eventType: 'TEST_OLD', newStatus: 'X' },
        { id: recentHistId, highMobilityVehicleId: hmB, eventType: 'TEST_NEW', newStatus: 'Y' },
      ],
    });
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    await prisma.$executeRawUnsafe(
      `UPDATE high_mobility_status_history SET created_at = $1::timestamptz WHERE id = $2::uuid`,
      tenDaysAgo.toISOString(),
      oldHistId,
    );

    await scheduler.runOnce('manual');

    expect(await prisma.highMobilityStatusHistory.findUnique({ where: { id: oldHistId } })).toBeNull();
    expect(await prisma.highMobilityStatusHistory.findUnique({ where: { id: recentHistId } })).not.toBeNull();
  });
});