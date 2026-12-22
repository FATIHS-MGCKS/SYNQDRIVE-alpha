import { BusinessType, ProspectPriority, ProspectStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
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

/** POST /admin/prospects — manual CRM create (platform-global, no organizationId). */
export class CreateProspectDto {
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
  @IsUUID()
  assignedToUserId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.internalAcquisitionNotesMax)
  internalAcquisitionNotes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.externalResearchNamespaceMax)
  @Transform(trimString)
  externalResearchNamespace?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.externalResearchIdMax)
  @Transform(trimString)
  externalResearchId?: string;
}