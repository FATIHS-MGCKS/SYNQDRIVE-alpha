import { ProspectStatus } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class ProspectLifecycleTransitionDto {
  @IsEnum(ProspectStatus)
  toStatus!: ProspectStatus;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  reasonCode?: string;

  /** Requires `MASTER_PROSPECTS_WRITE` in addition to lifecycle permission. */
  @IsOptional()
  @IsBoolean()
  nonLinearOverride?: boolean;
}