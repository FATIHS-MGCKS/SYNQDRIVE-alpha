import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsOptional, IsString, IsUUID, Length, Min } from 'class-validator';

export class ConfirmResearchCsvImportDto {
  @IsUUID()
  previewId!: string;

  @IsString()
  @Length(64, 64)
  revisionToken!: string;

  /** When omitted, all preview-valid rows are eligible for admission. */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  @Min(1, { each: true })
  rowNumbers?: number[];
}