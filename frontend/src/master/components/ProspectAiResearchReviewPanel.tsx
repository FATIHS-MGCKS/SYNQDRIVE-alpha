import { useCallback, useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { DataCard } from '../../components/patterns';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../lib/api';
import type {
  ProspectAiResearchApplyPreviewDto,
  ProspectAiResearchJobDetailDto,
} from '../../lib/prospects.types';

export interface ProspectAiResearchReviewPanelProps {
  prospectId: string;
  onApplied?: () => void;
}

export function ProspectAiResearchReviewPanel({
  prospectId,
  onApplied,
}: ProspectAiResearchReviewPanelProps) {
  const { t } = useLanguage();
  const [job, setJob] = useState<ProspectAiResearchJobDetailDto | null>(null);
  const [preview, setPreview] = useState<ProspectAiResearchApplyPreviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const list = await api.prospects.listAiResearchReviewJobs(prospectId);
    if (!list.ok) {
      if (list.status === 403) setHidden(true);
      setJob(null);
      setLoading(false);
      return;
    }
    const first = list.data?.[0];
    if (!first) {
      setJob(null);
      setLoading(false);
      return;
    }
    const detail = await api.prospects.getAiResearchJob(first.id);
    if (!detail.ok) {
      setJob(null);
      setLoading(false);
      return;
    }
    const jobDetail = detail.data ?? null;
    if (!jobDetail) {
      setJob(null);
      setLoading(false);
      return;
    }
    setJob(jobDetail);
    setPreview(null);
    setLoading(false);
  }, [prospectId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (hidden || loading || !job?.proposal) return null;

  const runPreview = async () => {
    setBusy(true);
    const result = await api.prospects.previewAiResearchApply(job.id);
    setBusy(false);
    if (!result.ok) {
      toast.error(t('master.prospects.aiResearch.previewError'));
      return;
    }
    const previewDto = result.data ?? null;
    if (!previewDto) {
      toast.error(t('master.prospects.aiResearch.previewError'));
      return;
    }
    setPreview(previewDto);
  };

  const runConfirm = async () => {
    let activePreview = preview;
    if (!activePreview) {
      setBusy(true);
      const result = await api.prospects.previewAiResearchApply(job.id);
      setBusy(false);
      if (!result.ok) {
        toast.error(t('master.prospects.aiResearch.previewError'));
        return;
      }
      activePreview = result.data ?? null;
      if (activePreview) {
        setPreview(activePreview);
      }
    }
    if (!activePreview) {
      toast.error(t('master.prospects.aiResearch.previewError'));
      return;
    }
    if (activePreview.readyCount === 0) {
      toast.error(t('master.prospects.aiResearch.nothingToApply'));
      return;
    }
    setBusy(true);
    const idempotencyKey =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `prs-ai-apply-${Date.now()}`;
    const result = await api.prospects.confirmAiResearchApply(
      job.id,
      {
        previewId: activePreview.previewId,
        revisionToken: activePreview.revisionToken,
        jobId: job.id,
        lockVersion: activePreview.lockVersion,
      },
      idempotencyKey,
    );
    setBusy(false);
    if (!result.ok) {
      toast.error(t('master.prospects.aiResearch.confirmError'));
      return;
    }
    toast.success(
      job.flow === 'G'
        ? t('master.prospects.aiResearch.confirmLogSuccess')
        : t('master.prospects.aiResearch.confirmSuccess'),
    );
    onApplied?.();
    void load();
  };

  const runReject = async () => {
    setBusy(true);
    const result = await api.prospects.rejectAiResearchJob(job.id);
    setBusy(false);
    if (!result.ok) {
      toast.error(t('master.prospects.aiResearch.rejectError'));
      return;
    }
    toast.message(t('master.prospects.aiResearch.rejectSuccess'));
    void load();
  };

  const isOutreachDraft = job.flow === 'G' && job.proposal.outreachDraft;
  const outreach = preview?.outreachDraft ?? job.proposal.outreachDraft;

  const rows = isOutreachDraft
    ? []
    : (preview?.fields ??
      job.proposal.fieldProposals.map((fp) => ({
        ...fp,
        currentValue: null as string | null,
        status: 'ready' as const,
      })));

  return (
    <DataCard
      title={
        isOutreachDraft
          ? t('master.prospects.aiResearch.outreachDraftTitle')
          : t('master.prospects.aiResearch.sectionTitle')
      }
      description={t('master.prospects.aiResearch.sectionDescription')}
    >
      <div className="space-y-3 text-sm">
        <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-3">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--brand)]" />
          <div>
            <p className="font-medium">{job.proposal.summary}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('master.prospects.aiResearch.flowLabel', { flow: job.flow })}
            </p>
          </div>
        </div>

        {isOutreachDraft && outreach && (
          <div className="space-y-2 rounded-lg border border-border px-3 py-3">
            {outreach.subject?.trim() && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('master.prospects.aiResearch.subjectLabel')}
                </p>
                <p className="mt-1 font-medium">{outreach.subject}</p>
              </div>
            )}
            <p className="whitespace-pre-wrap text-sm">{outreach.body}</p>
            {outreach.disclaimer?.trim() && (
              <p className="text-xs text-muted-foreground">
                {t('master.prospects.aiResearch.disclaimerLabel')}: {outreach.disclaimer}
              </p>
            )}
          </div>
        )}

        {rows.map((row) => (
          <div key={row.fieldKey} className="rounded-lg border border-border px-3 py-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {row.fieldKey}
            </h4>
            <p className="mt-1 font-medium">{row.proposedValue}</p>
            {'status' in row && row.status === 'blocked' && row.issueMessage && (
              <p className="mt-1 text-xs text-destructive">{row.issueMessage}</p>
            )}
            {'status' in row && row.status === 'ready' && row.currentValue != null && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t('master.prospects.aiResearch.wasValue', { value: row.currentValue })}
              </p>
            )}
          </div>
        ))}

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void runPreview()}
            className="rounded-xl border border-border px-4 py-2 text-sm font-semibold"
          >
            {t('master.prospects.aiResearch.preview')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runConfirm()}
            className="rounded-xl bg-[color:var(--brand)] px-4 py-2 text-sm font-semibold text-white"
          >
            {isOutreachDraft
              ? t('master.prospects.aiResearch.confirmLogActivity')
              : t('master.prospects.aiResearch.confirmApply')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runReject()}
            className="rounded-xl border border-destructive/40 px-4 py-2 text-sm font-semibold text-destructive"
          >
            {t('master.prospects.aiResearch.reject')}
          </button>
        </div>
      </div>
    </DataCard>
  );
}