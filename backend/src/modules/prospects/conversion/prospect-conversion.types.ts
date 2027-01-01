import type { OrganizationDuplicateCheckResult } from '@modules/organizations/organizations-duplicate-check.types';
import type { ProspectConversionRoute } from '@prisma/client';

export type ProspectConversionSagaStep =
  | 'initiate'
  | 'duplicate_check'
  | 'branch'
  | 'field_mapping';

export type ProspectConversionBlockedReason =
  | 'MATCH_AMBIGUOUS'
  | 'PREFETCH_TRUNCATED'
  | 'CONVERSION_IN_FLIGHT'
  | 'DUPLICATE_CHECK_FAILED';

export type ProspectConversionRouteDecision =
  | {
      route: typeof ProspectConversionRoute.LINK_EXISTING;
      organizationId: string;
      duplicate: OrganizationDuplicateCheckResult;
    }
  | {
      route: typeof ProspectConversionRoute.CREATE_NEW;
      duplicate: OrganizationDuplicateCheckResult;
      lockSeed: string;
    }
  | {
      route: typeof ProspectConversionRoute.BLOCKED_MANUAL;
      reason: ProspectConversionBlockedReason;
      duplicate: OrganizationDuplicateCheckResult;
      errorCode: string;
    };

export type ProspectConversionFieldMapResult = {
  organizationCreatePayload: Record<string, unknown>;
  duplicateCheckInput: Record<string, unknown>;
};