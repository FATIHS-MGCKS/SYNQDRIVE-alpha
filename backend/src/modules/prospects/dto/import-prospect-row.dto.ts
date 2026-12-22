import { BusinessType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PROSPECT_DTO_LIMITS } from './prospect-dto.constants';
import { trimString } from './prospect-dto.transforms';

/**
 * Legacy flat row for POST /admin/prospects/import (pre–CSV pipeline).
 * CRM-operational fields are intentionally absent — `forbidNonWhitelisted` rejects them.
 */
export class ImportProspectRowDto {
  @IsString()
  @MinLength(1)
  @MaxLength(PROSPECT_DTO_LIMITS.companyNameMax)
  @Transform(trimString)
  companyName!: string;

  @IsEnum(BusinessType)
  businessType!: BusinessType;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.websiteMax)
  @Transform(trimString)
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.phoneMax)
  @Transform(trimString)
  phone?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(PROSPECT_DTO_LIMITS.emailMax)
  @Transform(trimString)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.contactNameMax)
  @Transform(trimString)
  contactName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.cityMax)
  @Transform(trimString)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.countryMax)
  @Transform(trimString)
  country?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  fleetSizeEstimate?: number;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.notesMax)
  notes?: string;
}

export class ImportProspectsBodyDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(PROSPECT_DTO_LIMITS.importBatchMaxRows)
  @ValidateNested({ each: true })
  @Type(() => ImportProspectRowDto)
  rows!: ImportProspectRowDto[];
}