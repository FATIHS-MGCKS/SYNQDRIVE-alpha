import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { findProspectCrmProtectedImportKeys } from './prospect-crm-field-policy';

/** Rejects CRM-protected keys inside research `rowPayload` (PRS-OD-002 / CANONICAL_DATA_MODEL). */
@Injectable()
export class ProspectResearchRowPayloadGuardPipe implements PipeTransform {
  transform(value: unknown) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return value;
    }
    const body = value as { rowPayload?: unknown };
    if (!body.rowPayload || typeof body.rowPayload !== 'object' || Array.isArray(body.rowPayload)) {
      throw new BadRequestException({
        code: 'INVALID_RESEARCH_PAYLOAD',
        message: 'rowPayload must be a JSON object',
      });
    }
    const violations = findProspectCrmProtectedImportKeys(body.rowPayload as Record<string, unknown>);
    if (violations.length > 0) {
      throw new BadRequestException({
        code: 'CRM_FIELD_PROTECTED',
        message: `Research payload cannot set CRM-protected field: ${violations[0].field}`,
        fields: violations.map((v) => v.field),
      });
    }
    return value;
  }
}