import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PROSPECT_DTO_LIMITS } from './prospect-dto.constants';
import { trimEmptyToUndefined } from './prospect-dto.transforms';
import { Transform } from 'class-transformer';

/** GET /admin/prospects/import/batches — cursor pagination per PRS API contract. */
export class ListImportBatchesQueryDto {
  @IsOptional()
  @Transform(trimEmptyToUndefined)
  @IsString()
  @MaxLength(128)
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PROSPECT_DTO_LIMITS.listLimitMax)
  limit?: number;
}