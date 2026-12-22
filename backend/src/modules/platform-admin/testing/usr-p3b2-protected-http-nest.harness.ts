import { randomUUID } from 'node:crypto';
import { NotFoundException, type INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { PrismaClient } from '@prisma/client';
import { StationsController } from '@modules/stations/stations.controller';
import { StationsService } from '@modules/stations/stations.service';
import { StationMapboxService } from '@modules/stations/station-mapbox.service';
import { StationsV2ConfigService } from '@modules/stations/stations-v2-config.service';
import { StationsV2FeatureGuard } from '@modules/stations/guards/stations-v2-feature.guard';
import { StationTransferService } from '@modules/stations/transfers/station-transfer.service';
import { BookingsController } from '@modules/bookings/bookings.controller';
import { BookingsService } from '@modules/bookings/bookings.service';
import { BookingsHandoverService } from '@modules/bookings/bookings-handover.service';
import { BookingPickupGateAuditService } from '@modules/bookings/booking-pickup-gate/booking-pickup-gate-audit.service';
import { BookingPickupGateService } from '@modules/bookings/booking-pickup-gate/booking-pickup-gate.service';
import { BookingHandoverDraftService } from '@modules/bookings/booking-handover-draft.service';
import { BookingRentalEligibilityService } from '@modules/bookings/booking-rental-eligibility.service';
import { BookingEligibilityGatekeeperService } from '@modules/bookings/booking-eligibility-gatekeeper/booking-eligibility-gatekeeper.service';
import { BookingWizardDraftService } from '@modules/bookings/booking-wizard-draft.service';
import { BookingAllowedDriversService } from '@modules/bookings/booking-allowed-drivers/booking-allowed-drivers.service';
import { BookingEligibilityApprovalService } from '@modules/bookings/booking-eligibility-approval/booking-eligibility-approval.service';
import { BookingEligibilityDecisionService } from '@modules/bookings/booking-eligibility-decision/booking-eligibility-decision.service';
import { BookingDocumentCompletenessService } from '@modules/documents/booking-document-completeness.service';
import { LegalDocumentResolverService } from '@modules/documents/legal-document-resolver.service';
import { LegalDocumentsService } from '@modules/documents/legal-documents.service';
import { LEGAL_STATUS } from '@modules/documents/documents.constants';
import { legalDocumentLookupKeys } from '@modules/documents/legal-document-type.compat';
import { AuthGuard } from '@shared/auth/auth.guard';
import { OrgScopingGuard } from '@shared/auth/org-scoping.guard';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { RolesGuard } from '@shared/auth/roles.guard';
import { UserAccessAuthorityService } from '@shared/auth/user-access-authority.service';
import { PrismaService } from '@shared/database/prisma.service';
import { ProductLicenseGuard } from '@shared/guards/product-license.guard';
import { billingEntitlementResolverProductLicenseGuardStubProvider } from '@modules/products/testing/product-license-guard-nest.providers';
import { StationScopeGuard } from '@shared/guards/station-scope.guard';
import { StationAccessService } from '@shared/stations/station-access.service';

function minimalLegalDocumentsService(prisma: PrismaClient): Pick<LegalDocumentsService, 'getActiveByType'> {
  return {
    async getActiveByType(orgId: string, language = 'de') {
      const now = new Date();
      const active = await prisma.organizationLegalDocument.findMany({
        where: {
          organizationId: orgId,
          language,
          status: LEGAL_STATUS.ACTIVE,
          AND: [
            { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
            { OR: [{ validUntil: null }, { validUntil: { gt: now } }] },
          ],
        },
        orderBy: { activatedAt: 'desc' },
      });
      const map: Record<string, (typeof active)[number] | undefined> = {};
      for (const doc of active) {
        for (const key of legalDocumentLookupKeys(doc.documentType, doc.legalVariant)) {
          if (!map[key]) map[key] = doc;
        }
      }
      return map;
    },
  };
}

export async function createUsrP3b2ProtectedBookingsHttpApp(
  prisma: PrismaClient,
  accessAuthority: UserAccessAuthorityService,
  rdaEnqueue: jest.Mock = jest.fn(),
): Promise<INestApplication> {
  const noopAsync = async () => undefined;
  const bookingsService = {
    findAll: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    findById: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({ id: randomUUID(), status: 'DRAFT' }),
  } satisfies Pick<BookingsService, 'findAll' | 'findById' | 'create'>;

  const moduleRef = await Test.createTestingModule({
    imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true })],
    controllers: [BookingsController],
    providers: [
      Reflector,
      RolesGuard,
      OrgScopingGuard,
      ProductLicenseGuard,
      billingEntitlementResolverProductLicenseGuardStubProvider(),
      PermissionsGuard,
      StationAccessService,
      BookingPickupGateAuditService,
      BookingPickupGateService,
      BookingDocumentCompletenessService,
      LegalDocumentResolverService,
      {
        provide: LegalDocumentsService,
        useValue: minimalLegalDocumentsService(prisma),
      },
      { provide: PrismaService, useValue: prisma },
      { provide: UserAccessAuthorityService, useValue: accessAuthority },
      { provide: APP_GUARD, useClass: AuthGuard },
      { provide: BookingsService, useValue: bookingsService },
      {
        provide: BookingHandoverDraftService,
        useValue: {
          getDraft: noopAsync,
          upsertDraft: noopAsync,
          deleteDraft: noopAsync,
          deleteDraftsForBooking: noopAsync,
        },
      },
      { provide: BookingRentalEligibilityService, useValue: {} },
      { provide: BookingEligibilityGatekeeperService, useValue: {} },
      { provide: BookingWizardDraftService, useValue: {} },
      { provide: BookingAllowedDriversService, useValue: {} },
      { provide: BookingEligibilityApprovalService, useValue: {} },
      { provide: BookingEligibilityDecisionService, useValue: {} },
      {
        provide: BookingsHandoverService,
        useFactory: (
          prismaService: PrismaService,
          pickupGate: BookingPickupGateService,
          pickupGateAudit: BookingPickupGateAuditService,
          stationAccess: StationAccessService,
        ) =>
          new BookingsHandoverService(
            prismaService,
            { enqueuePickupProtocol: noopAsync, enqueueReturnDocuments: noopAsync } as never,
            { scheduleEmit: () => undefined } as never,
            {
              onPickupHandoverCompleted: noopAsync,
              onReturnHandoverCompleted: noopAsync,
            } as never,
            { invalidate: noopAsync } as never,
            { invalidate: noopAsync } as never,
            pickupGate,
            pickupGateAudit,
            { assertAllowedForPickup: noopAsync } as never,
            { processPickupPrecheck: noopAsync } as never,
            stationAccess,
            {
              getDraft: noopAsync,
              upsertDraft: noopAsync,
              deleteDraft: noopAsync,
              deleteDraftsForBooking: noopAsync,
            } as never,
            { enqueueForBooking: rdaEnqueue } as never,
          ),
        inject: [PrismaService, BookingPickupGateService, BookingPickupGateAuditService, StationAccessService],
      },
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

export async function createUsrP3b2ProtectedStationsHttpApp(
  prisma: PrismaClient,
  accessAuthority: UserAccessAuthorityService,
): Promise<INestApplication> {
  const stationsService: Pick<StationsService, 'findOne'> = {
    findOne: async (orgId: string, id: string) => {
      const row = await prisma.station.findFirst({ where: { id, organizationId: orgId } });
      if (!row) throw new NotFoundException('Station not found');
      return { id: row.id, name: row.name } as never;
    },
  };

  const moduleRef = await Test.createTestingModule({
    imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true })],
    controllers: [StationsController],
    providers: [
      Reflector,
      RolesGuard,
      OrgScopingGuard,
      ProductLicenseGuard,
      billingEntitlementResolverProductLicenseGuardStubProvider(),
      PermissionsGuard,
      StationScopeGuard,
      StationsV2FeatureGuard,
      StationsV2ConfigService,
      StationAccessService,
      { provide: PrismaService, useValue: prisma },
      { provide: UserAccessAuthorityService, useValue: accessAuthority },
      { provide: APP_GUARD, useClass: AuthGuard },
      { provide: StationsService, useValue: stationsService },
      { provide: StationMapboxService, useValue: {} },
      { provide: StationTransferService, useValue: {} },
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}