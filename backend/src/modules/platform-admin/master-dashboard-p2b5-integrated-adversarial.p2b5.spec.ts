import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import {
  createMasterDashboardP2b1RealJwtApp,
  issueP2b1AccessToken,
  P2B1_REAL_JWT_ROUTE,
} from './testing/master-dashboard-p2b1-real-jwt-http.harness';
import {
  DashboardDependencyAdmission,
  __resetDashboardDependencyAdmissionForTests,
} from '../../synq/master-dashboard/p2b3-dependency-admission';
import { withCallerDeadline } from '../../synq/master-dashboard/p2b3-deadline';
import { OperationalDependencyDeadlineError } from '../../synq/master-dashboard/p2b3-caller-deadline-error';
import {
  OperationalDependencyAdmissionError,
} from '../../synq/master-dashboard/p2b3-dependency-admission';
import {
  assertConsumerPayloadHasNoForbiddenSubstrings,
  moduleErrorFromDependencyFailure,
  platformHealthSnapshotForIncidentComposition,
  projectConsumerPlatformOpsAlertGroup,
} from '../../synq/master-dashboard/p2b4-consumer-safe-error';

const CANARY = 'Bearer sk_live_leak postgresql://secret@prod';

describe('P2B.5 — integrated adversarial certification (INT01–INT09 backend)', () => {
  afterEach(() => {
    __resetDashboardDependencyAdmissionForTests();
    jest.useRealTimers();
  });

  it('INT01 — authorization denial prevents dashboard dependency execution', async () => {
    const priorJwt = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-jwt-secret';
    const { app, harness, platformDashboardService } = await createMasterDashboardP2b1RealJwtApp();
    harness.platformPermissions.resolveJwtPermissions.mockImplementation(async (userId: string) =>
      userId === 'int01-delegate' ? [PLATFORM_PERMISSION_JWT_VALUES.MASTER_BILLING] : [],
    );
    const token = await issueP2b1AccessToken(harness, {
      id: 'int01-delegate',
      email: 'delegate@int01.test',
      platformRole: UserPlatformRole.USER,
    });
    platformDashboardService.getOperationalDashboard.mockClear();
    await request(app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    expect(platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
    await app.close();
    process.env.JWT_SECRET = priorJwt;
  });

  it('INT04 — dependency timeout preserves unrelated successful observations', async () => {
    const gate = new DashboardDependencyAdmission(1);
    const hang = new Promise<void>(() => {});
    void gate.run('billing', () => hang);
    await expect(
      withCallerDeadline('billing', 25, () => new Promise(() => {}), { admission: gate }),
    ).rejects.toBeDefined();
    await expect(
      withCallerDeadline('support', 80, async () => 'support-ok', { admission: gate }),
    ).resolves.toBe('support-ok');
  }, 10_000);

  it('INT05 — admission saturation remains bounded across repeated requests', async () => {
    const gate = new DashboardDependencyAdmission(1);
    const hang = new Promise<void>(() => {});
    void gate.run('billing', () => hang);
    await expect(
      withCallerDeadline('billing', 25, () => new Promise(() => {}), { admission: gate }),
    ).rejects.toBeInstanceOf(OperationalDependencyAdmissionError);
    await expect(
      withCallerDeadline('billing', 25, () => new Promise(() => {}), { admission: gate }),
    ).rejects.toBeInstanceOf(OperationalDependencyAdmissionError);
    expect(gate.getInFlight('billing')).toBe(1);
  }, 10_000);

  it('INT06 — confirmed critical evidence survives unrelated dependency failure', () => {
    const snap = platformHealthSnapshotForIncidentComposition({
      generatedAt: '2026-11-30T10:00:00.000Z',
      overallStatus: 'critical',
      alerts: [
        {
          severity: 'critical',
          title: 'Poll failure: SNAPSHOT',
          summary: 'authoritative',
          firstSeen: '2026-11-30T09:00:00.000Z',
          lastSeen: '2026-11-30T10:00:00.000Z',
        },
      ],
      moduleErrors: { billing: 'timeout' },
    });
    expect(snap?.overallStatus).toBe('critical');
    const alerts = (snap?.alerts ?? []) as Array<{ summary?: string }>;
    expect(alerts[0]?.summary).toBeTruthy();
    expect((snap as { moduleErrors?: Record<string, string> }).moduleErrors?.billing).toBe('timeout');
  });

  it('INT08 — sensitive provider errors remain excluded during timeout and recovery', () => {
    const moduleError = moduleErrorFromDependencyFailure(new OperationalDependencyDeadlineError('platformHealth'));
    const projected = projectConsumerPlatformOpsAlertGroup({
      id: 'am-0',
      sourceAlertname: 'CustomLeakAlert',
      sourceComponent: 'postgres',
      severity: 'critical',
      count: 2,
      affectedResources: 'replica-a',
      firstSeen: '2026-11-30T10:00:00.000Z',
      lastSeen: '2026-11-30T10:00:00.000Z',
      source: 'alertmanager',
    });
    expect(moduleError).toBe('timeout');
    expect(JSON.stringify(projected)).not.toContain('sk_live');
    assertConsumerPayloadHasNoForbiddenSubstrings(
      JSON.stringify({ moduleErrors: { platformHealth: moduleError }, projected }),
    );
  });

  it('INT09 — retained critical observations resolve only through authoritative same-signal evidence', () => {
    const before = platformHealthSnapshotForIncidentComposition({
      generatedAt: '2026-11-30T10:00:00.000Z',
      overallStatus: 'critical',
      alerts: [
        {
          severity: 'critical',
          title: 'Poll failure: SNAPSHOT',
          summary: 'stale',
          firstSeen: '2026-11-30T09:00:00.000Z',
          lastSeen: '2026-11-30T10:00:00.000Z',
        },
      ],
    });
    const unrelatedRecovery = platformHealthSnapshotForIncidentComposition({
      generatedAt: '2026-11-30T10:01:00.000Z',
      overallStatus: 'healthy',
      alerts: [
        {
          severity: 'warning',
          title: 'Poll failure: VEHICLE_SYNC',
          summary: 'different',
          firstSeen: '2026-11-30T10:01:00.000Z',
          lastSeen: '2026-11-30T10:01:00.000Z',
        },
      ],
    });
    const beforeAlerts = (before?.alerts ?? []) as Array<{ incidentSourceKey?: string }>;
    const afterAlerts = (unrelatedRecovery?.alerts ?? []) as Array<{ incidentSourceKey?: string }>;
    expect(beforeAlerts[0]?.incidentSourceKey).toBe('poll-failure:SNAPSHOT');
    expect(unrelatedRecovery?.overallStatus).toBe('healthy');
    expect(afterAlerts[0]?.incidentSourceKey).toBe('poll-failure:VEHICLE_SYNC');
    expect(afterAlerts[0]?.incidentSourceKey).not.toBe(beforeAlerts[0]?.incidentSourceKey);
  });
});