import { ArrayMinSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';

/** `POST /admin/prospects/ai/research/batch` — flow H batch enrichment (cap enforced in service). */
export class BatchProspectAiResearchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  prospectIds!: string[];
}