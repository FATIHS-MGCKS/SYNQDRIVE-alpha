import { Transform, Type } from 'class-transformer';
import { IsEmail, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class OrganizationDuplicateCheckAddressDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  @Transform(trim)
  street?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Transform(trim)
  postalCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Transform(trim)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  @Transform(trim)
  country?: string;
}

export class OrganizationDuplicateCheckDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  @Transform(trim)
  legalCompanyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(trim)
  companyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(trim)
  websiteUrl?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  @Transform(trim)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  @Transform(trim)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Transform(trim)
  vatId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Transform(trim)
  taxId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  @Transform(trim)
  country?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => OrganizationDuplicateCheckAddressDto)
  address?: OrganizationDuplicateCheckAddressDto;

  @IsOptional()
  @IsUUID()
  excludeOrganizationId?: string;
}