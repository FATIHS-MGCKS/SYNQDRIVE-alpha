/** Injectable wall clock for identity monitoring snapshots (production uses real time). */
export type PdiIdentityMonitoringClock = () => Date;

export const defaultPdiIdentityMonitoringClock: PdiIdentityMonitoringClock = () =>
  new Date();