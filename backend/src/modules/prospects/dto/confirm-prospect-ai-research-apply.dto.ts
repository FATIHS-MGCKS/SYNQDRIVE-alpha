import { IsInt, IsString, IsUUID, Min, MinLength } from 'class-validator';

export class ConfirmProspectAiResearchApplyDto {
  @IsUUID()
  previewId!: string;

  @IsString()
  @MinLength(64)
  revisionToken!: string;

  @IsUUID()
  jobId!: string;

  @IsInt()
  @Min(0)
  lockVersion!: number;
}