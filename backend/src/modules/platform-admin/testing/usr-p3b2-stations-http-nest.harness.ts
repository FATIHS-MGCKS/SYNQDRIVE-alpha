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
import { OrgScopingGuard } from '@shared/auth/org-scoping.guard';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { RolesGuard } from '@shared/auth/roles.guard';
import { PrismaService } from '@shared/database/prisma.service';
import { ProductLicenseGuard } from '@shared/guards/product-license.guard';
import { billingEntitlementResolverProductLicenseGuardStubProvider } from '@modules/products/testing/product-license-guard-nest.providers';
import { StationScopeGuard } from '@shared/guards/station-scope.guard';
import { StationAccessService } from '@shared/stations/station-access.service';

type TestAuthGuardCtor = new (...args: never[]) => { canActivate: (ctx: unknown) => boolean };

export async function createUsrP3b2StationsHttpApp(
  prisma: PrismaClient,
  TestAuthGuard: TestAuthGuardCtor,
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
      { provide: APP_GUARD, useClass: TestAuthGuard },
      { provide: StationsService, useValue: stationsService },
      { provide: StationMapboxService, useValue: {} },
      { provide: StationTransferService, useValue: {} },
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.use(
    (req: { headers: Record<string, string>; user?: unknown }, _res: unknown, next: () => void) => {
      const header = req.headers['x-test-user'];
      if (header && header !== 'null') req.user = JSON.parse(header);
      next();
    },
  );
  await app.init();
  return app;
}