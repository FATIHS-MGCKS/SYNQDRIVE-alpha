export const PRS_AI_BUDGET_ERROR_CODES = {
  AI_BUDGET_DISABLED: 'AI_BUDGET_DISABLED',
  PRS_BUDGET_EXHAUSTED: 'PRS_BUDGET_EXHAUSTED',
  PRS_BUDGET_RESERVATION_NOT_FOUND: 'PRS_BUDGET_RESERVATION_NOT_FOUND',
  PRS_BUDGET_RESERVATION_NOT_ACTIVE: 'PRS_BUDGET_RESERVATION_NOT_ACTIVE',
} as const;

export type PrsAiBudgetErrorCode =
  (typeof PRS_AI_BUDGET_ERROR_CODES)[keyof typeof PRS_AI_BUDGET_ERROR_CODES];

export class PrsAiBudgetException extends Error {
  constructor(
    readonly code: PrsAiBudgetErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'PrsAiBudgetException';
  }
}