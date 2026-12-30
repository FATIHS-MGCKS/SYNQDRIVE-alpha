import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator';

export class PreviewProspectAiResearchApplyDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  fieldKeys?: string[];
}