import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class MasterSecurityGlobalAccountLifecycleDto {
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  idempotencyKey!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}