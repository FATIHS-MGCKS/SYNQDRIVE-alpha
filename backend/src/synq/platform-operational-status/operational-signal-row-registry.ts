/**
 * Canonical 19-row operational signal inventory (P3 normative contract).
 * Used for traceability tests — introducing PR bindings per plan inventory.
 */
export interface OperationalSignalRowDefinition {
  row: number;
  signalKey: string;
  primaryAcceptanceIds: string[];
  introducingPr: string;
  required: boolean;
}

export const MASTER_DASHBOARD_OPERATIONAL_SIGNAL_ROWS: OperationalSignalRowDefinition[] = [
  { row: 1, signalKey: 'api_readiness', primaryAcceptanceIds: ['P3-SIG-01'], introducingPr: 'P3-PR2', required: true },
  { row: 2, signalKey: 'postgres', primaryAcceptanceIds: ['P3-SIG-02'], introducingPr: 'P3-PR2', required: true },
  { row: 3, signalKey: 'redis', primaryAcceptanceIds: ['P3-SIG-03'], introducingPr: 'P3-PR2', required: true },
  { row: 4, signalKey: 'clickhouse', primaryAcceptanceIds: ['P3-SIG-04'], introducingPr: 'P3-PR3', required: false },
  { row: 5, signalKey: 'backend_replicas', primaryAcceptanceIds: ['P3-SIG-05', 'P3-COV-01'], introducingPr: 'P3-PR3', required: true },
  { row: 6, signalKey: 'queue_counts', primaryAcceptanceIds: ['P3-SIG-06', 'P6-QUE-01'], introducingPr: 'P3-PR2', required: true },
  { row: 7, signalKey: 'worker_runtime', primaryAcceptanceIds: ['P3-SIG-07'], introducingPr: 'P3-PR3', required: true },
  { row: 8, signalKey: 'scheduler_lease', primaryAcceptanceIds: ['P3-SIG-08'], introducingPr: 'P3-PR3', required: true },
  { row: 9, signalKey: 'monitoring_summary', primaryAcceptanceIds: ['P3-SIG-09'], introducingPr: 'P3-PR3', required: true },
  { row: 10, signalKey: 'dimo_developer_token', primaryAcceptanceIds: ['P3-SIG-10'], introducingPr: 'P3-PR2', required: false },
  { row: 11, signalKey: 'dimo_polling', primaryAcceptanceIds: ['P3-SIG-11'], introducingPr: 'P3-PR3', required: true },
  { row: 12, signalKey: 'dimo_r9_webhook', primaryAcceptanceIds: ['P3-SIG-12', 'P6-ACT-02'], introducingPr: 'P3-PR3', required: false },
  { row: 13, signalKey: 'high_mobility', primaryAcceptanceIds: ['P6-HM-02'], introducingPr: 'P6-PR4', required: false },
  { row: 14, signalKey: 'stripe_webhooks', primaryAcceptanceIds: ['P6-SEP-03'], introducingPr: 'P6-PR2', required: false },
  { row: 15, signalKey: 'stripe_reconciliation', primaryAcceptanceIds: ['P5-KPI-08'], introducingPr: 'P6-PR2', required: false },
  { row: 16, signalKey: 'notifications', primaryAcceptanceIds: ['P6-ACT-02'], introducingPr: 'P6-PR5', required: false },
  { row: 17, signalKey: 'local_backup', primaryAcceptanceIds: ['P3-SIG-17', 'P6-BAK-02'], introducingPr: 'P3-PR3', required: true },
  { row: 18, signalKey: 'offsite_backup', primaryAcceptanceIds: ['P6-BAK-01'], introducingPr: 'P6-PR5', required: true },
  { row: 19, signalKey: 'restore_validation', primaryAcceptanceIds: ['P6-BAK-01'], introducingPr: 'P6-PR5', required: true },
];

export function getOperationalSignalRow(row: number): OperationalSignalRowDefinition | undefined {
  return MASTER_DASHBOARD_OPERATIONAL_SIGNAL_ROWS.find((r) => r.row === row);
}