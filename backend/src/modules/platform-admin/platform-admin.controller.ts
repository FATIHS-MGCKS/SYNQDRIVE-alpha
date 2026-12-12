import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Query,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { PlatformAdminService } from './platform-admin.service';
import {
  PlatformConnectivitySummaryService,
  PlatformDashboardService,
  PlatformResilienceStatusService,
} from './platform-dashboard.service';
import { PlatformOpsService } from './platform-ops.service';
import { VehicleLogbookService } from './vehicle-logbook.service';
import { DimoAuthService } from '../dimo/dimo-auth.service';
import { PrismaService } from '@shared/database/prisma.service';
import { Roles } from '@shared/decorators/roles.decorator';
import { RolesGuard } from '@shared/auth/roles.guard';
import { StepUpGuard } from '@shared/auth/step-up.guard';
import { RequireStepUp } from '@shared/decorators/require-step-up.decorator';
import { TripEnrichmentOrchestratorService } from '../vehicle-intelligence/trips/trip-enrichment-orchestrator.service';
import { AuditService } from '@modules/activity-log/audit.service';
import { ActivityAction, ActivityEntity } from '@prisma/client';
import { BatteryCapabilityRefreshService } from '../vehicle-intelligence/battery-health/capability-preflight/battery-capability-refresh.service';
import { BatteryCapabilityPreflightRepository } from '../vehicle-intelligence/battery-health/capability-preflight/battery-capability-preflight.repository';
import { BatteryCapabilityRefreshTrigger } from '../vehicle-intelligence/battery-health/capability-preflight/battery-capability-lifecycle.policy';
import { BatteryShadowValidationService } from '../vehicle-intelligence/battery-health/shadow-validation/battery-shadow-validation.service';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { RequireMasterAdminMfa } from '@shared/decorators/require-master-admin-mfa.decorator';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { BatteryV2RestSessionFeatureInspectionAdminService } from './battery-v2-rest-session-feature-inspection.admin.service';
import { BatteryV2LvMeasuredIntelligenceAdminService } from './battery-v2-lv-measured-intelligence.admin.service';
import { BatteryV2LvEstimatedHealthShadowAdminService } from './battery-v2-lv-estimated-health-shadow.admin.service';
import { BatteryV2HvBatteryAdminService } from './battery-v2-hv-battery.admin.service';
import { DimoR9WebhookHealthService } from './dimo-r9-webhook-health/dimo-r9-webhook-health.service';
import {
  PLATFORM_PRUNE_DISABLED_CODE,
  platformPruneDisabledException,
} from './platform-prune.errors';
import { PLATFORM_DASHBOARD_HTTP_ROUTES } from './platform-dashboard.routes';
import { resolveMasterDashboardCacheIdentityFromRequestUser } from './master-dashboard-read-model/master-dashboard-cache-identity.resolver';
import type { ValidatedRequestUser } from '@shared/auth/user-access-authority.types';

@Controller('admin')
@UseGuards(RolesGuard, MasterAdminMfaGuard)
@RequireMasterAdminMfa(STEP_UP_ACTION.MASTER_PLATFORM_SETTINGS)
@Roles('MASTER_ADMIN')
export class PlatformAdminController {
  constructor(
    private readonly platformAdminService: PlatformAdminService,
    private readonly platformDashboardService: PlatformDashboardService,
    private readonly platformResilienceStatus: PlatformResilienceStatusService,
    private readonly platformConnectivitySummary: PlatformConnectivitySummaryService,
    private readonly logbookService: VehicleLogbookService,
    private readonly dimoAuthService: DimoAuthService,
    private readonly prisma: PrismaService,
    private readonly enrichmentOrchestrator: TripEnrichmentOrchestratorService,
    private readonly audit: AuditService,
    private readonly batteryCapabilityRefresh: BatteryCapabilityRefreshService,
    private readonly batteryCapabilityRepository: BatteryCapabilityPreflightRepository,
    private readonly batteryShadowValidation: BatteryShadowValidationService,
    private readonly platformOpsService: PlatformOpsService,
    private readonly batteryV2RestSessionFeatureInspection: BatteryV2RestSessionFeatureInspectionAdminService,
    private readonly batteryV2LvMeasuredIntelligence: BatteryV2LvMeasuredIntelligenceAdminService,
    private readonly batteryV2LvEstimatedHealthShadow: BatteryV2LvEstimatedHealthShadowAdminService,
    private readonly batteryV2HvBattery: BatteryV2HvBatteryAdminService,
    private readonly dimoR9WebhookHealthService: DimoR9WebhookHealthService,
  ) {}

  @Get('changelogs')
  async getChangelogs(@Query('module') module?: string) {
    return this.platformAdminService.getChangelogs(module);
  }

  @Post('changelogs')
  async createChangelog(@Body() body: any, @Req() req: any) {
    const result = await this.platformAdminService.createChangelog(body);
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.CREATE,
      entity: ActivityEntity.ADMIN_OPERATION,
      description: `Admin created changelog entry: ${body?.title ?? 'untitled'}`,
    });
    return result;
  }

  @Post('prune')
  @UseGuards(StepUpGuard)
  @RequireStepUp(STEP_UP_ACTION.BREAK_GLASS)
  async pruneMasterData(
    @Req() _req: any,
    @Body() _body: { confirm?: string },
  ) {
    void this.audit.critical({
      ...AuditService.contextFromRequest(_req),
      action: ActivityAction.PRUNE,
      entity: ActivityEntity.ADMIN_OPERATION,
      description: 'Platform prune blocked (legacy path disabled)',
      changeSummary: `code=${PLATFORM_PRUNE_DISABLED_CODE}`,
    });
    throw platformPruneDisabledException();
  }

  @Get('dashboard')
  async getDashboard() {
    return this.platformAdminService.getDashboardStats();
  }

  @Get(PLATFORM_DASHBOARD_HTTP_ROUTES.operationalLegacy)
  async getDashboardOperational() {
    return this.platformDashboardService.getOperationalDashboard();
  }

  @Get(PLATFORM_DASHBOARD_HTTP_ROUTES.readModelV2Envelope)
  async getDashboardReadModelV2Envelope(
    @Req() req: { user: ValidatedRequestUser },
    @Query('cacheBypass') cacheBypass?: string,
    @Query('timezone') timezone?: string,
    @Query('window') window?: string,
  ) {
    const identity = resolveMasterDashboardCacheIdentityFromRequestUser(req.user);
    const bypass = cacheBypass === '1' || cacheBypass === 'true';
    return this.platformDashboardService.previewMasterDashboardV2Envelope({
      cache: {
        identity,
        params: { timezone, window },
        bypass,
      },
    });
  }

  @Get('ops/resilience-status')
  async getResilienceStatus() {
    return this.platformResilienceStatus.getResilienceStatus();
  }

  @Get('ops/overview')
  async getOpsOverview() {
    return this.platformOpsService.getOverview();
  }

  @Get('ops/incidents')
  async getOpsIncidents(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.platformOpsService.getIncidents(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 25,
    );
  }

  @Get('ops/incidents/:id')
  async getOpsIncident(@Param('id') id: string) {
    const incident = await this.platformOpsService.getIncidentById(id);
    if (!incident) {
      throw new BadRequestException('Incident not found');
    }
    return incident;
  }

  @Get('ops/services')
  async getOpsServices() {
    return this.platformOpsService.getServices();
  }

  @Get('ops/services/:serviceId')
  async getOpsServiceDetail(@Param('serviceId') serviceId: string) {
    const detail = await this.platformOpsService.getServiceDetail(serviceId);
    if (!detail) {
      throw new BadRequestException('Service not found');
    }
    return detail;
  }

  @Get('ops/queues')
  async getOpsQueues() {
    return this.platformOpsService.getQueues();
  }

  @Get('ops/workers')
  async getOpsWorkers() {
    return this.platformOpsService.getWorkers();
  }

  @Get('ops/schedulers')
  async getOpsSchedulers() {
    return this.platformOpsService.getSchedulers();
  }

  @Get('ops/infrastructure-summary')
  async getOpsInfrastructureSummary() {
    return this.platformOpsService.getInfrastructure();
  }

  @Get('ops/alertmanager-summary')
  async getOpsAlertmanagerSummary() {
    return this.platformOpsService.getAlerts().then((a) => a.alertmanager);
  }

  @Get('ops/alerts')
  async getOpsAlerts() {
    return this.platformOpsService.getAlerts();
  }

  @Get('ops/driving-intelligence-s4')
  async getOpsDrivingIntelligenceS4() {
    return this.platformOpsService.getDrivingIntelligenceS4Status();
  }

  @Get('ops/resilience')
  async getOpsResilience() {
    return this.platformOpsService.getResilience();
  }

  @Get('ops/tools')
  async getOpsTools() {
    return this.platformOpsService.getTools();
  }

  @Get('ops/dimo-webhook-health')
  async getDimoWebhookHealth(@Query('refresh') refresh?: string) {
    return this.dimoR9WebhookHealthService.getHealth({
      forceRefresh: refresh === '1' || refresh === 'true',
    });
  }

  @Get('connectivity/platform-summary')
  async getConnectivityPlatformSummary() {
    return this.platformConnectivitySummary.getPlatformSummary();
  }

  @Get('stats/organizations')
  async getOrganizationStats() {
    return this.platformAdminService.getOrganizationStats();
  }

  @Get('stats/revenue')
  async getRevenueStats() {
    return this.platformAdminService.getRevenueStats();
  }

  @Get('monitoring/summary')
  async getMonitoringSummary(
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.platformAdminService.getMonitoringSummary({ from, to });
  }

  @Get('monitoring/poll-logs')
  async getMonitoringPollLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('vehicleId') vehicleId?: string,
    @Query('jobType') jobType?: string,
    @Query('status') status?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.platformAdminService.getMonitoringPollLogs({
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      vehicleId,
      jobType,
      status,
      from,
      to,
    });
  }

  @Get('monitoring/workers')
  async getMonitoringWorkers(
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.platformAdminService.getMonitoringWorkers({ from, to });
  }

  @Get('monitoring/alerts')
  async getMonitoringAlerts(
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.platformAdminService.getMonitoringAlerts({ from, to });
  }

  @Get('monitoring/token-health')
  async getTokenHealth() {
    return this.dimoAuthService.getHealthSnapshot();
  }

  @Get('monitoring/queues')
  async getMonitoringQueues() {
    return this.platformAdminService.getMonitoringQueues();
  }

  @Get('platform-health')
  async getPlatformHealth() {
    return this.platformAdminService.getPlatformHealth();
  }

  // ── V3: Hardware type bulk backfill ─────────────────────────────────────────
  // POST /admin/vehicles/hardware-backfill
  // Marks a list of existing vehicle IDs as LTE_R1 in bulk.
  // Use this to backfill eligible existing vehicles that were registered before
  // the hardwareType field was introduced in V3 (2026-03-31).
  // Only MASTER_ADMIN can call this endpoint (guard applied at class level).
  @Post('vehicles/hardware-backfill')
  async backfillHardwareType(
    @Body() body: { vehicleIds: string[]; hardwareType: 'LTE_R1' | 'SMART5' | 'UNKNOWN' },
    @Req() req: any,
  ) {
    if (!body.vehicleIds || body.vehicleIds.length === 0) {
      return { updated: 0, message: 'No vehicle IDs provided' };
    }
    const result = await this.prisma.vehicle.updateMany({
      where: { id: { in: body.vehicleIds } },
      data: { hardwareType: body.hardwareType },
    });
    void this.audit.critical({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.BACKFILL,
      entity: ActivityEntity.VEHICLE,
      description: `Admin hardware backfill: ${result.count} vehicles → ${body.hardwareType}`,
      changeSummary: `hardwareType set to ${body.hardwareType} on ${result.count} vehicles`,
      metaJson: { vehicleIds: body.vehicleIds, hardwareType: body.hardwareType, updated: result.count },
    });
    return {
      updated: result.count,
      hardwareType: body.hardwareType,
      message: `${result.count} vehicle(s) updated to ${body.hardwareType}`,
    };
  }

  // GET /admin/vehicles/hardware-summary
  @Get('vehicles/hardware-summary')
  async getHardwareSummary() {
    const counts = await this.prisma.vehicle.groupBy({
      by: ['hardwareType'],
      _count: { hardwareType: true },
    });
    return counts.map((c) => ({ hardwareType: c.hardwareType, count: c._count.hardwareType }));
  }

  // ── Vehicle Logbook ───────────────────────────────────────────────────

  @Get('vehicle-logbook')
  async getLogbookVehicles() {
    return this.logbookService.getVehicleList();
  }

  @Post('vehicle-logbook/:vehicleId/enable')
  async enableLogbook(
    @Param('vehicleId') vehicleId: string,
    @Body() body: { durationHours?: number; enabledBy?: string; notes?: string },
    @Req() req: any,
  ) {
    const result = await this.logbookService.enableLogbook(vehicleId, body.durationHours ?? 24, body.enabledBy, body.notes);
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.VEHICLE,
      entityId: vehicleId,
      description: `Admin enabled logbook for vehicle ${vehicleId} (${body.durationHours ?? 24}h)`,
    });
    return result;
  }

  @Post('vehicle-logbook/:vehicleId/disable')
  async disableLogbook(@Param('vehicleId') vehicleId: string, @Req() req: any) {
    const result = await this.logbookService.disableLogbook(vehicleId);
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.VEHICLE,
      entityId: vehicleId,
      description: `Admin disabled logbook for vehicle ${vehicleId}`,
    });
    return result;
  }

  @Get('vehicle-logbook/:vehicleId/detail')
  async getLogbookDetail(@Param('vehicleId') vehicleId: string) {
    return this.logbookService.getVehicleDetail(vehicleId);
  }

  // POST /admin/vehicles/:vehicleId/battery-capability-refresh
  @Post('vehicles/:vehicleId/battery-capability-refresh')
  async refreshBatteryCapability(
    @Param('vehicleId') vehicleId: string,
    @Req() req: any,
  ) {
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { id: true, organizationId: true },
    });
    if (!vehicle) {
      return { enqueued: false, message: 'Vehicle not found' };
    }

    const jobId = await this.batteryCapabilityRefresh.enqueue({
      organizationId: vehicle.organizationId,
      vehicleId: vehicle.id,
      trigger: BatteryCapabilityRefreshTrigger.MANUAL_ADMIN,
    });

    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.VEHICLE,
      entityId: vehicleId,
      description: `Admin triggered battery capability refresh for vehicle ${vehicleId}`,
      metaJson: { jobId, trigger: BatteryCapabilityRefreshTrigger.MANUAL_ADMIN },
    });

    const capabilities = await this.batteryCapabilityRepository.listForVehicle(
      vehicle.organizationId,
      vehicle.id,
    );
    const changes = await this.batteryCapabilityRepository.listChangesForVehicle(
      vehicle.organizationId,
      vehicle.id,
      20,
    );

    return {
      enqueued: jobId != null,
      jobId,
      capabilityCount: capabilities.length,
      recentChanges: changes.length,
      message: jobId
        ? 'Battery capability refresh enqueued'
        : 'Refresh not enqueued (no DIMO token or queue unavailable)',
    };
  }

  // ── Trip Enrichment Backfill ────────────────────────────────────────────
  // POST /admin/trips/backfill-enrichment
  // Safe to call repeatedly — idempotent via status guards.
  @Post('trips/backfill-enrichment')
  async backfillTripEnrichment(
    @Query('vehicleId') vehicleId?: string,
    @Query('limit') limit?: string,
    @Req() req?: any,
  ) {
    const result = await this.enrichmentOrchestrator.backfillUnenrichedTrips(
      vehicleId,
      limit ? parseInt(limit, 10) : undefined,
    );
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.BACKFILL,
      entity: ActivityEntity.ADMIN_OPERATION,
      entityId: vehicleId,
      description: `Admin trip enrichment backfill: ${result.enqueued} trips enqueued`,
      changeSummary: `${result.enqueued} trips enqueued for enrichment`,
      metaJson: { vehicleId, limit, enqueued: result.enqueued },
    });
    return {
      ...result,
      message: `Backfill complete: ${result.enqueued} trips enqueued for enrichment`,
    };
  }

  // GET /admin/battery-v2/rest-sessions — read-only session index for C5B Master Admin UI.
  @Get('battery-v2/rest-sessions')
  async listBatteryV2RestSessions(
    @Query('organizationId') organizationId?: string,
    @Query('vehicleId') vehicleId?: string,
    @Query('limit') limit?: string,
    @Req() req?: any,
  ) {
    if (!organizationId || !vehicleId) {
      throw new BadRequestException('organizationId and vehicleId are required');
    }
    const parsedLimit = limit ? Number(limit) : undefined;
    const result = await this.batteryV2RestSessionFeatureInspection.listRestSessions({
      organizationId,
      vehicleId,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined,
    });
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.ADMIN_OPERATION,
      description: 'Master Admin listed Battery V2 rest sessions (C5B)',
      metaJson: { organizationId, vehicleId, sessionCount: result.sessions.length },
    });
    return result;
  }

  // GET /admin/battery-v2/rest-session-feature-inspection — atomic M3_3C_C5A_V1 snapshot.
  @Get('battery-v2/rest-session-feature-inspection')
  async getBatteryV2RestSessionFeatureInspection(
    @Query('organizationId') organizationId?: string,
    @Query('vehicleId') vehicleId?: string,
    @Query('restSessionId') restSessionId?: string,
    @Req() req?: any,
  ) {
    if (!organizationId || !vehicleId || !restSessionId) {
      throw new BadRequestException('organizationId, vehicleId, and restSessionId are required');
    }
    const inspection = await this.batteryV2RestSessionFeatureInspection.inspectRestSession({
      organizationId,
      vehicleId,
      restSessionId,
    });
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.ADMIN_OPERATION,
      entityId: restSessionId,
      description: 'Master Admin Battery V2 rest-session feature inspection (C5B/C5A)',
      metaJson: {
        organizationId,
        vehicleId,
        restSessionId,
        overallStatus: inspection.integrity.overallStatus,
        inspectionContractVersion: inspection.inspectionContractVersion,
      },
    });
    return inspection;
  }

  // GET /admin/battery-v2/lv-measured-intelligence — G5C-N13 bounded LV read model (Master Admin).
  @Get('battery-v2/lv-measured-intelligence')
  async getBatteryV2LvMeasuredIntelligence(
    @Query('organizationId') organizationId?: string,
    @Query('vehicleId') vehicleId?: string,
    @Query('sessionLimit') sessionLimit?: string,
    @Query('observationLimit') observationLimit?: string,
    @Query('measuredFrom') measuredFrom?: string,
    @Query('measuredTo') measuredTo?: string,
    @Req() req?: any,
  ) {
    if (!organizationId || !vehicleId) {
      throw new BadRequestException('organizationId and vehicleId are required');
    }
    const parsedSessionLimit = sessionLimit ? Number(sessionLimit) : undefined;
    const parsedObservationLimit = observationLimit ? Number(observationLimit) : undefined;
    const parsedMeasuredFrom = measuredFrom ? new Date(measuredFrom) : undefined;
    const parsedMeasuredTo = measuredTo ? new Date(measuredTo) : undefined;
    if (parsedMeasuredFrom && Number.isNaN(parsedMeasuredFrom.getTime())) {
      throw new BadRequestException('measuredFrom is not a valid ISO timestamp');
    }
    if (parsedMeasuredTo && Number.isNaN(parsedMeasuredTo.getTime())) {
      throw new BadRequestException('measuredTo is not a valid ISO timestamp');
    }
    const result = await this.batteryV2LvMeasuredIntelligence.getVehicleMeasuredIntelligence({
      organizationId,
      vehicleId,
      sessionLimit: Number.isFinite(parsedSessionLimit) ? parsedSessionLimit : undefined,
      observationLimit: Number.isFinite(parsedObservationLimit) ? parsedObservationLimit : undefined,
      measuredFrom: parsedMeasuredFrom,
      measuredTo: parsedMeasuredTo,
    });
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.ADMIN_OPERATION,
      description: 'Master Admin Battery V2 LV measured intelligence read (G5C-N13)',
      metaJson: {
        organizationId,
        vehicleId,
        sessionCount: result.restSessionEpisodes.length,
        historicalPointCount: result.historicalMeasured.length,
      },
    });
    return result;
  }

  // GET /admin/battery-v2/lv-estimated-health-shadow — G5C-N16 read-only shadow assessment (Master Admin).
  @Get('battery-v2/lv-estimated-health-shadow')
  async getBatteryV2LvEstimatedHealthShadow(
    @Query('organizationId') organizationId?: string,
    @Query('vehicleId') vehicleId?: string,
    @Query('measuredFrom') measuredFrom?: string,
    @Query('measuredTo') measuredTo?: string,
    @Req() req?: any,
  ) {
    if (!organizationId || !vehicleId) {
      throw new BadRequestException('organizationId and vehicleId are required');
    }
    const parsedMeasuredFrom = measuredFrom ? new Date(measuredFrom) : undefined;
    const parsedMeasuredTo = measuredTo ? new Date(measuredTo) : undefined;
    if (parsedMeasuredFrom && Number.isNaN(parsedMeasuredFrom.getTime())) {
      throw new BadRequestException('measuredFrom is not a valid ISO timestamp');
    }
    if (parsedMeasuredTo && Number.isNaN(parsedMeasuredTo.getTime())) {
      throw new BadRequestException('measuredTo is not a valid ISO timestamp');
    }
    const result = await this.batteryV2LvEstimatedHealthShadow.evaluateVehicleShadowAssessment({
      organizationId,
      vehicleId,
      measuredFrom: parsedMeasuredFrom,
      measuredTo: parsedMeasuredTo,
    });
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.ADMIN_OPERATION,
      description: 'Master Admin Battery V2 LV estimated health shadow read (G5C-N16)',
      metaJson: {
        organizationId,
        vehicleId,
        estimatedHealthStatus: result.assessment.estimatedHealthStatus,
        p11ShadowHealthStatus: result.p11ShadowAssessment.estimatedHealthStatus,
        eligibleRestCount: result.dataSelection.eligibleRestObservationCount,
      },
    });
    return result;
  }

  @Get('battery-v2/hv/vehicle-context')
  async getBatteryV2HvVehicleContext(
    @Query('organizationId') organizationId?: string,
    @Query('vehicleId') vehicleId?: string,
    @Req() req?: any,
  ) {
    if (!organizationId || !vehicleId) {
      throw new BadRequestException('organizationId and vehicleId are required');
    }
    const result = await this.batteryV2HvBattery.getVehicleContext({
      organizationId,
      vehicleId,
    });
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.ADMIN_OPERATION,
      description: 'Master Admin HV battery vehicle context read',
      metaJson: { organizationId, vehicleId, hvSupported: result.hvSupported },
    });
    return result;
  }

  @Get('battery-v2/hv/overview')
  async getBatteryV2HvOverview(
    @Query('organizationId') organizationId?: string,
    @Query('vehicleId') vehicleId?: string,
    @Req() req?: any,
  ) {
    if (!organizationId || !vehicleId) {
      throw new BadRequestException('organizationId and vehicleId are required');
    }
    const result = await this.batteryV2HvBattery.getOverview({
      organizationId,
      vehicleId,
    });
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.ADMIN_OPERATION,
      description: 'Master Admin HV battery overview read',
      metaJson: {
        organizationId,
        vehicleId,
        physicalChargeEpisodeCount: result.physicalChargeEpisodeCount,
      },
    });
    return result;
  }

  @Get('battery-v2/hv/charge-episodes')
  async listBatteryV2HvChargeEpisodes(
    @Query('organizationId') organizationId?: string,
    @Query('vehicleId') vehicleId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Req() req?: any,
  ) {
    if (!organizationId || !vehicleId) {
      throw new BadRequestException('organizationId and vehicleId are required');
    }
    const parsedPage = page ? Number(page) : undefined;
    const parsedLimit = limit ? Number(limit) : undefined;
    const result = await this.batteryV2HvBattery.listChargeEpisodes({
      organizationId,
      vehicleId,
      page: Number.isFinite(parsedPage) ? parsedPage : undefined,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined,
    });
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.ADMIN_OPERATION,
      description: 'Master Admin HV battery charge episode list read',
      metaJson: {
        organizationId,
        vehicleId,
        page: result.page,
        episodeCount: result.episodes.length,
      },
    });
    return result;
  }

  @Get('battery-v2/hv/charge-episodes/:episodeId')
  async getBatteryV2HvChargeEpisodeDetail(
    @Param('episodeId') episodeId: string,
    @Query('organizationId') organizationId?: string,
    @Query('vehicleId') vehicleId?: string,
    @Req() req?: any,
  ) {
    if (!organizationId || !vehicleId || !episodeId) {
      throw new BadRequestException('organizationId, vehicleId, and episodeId are required');
    }
    const result = await this.batteryV2HvBattery.getChargeEpisodeDetail({
      organizationId,
      vehicleId,
      episodeId,
    });
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.ADMIN_OPERATION,
      entityId: episodeId,
      description: 'Master Admin HV battery charge episode detail read',
      metaJson: { organizationId, vehicleId, episodeId },
    });
    return result;
  }

  @Get('battery-v2/hv/technical-details')
  async getBatteryV2HvTechnicalDetails(
    @Query('organizationId') organizationId?: string,
    @Query('vehicleId') vehicleId?: string,
    @Req() req?: any,
  ) {
    if (!organizationId || !vehicleId) {
      throw new BadRequestException('organizationId and vehicleId are required');
    }
    const result = await this.batteryV2HvBattery.getTechnicalDetails({
      organizationId,
      vehicleId,
    });
    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.ADMIN_OPERATION,
      description: 'Master Admin HV battery technical details read',
      metaJson: { organizationId, vehicleId },
    });
    return result;
  }

  // GET /admin/battery-shadow-validation-report
  // Read-only internal shadow evaluation — never enables publication/readiness.
  @Get('battery-shadow-validation-report')
  async getBatteryShadowValidationReport(
    @Query('organizationId') organizationId?: string,
    @Query('vehicleId') vehicleId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('observationDays') observationDays?: string,
    @Query('vehicleSampleLimit') vehicleSampleLimit?: string,
    @Req() req?: any,
  ) {
    const days = observationDays ? Number(observationDays) : undefined;
    const report = await this.batteryShadowValidation.runReport({
      organizationId: organizationId || undefined,
      vehicleId: vehicleId || undefined,
      observationStartAt: from ? new Date(from) : undefined,
      referenceNow: to ? new Date(to) : new Date(),
      observationDays: Number.isFinite(days) ? days : undefined,
      vehicleSampleLimit: vehicleSampleLimit ? Number(vehicleSampleLimit) : 10,
    });

    void this.audit.record({
      ...AuditService.contextFromRequest(req),
      action: ActivityAction.ADMIN_OVERRIDE,
      entity: ActivityEntity.ADMIN_OPERATION,
      description: 'Admin generated Battery V2 shadow validation report',
      metaJson: {
        organizationId: organizationId ?? null,
        vehicleId: vehicleId ?? null,
        recommendation: report.overallRecommendation,
        observationDays: report.observationPeriod.durationDays,
      },
    });

    return report;
  }
}
