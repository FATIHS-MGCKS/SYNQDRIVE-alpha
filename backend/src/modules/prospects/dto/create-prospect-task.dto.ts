import { Transform, Type } from 'class-transformer';
import { IsDate, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { trimString } from './prospect-dto.transforms';

/** POST /admin/prospects/:prospectId/tasks */
export class CreateProspectTaskDto {
  @IsString()
  @MaxLength(500)
  @Transform(trimString)
  title!: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  dueAt?: Date;

  @IsOptional()
  @IsUUID()
  assigneeUserId?: string;
}