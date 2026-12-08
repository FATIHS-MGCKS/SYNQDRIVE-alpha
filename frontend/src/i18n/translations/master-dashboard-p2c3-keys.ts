/**
 * P2C.3 status + accessibility keys (nine-locale parity).
 * Only keys wired to live Master Dashboard DTO presentation paths.
 */
export const masterDashboardP2c3KeysEn = {
  'master.dashboard.status.unsupported': 'Status unavailable',
  'master.dashboard.attention.unsupported': 'Needs attention',
  'master.dashboard.domainLevel.ok': 'Normal',
  'master.dashboard.domainLevel.warning': 'Warning',
  'master.dashboard.domainLevel.critical': 'Critical',
  'master.dashboard.domainLevel.unknown': 'Unknown',
  'master.dashboard.resilienceStatus.ok': 'OK',
  'master.dashboard.resilienceStatus.stale': 'Stale',
  'master.dashboard.resilienceStatus.failed': 'Failed',
  'master.dashboard.resilienceStatus.unknown': 'Unknown',
  'master.dashboard.resilienceSource.json': 'JSON observer',
  'master.dashboard.resilienceSource.prometheus_textfile': 'Prometheus textfile',
  'master.dashboard.resilienceSource.none': 'Not configured',
  'master.dashboard.check.name.postgres': 'PostgreSQL',
  'master.dashboard.check.name.redis': 'Redis',
  'master.dashboard.check.name.clickhouse': 'ClickHouse',
  'master.dashboard.a11y.domainStatus': '{domain}, status: {status}',
  'master.dashboard.a11y.platformGroup': '{label}, status: {status}, {state}',
  'master.dashboard.a11y.expanded': 'expanded',
  'master.dashboard.a11y.collapsed': 'collapsed',
  'master.dashboard.a11y.severityChip': 'Priority: {severity}',
  'master.dashboard.token.warning': 'Warning',
  'master.dashboard.token.ok': 'OK',
  'master.dashboard.token.critical': 'Critical',
} as const;

export const MASTER_DASHBOARD_P2C3_KEY_LIST = Object.keys(masterDashboardP2c3KeysEn) as Array<
  keyof typeof masterDashboardP2c3KeysEn
>;