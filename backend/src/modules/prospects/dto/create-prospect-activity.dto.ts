import { ProspectActivityType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsDate, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { trimString } from './prospect-dto.transforms';

/** POST /admin/prospects/:prospectId/activities */
export class CreateProspectActivityDto {
  @IsEnum(ProspectActivityType)
  activityType!: ProspectActivityType;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(trimString)
  summary?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  @Transform(trimString)
  body?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  occurredAt?: Date;
}