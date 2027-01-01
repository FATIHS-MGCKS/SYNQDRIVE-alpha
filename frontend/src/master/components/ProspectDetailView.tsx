import {
  ArrowLeft,
  Building2,
  Globe,
  Mail,
  MapPin,
  Phone,
  User,
} from 'lucide-react';
import {
  DataCard,
  PriorityBadge,
  StatusChip,
  prospectStatusTone,
} from '../../components/patterns';
import { useLanguage } from '../../i18n/LanguageContext';
import type { ProspectDetailDto } from '../../lib/prospects.types';
import {
  formatProspectBusinessType,
  formatProspectPriority,
  formatProspectStatus,
} from '../../lib/prospects.types';
import {
  prospectBusinessTypeTranslationKey,
  prospectPriorityTranslationKey,
  prospectStatusTranslationKey,
} from '../../lib/prospects-i18n';
import { MasterPageHeader } from '../shell';
import { MasterErrorState, MasterLoadingState } from '../shell/MasterPageStates';
import { ProspectAiResearchReviewPanel } from './ProspectAiResearchReviewPanel';
import { ProspectOutreachDraftRequestPanel } from './ProspectOutreachDraftRequestPanel';

export type ProspectDetailLoadPhase =
  | 'loading'
  | 'ready'
  | 'not-found'
  | 'unauthorized'
  | 'error';

export interface ProspectDetailViewProps {
  phase: ProspectDetailLoadPhase;
  detail: ProspectDetailDto | null;
  errorMessage?: string;
  onBack: () => void;
  onRetry: () => void;
  onDetailRefresh?: () => void;
}

function formatLocation(detail: ProspectDetailDto, emptyLabel: string): string {
  const parts = [detail.city, detail.country].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : emptyLabel;
}

export function ProspectDetailView({
  phase,
  detail,
  errorMessage,
  onBack,
  onRetry,
  onDetailRefresh,
}: ProspectDetailViewProps) {
  const { t } = useLanguage();

  const statusToneLabel = detail ? formatProspectStatus(detail.status) : '';
  const priorityToneLabel = detail ? formatProspectPriority(detail.priority) : '';
  const emptyValue = t('master.prospects.common.emptyValue');

  return (
  <>
      <MasterPageHeader
        title={detail?.companyName ?? t('master.prospects.detail.title')}
        icon={<Building2 className="h-4 w-4" />}
        actions={
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('master.prospects.detail.backToList')}
          </button>
        }
      />

      {phase === 'loading' && <MasterLoadingState variant="card" className="h-64" />}

      {phase === 'unauthorized' && (
        <MasterErrorState
          title={t('master.prospects.detail.unauthorizedTitle')}
          error={errorMessage}
          onRetry={onRetry}
        />
      )}

      {phase === 'not-found' && (
        <MasterErrorState
          title={t('master.prospects.detail.notFoundTitle')}
          error={t('master.prospects.detail.notFoundDescription')}
          onRetry={onBack}
        />
      )}

      {phase === 'error' && (
        <MasterErrorState
          title={t('master.prospects.detail.loadError')}
          error={errorMessage}
          onRetry={onRetry}
        />
      )}

      {phase === 'ready' && detail && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip tone={prospectStatusTone(statusToneLabel)} className="!text-[11px]">
              {t(prospectStatusTranslationKey(detail.status))}
            </StatusChip>
            <PriorityBadge
              priority={priorityToneLabel}
              label={t(prospectPriorityTranslationKey(detail.priority))}
              className="!text-[11px]"
            />
            <span className="text-xs text-muted-foreground">
              {t(prospectBusinessTypeTranslationKey(detail.businessType))}
            </span>
          </div>

          <DataCard title={t('master.prospects.detail.sectionContact')}>
            <div className="space-y-3 text-sm">
              {detail.contactName && (
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span>{detail.contactName}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{detail.email || emptyValue}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{detail.phone || emptyValue}</span>
              </div>
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
                {detail.website ? (
                  <a
                    href={
                      detail.website.startsWith('http')
                        ? detail.website
                        : `https://${detail.website}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[color:var(--brand)] underline-offset-2 hover:underline"
                  >
                    {detail.website}
                  </a>
                ) : (
                  <span>{emptyValue}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{formatLocation(detail, emptyValue)}</span>
              </div>
            </div>
          </DataCard>

          <DataCard title={t('master.prospects.detail.sectionProfile')}>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('master.prospects.detail.fleetEstimate')}
                </dt>
                <dd className="mt-1 font-medium">
                  {detail.fleetSizeEstimate != null ? detail.fleetSizeEstimate : emptyValue}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('master.prospects.detail.recordId')}
                </dt>
                <dd className="mt-1 font-mono text-xs text-muted-foreground">{detail.id}</dd>
              </div>
            </dl>
            {detail.notes?.trim() && (
              <p className="mt-4 whitespace-pre-wrap rounded-lg border border-border bg-muted/40 p-3 text-sm">
                {detail.notes}
              </p>
            )}
          </DataCard>

          <ProspectOutreachDraftRequestPanel
            prospectId={detail.id}
            onRequested={onDetailRefresh}
          />

          <ProspectAiResearchReviewPanel
            prospectId={detail.id}
            onApplied={onDetailRefresh}
          />
        </div>
      )}
    </>
  );
}