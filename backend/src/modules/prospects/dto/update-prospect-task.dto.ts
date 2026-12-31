import { ProspectTaskStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsDate, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { trimString } from './prospect-dto.transforms';

/** PATCH /admin/prospects/:prospectId/tasks/:taskId */
export class UpdateProspectTaskDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(trimString)
  title?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  dueAt?: Date | null;

  @IsOptional()
  @IsEnum(ProspectTaskStatus)
  status?: ProspectTaskStatus;

  @IsOptional()
  @IsUUID()
  assigneeUserId?: string | null;
}