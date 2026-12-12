import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MASTER_DASHBOARD_V2_READ_MODEL_CONTRACT_VERSION } from './master-dashboard-read-model/master-dashboard-read-model.types';
import { buildMasterDashboardPermissionFingerprint } from './master-dashboard-read-model/master-dashboard-cache-identity.resolver';
import {
  PLATFORM_DASHBOARD_API_PATHS,
} from './platform-dashboard.routes';
import {
  createMasterDashboardP2b1RealJwtApp,
  issueP2b1AccessToken,
} from './testing/master-dashboard-p2b1-real-jwt-http.harness';

const MASTER_ID = 'p3-pr7-jwt-master';

describe('P3-PR7 — legacy API compatibility (P3-LEG-01)', () => {
  const legacyDto = {
    overallStatus: 'healthy',
    generatedAt: '2026-12-12T08:00:00.000Z',
    statusEvaluation: { aggregate: 'HEALTHY', overall: 'healthy' },
    moduleErrors: {},
  };

  const v2Envelope = {
    contractVersion: MASTER_DASHBOARD_V2_READ_MODEL_CONTRACT_VERSION,
    generatedAt: '2026-12-12T08:00:00.000Z',
    correlationId: 'md-v2-http-test',
    sections: {
      operational: { availability: 'NOT_IMPLEMENTED', payload: null, cacheGeneration: 0 },
      technical: { availability: 'UNAVAILABLE', payload: null, cacheGeneration: 0 },
    },
    observations: {
      clientMustNotTreatGeneratedAtAsSourceObservation: true,
      compositionVerifiedAt: '2026-12-12T08:00:00.000Z',
    },
    moduleErrors: {},
  };

  it('exposes stable platform-dashboard route constants', () => {
    expect(PLATFORM_DASHBOARD_API_PATHS.operationalLegacy).toBe('/api/v1/admin/dashboard/operational');
    expect(PLATFORM_DASHBOARD_API_PATHS.readModelV2Envelope).toBe(
      '/api/v1/admin/dashboard/read-model/v2/envelope',
    );
  });

  it('buildMasterDashboardPermissionFingerprint is stable for permission ordering', () => {
    const a = buildMasterDashboardPermissionFingerprint(['b', 'a']);
    const b = buildMasterDashboardPermissionFingerprint(['a', 'b']);
    expect(a).toBe(b);
    expect(a).toHaveLength(32);
  });

  describe('production PlatformAdminController routes', () => {
    let ctx: Awaited<ReturnType<typeof createMasterDashboardP2b1RealJwtApp>>;
    const priorJwt = process.env.JWT_SECRET;

    beforeAll(async () => {
      process.env.JWT_SECRET = 'test-jwt-secret';
      ctx = await createMasterDashboardP2b1RealJwtApp();
      ctx.harness.platformPermissions.resolveJwtPermissions.mockResolvedValue([]);
    });

    afterAll(async () => {
      await ctx.app.close();
      if (priorJwt === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = priorJwt;
    });

    beforeEach(() => {
      ctx.platformDashboardService.getOperationalDashboard.mockReset();
      ctx.platformDashboardService.previewMasterDashboardV2Envelope.mockReset();
      ctx.platformDashboardService.getOperationalDashboard.mockResolvedValue(legacyDto);
      ctx.platformDashboardService.previewMasterDashboardV2Envelope.mockResolvedValue(v2Envelope);
    });

    it('LEG01a — legacy GET /admin/dashboard/operational unchanged for Master Admin', async () => {
      const token = await issueP2b1AccessToken(ctx.harness, {
        id: MASTER_ID,
        email: 'master@synqdrive.test',
        platformRole: UserPlatformRole.MASTER_ADMIN,
      });
      const res = await request(ctx.app.getHttpServer())
        .get(PLATFORM_DASHBOARD_API_PATHS.operationalLegacy)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body).toEqual(legacyDto);
      expect(ctx.platformDashboardService.getOperationalDashboard).toHaveBeenCalledTimes(1);
      expect(ctx.platformDashboardService.previewMasterDashboardV2Envelope).not.toHaveBeenCalled();
    });

    it('LEG01b — V2 envelope route wires cache identity from JWT principal', async () => {
      const token = await issueP2b1AccessToken(ctx.harness, {
        id: MASTER_ID,
        email: 'master2@synqdrive.test',
        platformRole: UserPlatformRole.MASTER_ADMIN,
        sessionVersion: 3,
      });
      const res = await request(ctx.app.getHttpServer())
        .get(`${PLATFORM_DASHBOARD_API_PATHS.readModelV2Envelope}?timezone=Europe%2FBerlin`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.contractVersion).toBe('1.0.0');
      expect(ctx.platformDashboardService.previewMasterDashboardV2Envelope).toHaveBeenCalledTimes(1);
      const options = ctx.platformDashboardService.previewMasterDashboardV2Envelope.mock.calls[0][0];
      expect(options.cache?.identity.sub).toBe(MASTER_ID);
      expect(options.cache?.identity.sessionVersion).toBe(3);
      expect(options.cache?.identity.financialDelegateScope).toBe('MASTER_ADMIN_FULL');
      expect(options.cache?.params?.timezone).toBe('Europe/Berlin');
      expect(options.cache?.bypass).toBeFalsy();
    });

    it('LEG01c — cacheBypass query opts out of Redis cache reads', async () => {
      const token = await issueP2b1AccessToken(ctx.harness, {
        id: MASTER_ID,
        email: 'master3@synqdrive.test',
        platformRole: UserPlatformRole.MASTER_ADMIN,
      });
      await request(ctx.app.getHttpServer())
        .get(`${PLATFORM_DASHBOARD_API_PATHS.readModelV2Envelope}?cacheBypass=1`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      const options = ctx.platformDashboardService.previewMasterDashboardV2Envelope.mock.calls[0][0];
      expect(options.cache?.bypass).toBe(true);
    });
  });
});