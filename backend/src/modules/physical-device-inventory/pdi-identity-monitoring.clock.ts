/** Injectable wall clock for identity monitoring snapshots (production uses real time). */
export type PdiIdentityMonitoringClock = () => Date;

export const PDI_IDENTITY_MONITORING_CLOCK = Symbol('PDI_IDENTITY_MONITORING_CLOCK');

export const defaultPdiIdentityMonitoringClock: PdiIdentityMonitoringClock = () =>
  new Date();