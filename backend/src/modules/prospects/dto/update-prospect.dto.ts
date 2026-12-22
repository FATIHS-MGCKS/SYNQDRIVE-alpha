import { BusinessType, ProspectPriority, ProspectStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PROSPECT_DTO_LIMITS } from './prospect-dto.constants';
import { trimString } from './prospect-dto.transforms';

/** PATCH /admin/prospects/:id — guarded CRM update (PRS-OD-003 lock version optional). */
export class UpdateProspectDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  lockVersion?: number;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(PROSPECT_DTO_LIMITS.companyNameMax)
  @Transform(trimString)
  companyName?: string;

  @IsOptional()
  @IsEnum(BusinessType)
  businessType?: BusinessType;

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
  @IsEnum(ProspectStatus)
  status?: ProspectStatus;

  @IsOptional()
  @IsEnum(ProspectPriority)
  priority?: ProspectPriority;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.notesMax)
  notes?: string;

  @IsOptional()
  @IsISO8601()
  lastContactedAt?: string;

  @IsOptional()
  @IsUUID()
  assignedToUserId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.internalAcquisitionNotesMax)
  internalAcquisitionNotes?: string;
}