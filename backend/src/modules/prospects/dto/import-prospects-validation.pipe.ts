import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PROSPECTS_VALIDATION_PIPE_OPTIONS } from './prospect-dto.constants';
import { ImportProspectRowDto } from './import-prospect-row.dto';
import { PROSPECT_DTO_LIMITS } from './prospect-dto.constants';

/**
 * Validates `ImportProspectRowDto[]` for legacy import endpoint (array body).
 * Wired on POST /admin/prospects/import in PRS-U-P3-004.
 */
@Injectable()
export class ImportProspectsValidationPipe implements PipeTransform {
  async transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'body') return value;
    if (!Array.isArray(value)) {
      throw new BadRequestException('Import body must be a JSON array of prospect rows');
    }
    if (value.length === 0) {
      throw new BadRequestException('Import body must contain at least one row');
    }
    if (value.length > PROSPECT_DTO_LIMITS.importBatchMaxRows) {
      throw new BadRequestException(
        `Import batch exceeds max ${PROSPECT_DTO_LIMITS.importBatchMaxRows} rows`,
      );
    }
    const opts = PROSPECTS_VALIDATION_PIPE_OPTIONS;
    const rows: ImportProspectRowDto[] = [];
    for (let i = 0; i < value.length; i++) {
      const dto = plainToInstance(ImportProspectRowDto, value[i]);
      const errors = await validate(dto, {
        whitelist: opts.whitelist,
        forbidNonWhitelisted: opts.forbidNonWhitelisted,
      });
      if (errors.length > 0) {
        throw new BadRequestException({
          message: `Import row ${i} failed validation`,
          errors: errors.map((e) => ({ property: e.property, constraints: e.constraints })),
        });
      }
      rows.push(dto);
    }
    return rows;
  }
}