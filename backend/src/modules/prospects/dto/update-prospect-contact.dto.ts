import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PROSPECT_DTO_LIMITS } from './prospect-dto.constants';
import { trimString } from './prospect-dto.transforms';

/** PATCH /admin/prospects/:prospectId/contacts/:contactId */
export class UpdateProspectContactDto {
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.contactNameMax)
  @Transform(trimString)
  contactName?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(PROSPECT_DTO_LIMITS.emailMax)
  @Transform(trimString)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.phoneMax)
  @Transform(trimString)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PROSPECT_DTO_LIMITS.roleLabelMax)
  @Transform(trimString)
  roleLabel?: string;
}