import { Injectable } from '@nestjs/common';
import type { RegisterHmOnlyVehicleDto, HmOnlyRegistrationResultDto } from './dto/high-mobility.dto';
import { HighMobilityRegistrationService } from './high-mobility-registration.service';
import { HighMobilityVehicleLinkService } from './high-mobility-vehicle-link.service';
type HmVehicleScopedAccess = { tenantOrganizationId: string; isMasterAdmin: boolean };

/**
 * HM-P3-A register-flow facade: HTTP adapters delegate activation/registration here.
 * HM_ONLY registration routes through {@link HighMobilityRegistrationService} → VO convergence when armed.
 * Health/telemetry link endpoints remain structural HM link operations (not canonical vehicle creation).
 */
@Injectable()
export class HighMobilityRegisterActivationService {
  constructor(
    private readonly registrationService: HighMobilityRegistrationService,
    private readonly vehicleLinkService: HighMobilityVehicleLinkService,
  ) {}

  checkAvailability(vin: string) {
    return this.vehicleLinkService.checkAvailability(vin);
  }

  checkAvailabilityForOrganization(vin: string, organizationId: string, isMasterAdmin: boolean) {
    return this.vehicleLinkService.checkAvailabilityForOrganization(vin, organizationId, isMasterAdmin);
  }

  async activateHmHealth(hmVehicleId: string, vehicleId: string, access: HmVehicleScopedAccess) {
    await this.vehicleLinkService.activateHealthLink(hmVehicleId, vehicleId, access);
    return { success: true as const, message: 'High Mobility Health activated' };
  }

  async linkFullTelemetry(hmVehicleId: string, vehicleId: string, access: HmVehicleScopedAccess) {
    await this.vehicleLinkService.linkFullTelemetry(hmVehicleId, vehicleId, access);
    return {
      success: true as const,
      message: 'High Mobility Full Telemetry structural link created',
      note: 'Full streaming activation is deferred to Phase 3',
    };
  }

  registerHmOnlyVehicle(
    dto: RegisterHmOnlyVehicleDto,
    access: {
      tenantOrganizationId: string;
      isMasterAdmin: boolean;
      actorUserId: string | null;
    },
  ): Promise<HmOnlyRegistrationResultDto> {
    return this.registrationService.registerHmOnlyVehicle(dto, access);
  }

  getHmOnlyCandidates(organizationKey: string, isMasterAdmin: boolean, vin?: string) {
    return this.registrationService.getHmOnlyCandidates(organizationKey, isMasterAdmin, vin);
  }
}