import { useState } from 'react';
import { Mail } from 'lucide-react';
import { toast } from 'sonner';
import { DataCard } from '../../components/patterns';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../lib/api';
import type {
  ProspectAiOutreachChannel,
  ProspectAiOutreachTemplateKey,
} from '../../lib/prospects.types';

const CHANNELS: ProspectAiOutreachChannel[] = ['email', 'phone_script', 'linkedin'];
const TEMPLATES: ProspectAiOutreachTemplateKey[] = [
  'intro',
  'follow_up',
  'meeting_request',
  'value_proposition',
];

export interface ProspectOutreachDraftRequestPanelProps {
  prospectId: string;
  onRequested?: () => void;
}

export function ProspectOutreachDraftRequestPanel({
  prospectId,
  onRequested,
}: ProspectOutreachDraftRequestPanelProps) {
  const { t } = useLanguage();
  const [channel, setChannel] = useState<ProspectAiOutreachChannel>('email');
  const [templateKey, setTemplateKey] =
    useState<ProspectAiOutreachTemplateKey>('intro');
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);

  const requestDraft = async () => {
    setBusy(true);
    const result = await api.prospects.startAiOutreachDraft(prospectId, {
      flow: 'G',
      channel,
      templateKey,
    });
    setBusy(false);
    if (!result.ok) {
      if (result.status === 403) setHidden(true);
      toast.error(t('master.prospects.outreachDraft.requestError'));
      return;
    }
    toast.success(t('master.prospects.outreachDraft.requestSuccess'));
    onRequested?.();
  };

  if (hidden) return null;

  return (
    <DataCard
      title={t('master.prospects.outreachDraft.sectionTitle')}
      description={t('master.prospects.outreachDraft.sectionDescription')}
    >
      <div className="space-y-3 text-sm">
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-muted-foreground">
          {t('master.prospects.outreachDraft.noSendNotice')}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t('master.prospects.outreachDraft.channelLabel')}
            </span>
            <select
              className="w-full rounded-xl border border-border bg-background px-3 py-2"
              value={channel}
              onChange={(e) => setChannel(e.target.value as ProspectAiOutreachChannel)}
            >
              {CHANNELS.map((value) => (
                <option key={value} value={value}>
                  {t(`master.prospects.outreachDraft.channel.${value}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t('master.prospects.outreachDraft.templateLabel')}
            </span>
            <select
              className="w-full rounded-xl border border-border bg-background px-3 py-2"
              value={templateKey}
              onChange={(e) =>
                setTemplateKey(e.target.value as ProspectAiOutreachTemplateKey)
              }
            >
              {TEMPLATES.map((value) => (
                <option key={value} value={value}>
                  {t(`master.prospects.outreachDraft.template.${value}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void requestDraft()}
          className="inline-flex items-center gap-2 rounded-xl bg-[color:var(--brand)] px-4 py-2 text-sm font-semibold text-white"
        >
          <Mail className="h-4 w-4" />
          {t('master.prospects.outreachDraft.requestButton')}
        </button>
      </div>
    </DataCard>
  );
}