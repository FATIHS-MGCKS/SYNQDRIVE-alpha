import { ProspectGeocodeSource } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PROSPECT_DTO_LIMITS } from './prospect-dto.constants';
import { trimString } from './prospect-dto.transforms';

/** POST /admin/prospects/:prospectId/locations */
export class CreateProspectLocationDto {
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.streetMax)
  @Transform(trimString)
  street?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.postalCodeMax)
  @Transform(trimString)
  postalCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.cityMax)
  @Transform(trimString)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.stateRegionMax)
  @Transform(trimString)
  stateRegion?: string;

  @IsOptional()
  @IsString()
  @Length(2, 2)
  @Transform(trimString)
  country?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @IsEnum(ProspectGeocodeSource)
  geocodeSource?: ProspectGeocodeSource;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.geocodeAccuracyMax)
  @Transform(trimString)
  geocodeAccuracy?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.unlocatedReasonMax)
  @Transform(trimString)
  unlocatedReason?: string;
}