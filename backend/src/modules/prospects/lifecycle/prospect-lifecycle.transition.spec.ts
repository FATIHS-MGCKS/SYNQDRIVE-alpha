import { ProspectStatus } from '@prisma/client';
import {
  isProspectLifecycleTransitionAllowed,
  standardProspectLifecycleTargets,
} from './prospect-lifecycle.transition';

describe('prospect-lifecycle.transition', () => {
  it('allows forward funnel edges from fixture', () => {
    expect(
      isProspectLifecycleTransitionAllowed(ProspectStatus.NEW, ProspectStatus.CONTACTED, {
        hasConvertedOrg: false,
      }),
    ).toBe(true);
    expect(
      isProspectLifecycleTransitionAllowed(ProspectStatus.NEGOTIATION, ProspectStatus.CONVERTED, {
        hasConvertedOrg: true,
      }),
    ).toBe(true);
  });

  it('blocks CONVERTED without org linkage', () => {
    expect(
      isProspectLifecycleTransitionAllowed(ProspectStatus.NEGOTIATION, ProspectStatus.CONVERTED, {
        hasConvertedOrg: false,
      }),
    ).toBe(false);
  });

  it('allows non-linear override when authorized', () => {
    expect(
      isProspectLifecycleTransitionAllowed(ProspectStatus.NEW, ProspectStatus.INTERESTED, {
        hasConvertedOrg: false,
        nonLinearOverride: true,
      }),
    ).toBe(true);
  });

  it('resumes ON_HOLD to prior active status', () => {
    expect(
      isProspectLifecycleTransitionAllowed(ProspectStatus.ON_HOLD, ProspectStatus.DEMO_SCHEDULED, {
        hasConvertedOrg: false,
        onHoldResumeStatus: ProspectStatus.DEMO_SCHEDULED,
      }),
    ).toBe(true);
    expect(
      isProspectLifecycleTransitionAllowed(ProspectStatus.ON_HOLD, ProspectStatus.DEMO_SCHEDULED, {
        hasConvertedOrg: false,
        onHoldResumeStatus: ProspectStatus.CONTACTED,
      }),
    ).toBe(false);
  });

  it('exposes standard targets for NEW', () => {
    expect(standardProspectLifecycleTargets(ProspectStatus.NEW)).toContain(ProspectStatus.QUALIFIED);
  });
});