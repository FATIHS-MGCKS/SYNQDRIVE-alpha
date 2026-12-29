export type PrsAiBudgetPeriodStatus = {
  namespace: string;
  periodYear: number;
  periodMonth: number;
  ledgerEnabled: boolean;
  monthlyBudgetEurMicros: string;
  consumedEurMicros: string;
  reservedEurMicros: string;
  totalCommittedEurMicros: string;
  admissionLimitEurMicros: string;
  warningThresholdEurMicros: string;
  atWarningThreshold: boolean;
  admissionBlocked: boolean;
};

export type PrsAiBudgetReservationResult = {
  reservationToken: string;
  periodId: string;
  status: 'ACTIVE' | 'RECONCILED' | 'RELEASED';
  estimatedEurMicros: string;
  consumedEurMicros: string;
  idempotentReplay: boolean;
};