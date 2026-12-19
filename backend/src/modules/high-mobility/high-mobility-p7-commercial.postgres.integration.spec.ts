/**
 * HM-P7 — HM commercial lifecycle matrix (PostgreSQL, fixture-class billing).
 * Gate: `HM_P7_COMMERCIAL_PG=1` (disposable CI DB only).
 */
import {
  BillingQuantityEventType,
  PrismaClient,
  VehicleRegistryLifecycleOutboxStatus,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { RegisterHmOnlyVehicleDto } from './dto/high-mobility.dto';
import { HighMobilityVehicleLinkService } from './high-mobility-vehicle-link.service';
import { createVehicleOffboardingServiceForTests } from '@modules/vehicle-onboarding/testing/vehicle-offboarding-test.harness';
import { activationOutboxIdempotencyKey } from '@modules/vehicle-onboarding/services/vehicle-onboarding-activation.service';
import { createHmOnlyCanonicalPgHarness } from '@modules/vehicle-onboarding/testing/v2b-hm-only-canonical-pg.harness';
import {
  createRentalOrg,
  ensureBasePlan,
  registryBillingProcessor,
} from '@modules/vehicle-onboarding/testing/v2b-registry-billing-pg.helpers';
import { buildRegistryActivateBillingIdempotencyKey } from '@modules/billing/registry-lifecycle/validate-vehicle-activated-registry-event';
import { buildRegistryOffboardBillingIdempotencyKey } from '@modules/billing/registry-lifecycle/validate-vehicle-offboarded-registry-event';

const run = process.env.HM_P7_COMMERCIAL_PG === '1';

async function createApprovedHmMirror(prisma: PrismaClient, orgId: string) {
  const hmId = randomUUID();
  const vin = `WBA${randomUUID().replace(/-/g, '').slice(0, 14)}`;
  await prisma.highMobilityVehicle.create({
    data: {
      id: hmId,
      organizationId: orgId,
      vin,
      brand: 'BMW',
      packageType: 'HEALTH',
      sourceMode: 'HM_ONLY',
      clearanceStatus: 'APPROVED',
      hmVehicleReference: `hm-ref-${hmId.slice(0, 8)}`,
      registrationState: 'NOT_REGISTERED',
      synqdriveVehicleId: null,
      isActive: true,
    },
  });
  return { hmId, vin };
}

function hmDto(hmId: string, orgId: string): RegisterHmOnlyVehicleDto {
  return {
    hmVehicleId: hmId,
    organizationId: orgId,
    model: 'X5',
    year: 2022,
    fuelType: 'GASOLINE',
    vehicleType: 'SEDAN',
  };
}

function buildLinkService(prisma: PrismaClient) {
  const signalUsage = {
    isHmHealthActive: async () => false,
    refreshAllSignalGroupsInitial: async () => undefined,
  } as never;
  return new HighMobilityVehicleLinkService(prisma as never, signalUsage);
}

(run ? describe : describe.skip)('HM-P7 commercial lifecycle matrix (PostgreSQL)', () => {
  jest.setTimeout(180_000);
  const prisma = new PrismaClient();
  const hmHarness = createHmOnlyCanonicalPgHarness(prisma);
  const offboarding = () => createVehicleOffboardingServiceForTests(prisma);
  const processor = () => registryBillingProcessor(prisma);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function registerHmBillable(orgId: string) {
    await ensureBasePlan(prisma, orgId, 0);
    const { hmId } = await createApprovedHmMirror(prisma, orgId);
    const access = { tenantOrganizationId: orgId, isMasterAdmin: false, actorUserId: null };
    const result = await hmHarness.hmOnlyCanonical.register({ dto: hmDto(hmId, orgId), access });
    const caseRow = await prisma.vehicleOnboardingCase.findFirstOrThrow({
      where: { vehicleId: result.synqdriveVehicleId, status: 'COMPLETED' },
    });
    const outbox = await prisma.vehicleRegistryLifecycleOutbox.findFirstOrThrow({
      where: { idempotencyKey: activationOutboxIdempotencyKey(caseRow.id), vehicleId: result.synqdriveVehicleId },
    });
    return { orgId, hmId, vehicleId: result.synqdriveVehicleId, outbox, caseRow };
  }

  it('P7-COM-PG-01 HM canonical activation → single quantity event; duplicate processor idempotent', async () => {
    const orgId = await createRentalOrg(prisma);
    const { vehicleId, outbox } = await registerHmBillable(orgId);
    const proc = processor();
    expect(await proc.processRow(outbox.id)).toBe('published');
    expect(await proc.processRow(outbox.id)).toBe('skipped');
    const billingKey = buildRegistryActivateBillingIdempotencyKey(outbox.eventId);
    const events = await prisma.billingQuantityEvent.findMany({
      where: { organizationId: orgId, vehicleId, eventType: BillingQuantityEventType.VEHICLE_CONNECTED },
    });
    expect(events).toHaveLength(1);
    expect(events[0]!.idempotencyKey).toBe(billingKey);
    expect(events[0]!.effectiveAt.toISOString()).toBe(outbox.occurredAt.toISOString());
    const published = await prisma.vehicleRegistryLifecycleOutbox.findUniqueOrThrow({ where: { id: outbox.id } });
    expect(published.status).toBe(VehicleRegistryLifecycleOutboxStatus.PUBLISHED);
  });

  it('P7-COM-PG-02 HM offboard after billed activation → single disconnect quantity event', async () => {
    const orgId = await createRentalOrg(prisma);
    const { vehicleId, outbox } = await registerHmBillable(orgId);
    const proc = processor();
    await proc.processRow(outbox.id);
    await offboarding().offboardVehicle({
      organizationId: orgId,
      vehicleId,
      reason: 'OFFBOARD_SOLD',
      actorUserId: null,
      idempotencyKey: randomUUID(),
    });
    const offboardOutbox = await prisma.vehicleRegistryLifecycleOutbox.findFirstOrThrow({
      where: { vehicleId, eventType: 'VEHICLE_OFFBOARDED' },
    });
    await proc.processRow(offboardOutbox.id);
    await proc.processRow(offboardOutbox.id);
    const billingKey = buildRegistryOffboardBillingIdempotencyKey(offboardOutbox.eventId);
    expect(
      await prisma.billingQuantityEvent.count({
        where: { organizationId: orgId, idempotencyKey: billingKey },
      }),
    ).toBe(1);
    const disconnect = await prisma.billingQuantityEvent.findFirstOrThrow({
      where: { idempotencyKey: billingKey },
    });
    expect(disconnect.eventType).toBe(BillingQuantityEventType.VEHICLE_DISCONNECTED);
    expect(disconnect.delta).toBe(-1);
  });

  it('P7-COM-PG-03 HM health disconnect after billing does not add lifecycle outbox or quantity', async () => {
    const orgId = await createRentalOrg(prisma);
    const { hmId, vehicleId, outbox } = await registerHmBillable(orgId);
    const proc = processor();
    await proc.processRow(outbox.id);
    const qtyBefore = await prisma.billingQuantityEvent.count({ where: { organizationId: orgId, vehicleId } });
    const links = buildLinkService(prisma);
    const access = { tenantOrganizationId: orgId, isMasterAdmin: false };
    await links.activateHealthLink(hmId, vehicleId, access);
    const outboxBefore = await prisma.vehicleRegistryLifecycleOutbox.count({ where: { vehicleId } });
    await links.deactivateHealthLink(vehicleId);
    expect(await prisma.vehicleRegistryLifecycleOutbox.count({ where: { vehicleId } })).toBe(outboxBefore);
    expect(await prisma.billingQuantityEvent.count({ where: { organizationId: orgId, vehicleId } })).toBe(
      qtyBefore,
    );
  });
});