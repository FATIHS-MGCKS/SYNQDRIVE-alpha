import { IsIn } from 'class-validator';
import {
  PRS_AI_OUTREACH_CHANNELS,
  PRS_AI_OUTREACH_TEMPLATE_KEYS,
  type PrsAiOutreachChannel,
  type PrsAiOutreachTemplateKey,
} from '../ai-research/prospect-ai-research.constants';

/** `POST /admin/prospects/:id/ai/research` — flow G assisted outreach draft (no send). */
export class StartProspectAiOutreachDraftDto {
  @IsIn(['G'])
  flow!: 'G';

  @IsIn(PRS_AI_OUTREACH_CHANNELS)
  channel!: PrsAiOutreachChannel;

  @IsIn(PRS_AI_OUTREACH_TEMPLATE_KEYS)
  templateKey!: PrsAiOutreachTemplateKey;
}