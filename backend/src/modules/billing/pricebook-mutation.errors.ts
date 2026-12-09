import { ConflictException, HttpException, HttpStatus } from '@nestjs/common';

export type PricebookMutationErrorCode =
  | 'CONCURRENT_PRICE_BOOK_MUTATION'
  | 'CONCURRENT_PUBLISH'
  | 'DRAFT_REVISION_REQUIRED'
  | 'FUTURE_PRICE_VERSION_ALREADY_EXISTS'
  | 'PRICE_TIER_VALIDATION_FAILED'
  | 'PRICE_VERSION_IMMUTABLE'
  | 'PRICE_VERSION_NOT_FOUND'
  | 'PRICE_VERSION_REFERENCED'
  | 'PRICEBOOK_MUTATION_OUTCOME_UNKNOWN'
  | 'PUBLISHED_PRICE_INTEGRITY_VIOLATION'
  | 'STALE_DRAFT_REVISION'
  | 'TIER_IDENTITY_REFERENCED'
  | 'VERSION_NUMBER_CONFLICT'
  | 'PRICE_VERSION_COUNTER_NOT_INITIALIZED'
  | 'SCHEDULED_PRICE_CANCELLATION_UNSAFE';

export class PricebookMutationHttpException extends HttpException {
  constructor(
    status: HttpStatus,
    code: PricebookMutationErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(
      {
        statusCode: status,
        code,
        message,
        ...(details ?? {}),
      },
      status,
    );
  }
}

export class PricebookConflictException extends ConflictException {
  constructor(
    code: Exclude<
      PricebookMutationErrorCode,
      'DRAFT_REVISION_REQUIRED' | 'PRICE_TIER_VALIDATION_FAILED'
    >,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super({
      statusCode: HttpStatus.CONFLICT,
      code,
      message,
      ...(details ?? {}),
    });
  }
}

export function pricebookConflict(
  code: Exclude<
    PricebookMutationErrorCode,
    'DRAFT_REVISION_REQUIRED' | 'PRICE_TIER_VALIDATION_FAILED'
  >,
  message: string,
  details?: Record<string, unknown>,
) {
  return new PricebookConflictException(code, message, details);
}

export function draftRevisionRequired() {
  return new PricebookMutationHttpException(
    HttpStatus.PRECONDITION_REQUIRED,
    'DRAFT_REVISION_REQUIRED',
    'An explicit lockVersion is required for every draft mutation.',
  );
}

export function tierValidationFailed(errors: string[]) {
  return new PricebookMutationHttpException(
    HttpStatus.BAD_REQUEST,
    'PRICE_TIER_VALIDATION_FAILED',
    'Invalid price tiers.',
    { errors },
  );
}

export function pricebookMutationOutcomeUnknown(message?: string) {
  return new PricebookMutationHttpException(
    HttpStatus.SERVICE_UNAVAILABLE,
    'PRICEBOOK_MUTATION_OUTCOME_UNKNOWN',
    message ??
      'The price-book mutation commit outcome could not be confirmed. Retry with the same idempotency contract after reloading.',
  );
}

export function isPricebookConnectionSafetyError(error: unknown): boolean {
  const candidate = error as { code?: string; message?: string };
  const code = candidate?.code ?? '';
  const message = candidate?.message?.toLowerCase() ?? '';
  return (
    code === 'ECONNRESET' ||
    code === 'ECONNREFUSED' ||
    code === '57P01' ||
    code === '08006' ||
    code === '08003' ||
    message.includes('connection terminated') ||
    message.includes('econnreset') ||
    message.includes('socket hang up') ||
    message.includes('client has encountered a connection error')
  );
}

export function postgresErrorCode(error: unknown): string | undefined {
  const candidate = error as {
    code?: string;
    meta?: { code?: string };
    cause?: { code?: string };
  };
  return candidate?.code ?? candidate?.meta?.code ?? candidate?.cause?.code;
}

export function isRetryablePricebookError(error: unknown): boolean {
  const code = postgresErrorCode(error);
  return code === '40001' || code === '40P01' || code === 'P2034';
}

export function isDeferredIntegrityPricebookError(error: unknown): boolean {
  const code = postgresErrorCode(error);
  return code === '23503' || code === '23505' || code === '23506' || code === '23P01' || code === '23514';
}

export function isPricebookDeadlineError(error: unknown): boolean {
  const candidate = error as {
    code?: string;
    message?: string;
    cause?: { code?: string };
  };
  const code = candidate?.code ?? candidate?.cause?.code;
  const message = candidate?.message?.toLowerCase() ?? '';
  return (
    code === '55P03' ||
    code === '57014' ||
    message.includes('query read timeout') ||
    message.includes('statement timeout')
  );
}

export function translatePricebookDatabaseError(error: unknown): never {
  if (error instanceof HttpException) {
    throw error;
  }

  const candidate = error as { code?: string; constraint?: string; message?: string };
  if (candidate?.code === '23506') {
    throw pricebookConflict(
      'PUBLISHED_PRICE_INTEGRITY_VIOLATION',
      'The database rejected a commercial mutation of published price history.',
    );
  }
  if (candidate?.code === '23505' || candidate?.code === 'P2002') {
    throw pricebookConflict(
      'VERSION_NUMBER_CONFLICT',
      'The price version number was allocated concurrently. Refresh and retry explicitly.',
    );
  }

  throw error;
}
