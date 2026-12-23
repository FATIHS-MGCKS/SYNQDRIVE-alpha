import {
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import {
  findProspectCrmProtectedImportKeys,
  findProspectForbiddenCrmUpdateKeys,
} from './prospect-crm-field-policy';

/**
 * Secondary guard after class-validator: rejects CRM/system keys that must not be
 * accepted on import-shaped bodies (even if a DTO drifts).
 */
@Injectable()
export class ProspectImportCrmGuardPipe implements PipeTransform {
  transform(value: unknown) {
    if (value === null || value === undefined) return value;
    const rows = Array.isArray(value) ? value : [value];
    for (const row of rows) {
      if (row && typeof row === 'object' && !Array.isArray(row)) {
        const violations = findProspectCrmProtectedImportKeys(row as Record<string, unknown>);
        if (violations.length > 0) {
          throw new BadRequestException({
            code: 'CRM_FIELD_PROTECTED',
            message: `Import cannot set CRM-protected field: ${violations[0].field}`,
            fields: violations.map((v) => v.field),
          });
        }
      }
    }
    return value;
  }
}

/** Rejects system/conversion keys on PATCH bodies (defense in depth with UpdateProspectDto whitelist). */
@Injectable()
export class ProspectUpdateCrmGuardPipe implements PipeTransform {
  transform(value: unknown) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const violations = findProspectForbiddenCrmUpdateKeys(value as Record<string, unknown>);
      if (violations.length > 0) {
        throw new BadRequestException({
          code: 'CRM_FIELD_PROTECTED',
          message: `CRM update cannot set protected field: ${violations[0].field}`,
          fields: violations.map((v) => v.field),
        });
      }
    }
    return value;
  }
}