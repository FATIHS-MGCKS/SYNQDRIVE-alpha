import { BusinessType, ProspectPriority, ProspectStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PROSPECT_DTO_LIMITS } from './prospect-dto.constants';
import { trimEmptyToUndefined } from './prospect-dto.transforms';

/**
 * GET /admin/prospects — list filters + pagination.
 * Target contract: cursor + limit ([`API_CONTRACT.md`](../../../../architecture/prospects/API_CONTRACT.md)).
 * `page` retained for transitional compatibility until service migrates in PRS-U-P3-004.
 */
export class ListProspectsQueryDto {
  @IsOptional()
  @Transform(trimEmptyToUndefined)
  @IsString()
  @MaxLength(128)
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PROSPECT_DTO_LIMITS.listLimitMax)
  limit?: number;

  @IsOptional()
  @IsEnum(ProspectStatus)
  status?: ProspectStatus;

  @IsOptional()
  @IsEnum(ProspectPriority)
  priority?: ProspectPriority;

  @IsOptional()
  @IsEnum(BusinessType)
  businessType?: BusinessType;

  @IsOptional()
  @Transform(trimEmptyToUndefined)
  @IsString()
  @MaxLength(200)
  search?: string;
}