import { IsArray, IsISO8601, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class FreeLicenseGrantDto {
  @IsArray()
  @IsString({ each: true })
  productKeys!: string[];

  @IsString()
  @MinLength(8)
  justification!: string;

  @IsOptional()
  @IsISO8601()
  validFrom?: string;

  @IsOptional()
  @IsISO8601()
  validTo?: string | null;

  /** Required when `validTo` is omitted (indefinite grant — Owner approval path). */
  @IsOptional()
  @IsString()
  @MinLength(4)
  ownerApprovalReference?: string | null;
}

export class FreeLicenseRevokeDto {
  @IsString()
  @MinLength(8)
  reason!: string;
}

export class FreeLicenseGrantIdParamDto {
  @IsUUID()
  grantId!: string;
}