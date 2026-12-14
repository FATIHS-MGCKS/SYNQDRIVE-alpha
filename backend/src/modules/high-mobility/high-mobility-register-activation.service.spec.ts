import { HighMobilityRegisterActivationService } from './high-mobility-register-activation.service';

describe('HighMobilityRegisterActivationService', () => {
  it('delegates HM_ONLY registration to registration service (VO convergence inside)', async () => {
    const registration = {
      registerHmOnlyVehicle: jest.fn().mockResolvedValue({ success: true, synqdriveVehicleId: 'v1' }),
      getHmOnlyCandidates: jest.fn(),
    };
    const link = {
      checkAvailability: jest.fn(),
      checkAvailabilityForOrganization: jest.fn(),
      activateHealthLink: jest.fn(),
      linkFullTelemetry: jest.fn(),
    };
    const facade = new HighMobilityRegisterActivationService(registration as never, link as never);

    const dto = { hmVehicleId: 'hm-1', organizationId: 'org-a', model: 'X5', year: 2022 };
    const access = { tenantOrganizationId: 'org-a', isMasterAdmin: false, actorUserId: 'u1' };
    await facade.registerHmOnlyVehicle(dto, access);

    expect(registration.registerHmOnlyVehicle).toHaveBeenCalledWith(dto, access);
  });
});