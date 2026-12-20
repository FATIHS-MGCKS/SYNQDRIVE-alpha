import { ServiceUnavailableException } from '@nestjs/common';

export const PRICEBOOK_MUTATIONS_DRAINING_CODE = 'PRICEBOOK_MUTATIONS_DRAINING' as const;

export class PricebookMutationsDrainingException extends ServiceUnavailableException {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super({
      statusCode: 503,
      code: PRICEBOOK_MUTATIONS_DRAINING_CODE,
      message: 'Pricebook mutations are temporarily unavailable for controlled cutover.',
    });
    this.retryAfterSeconds = Math.max(1, Math.min(3600, Math.floor(retryAfterSeconds)));
  }
}