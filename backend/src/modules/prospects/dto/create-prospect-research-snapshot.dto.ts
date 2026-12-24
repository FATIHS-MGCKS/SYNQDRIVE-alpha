import { ProspectResearchAdmissionSource, ProspectResearchSourceTrustTier } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { trimString } from './prospect-dto.transforms';

export const PROSPECT_RESEARCH_SNAPSHOT_DEFAULT_CONTRACT_VERSION = '1.1.0-draft';

export class CreateProspectResearchSourceDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  @Transform(trimString)
  url!: string;

  @IsOptional()
  @IsDateString()
  retrievedAt?: string;

  @IsOptional()
  @IsEnum(ProspectResearchSourceTrustTier)
  trustTier?: ProspectResearchSourceTrustTier;
}

export class CreateProspectResearchSnapshotDto {
  @IsObject()
  rowPayload!: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  @Transform(trimString)
  contractVersion?: string;

  @IsEnum(ProspectResearchAdmissionSource)
  admissionSource!: ProspectResearchAdmissionSource;

  @IsOptional()
  @IsDateString()
  researchedAt?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(32)
  @ValidateNested({ each: true })
  @Type(() => CreateProspectResearchSourceDto)
  sources?: CreateProspectResearchSourceDto[];
}