import {
  ArrowRight,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  User,
} from 'lucide-react';
import {
  DetailDrawer,
  PriorityBadge,
  StatusChip,
  prospectStatusTone,
} from '../../components/patterns';
import { useLanguage } from '../../i18n/LanguageContext';
import type { ProspectDetailDto } from '../../lib/prospects.types';
import { formatProspectPriority, formatProspectStatus } from '../../lib/prospects.types';
import {
  prospectBusinessTypeTranslationKey,
  prospectPriorityTranslationKey,
  prospectStatusTranslationKey,
} from '../../lib/prospects-i18n';
import { MasterErrorState, MasterLoadingState } from '../shell/MasterPageStates';
import type { ProspectDetailLoadPhase } from './ProspectDetailView';

function formatLocation(detail: ProspectDetailDto, emptyLabel: string): string {
  const parts = [detail.city, detail.country].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : emptyLabel;
}

function websiteHref(website: string): string {
  return website.startsWith('http') ? website : `https://${website}`;
}

export interface ProspectQuickViewDrawerProps {
  open: boolean;
  phase: ProspectDetailLoadPhase;
  detail: ProspectDetailDto | null;
  errorMessage?: string;
  onClose: () => void;
  onRetry: () => void;
  onOpenFullPage: () => void;
}

export function ProspectQuickViewDrawer({
  open,
  phase,
  detail,
  errorMessage,
  onClose,
  onRetry,
  onOpenFullPage,
}: ProspectQuickViewDrawerProps) {
  const { t } = useLanguage();

  const emptyValue = t('master.prospects.common.emptyValue');
  const statusToneLabel = detail ? formatProspectStatus(detail.status) : '';
  const priorityToneLabel = detail ? formatProspectPriority(detail.priority) : '';
  const businessLabel = detail
    ? t(prospectBusinessTypeTranslationKey(detail.businessType))
    : '';

  return (
    <DetailDrawer
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={detail?.companyName ?? t('master.prospects.detail.title')}
      description={
        detail ? `${businessLabel}${detail.city ? ` · ${detail.city}` : ''}` : undefined
      }
      closeLabel={t('master.prospects.drawer.close')}
      widthClassName="sm:max-w-[480px]"
      status={
        phase === 'ready' && detail ? (
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip tone={prospectStatusTone(statusToneLabel)} className="!text-[11px]">
              {t(prospectStatusTranslationKey(detail.status))}
            </StatusChip>
            <PriorityBadge
              priority={priorityToneLabel}
              label={t(prospectPriorityTranslationKey(detail.priority))}
              className="!text-[11px]"
            />
          </div>
        ) : undefined
      }
      footer={
        phase === 'ready' && detail ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenFullPage}
              className="sq-cta flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
            >
              <ArrowRight className="h-3 w-3" />
              {t('master.prospects.drawer.openFullDetail')}
            </button>
            <button
              type="button"
              onClick={onRetry}
              className="sq-press flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold"
            >
              <RefreshCw className="h-3 w-3" />
              {t('master.prospects.drawer.refresh')}
            </button>
            {detail.website?.trim() ? (
              <a
                href={websiteHref(detail.website.trim())}
                target="_blank"
                rel="noopener noreferrer"
                className="sq-press flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold"
              >
                <ExternalLink className="h-3 w-3" />
                {t('master.prospects.drawer.openWebsite')}
              </a>
            ) : null}
          </div>
        ) : phase !== 'loading' ? (
          <button
            type="button"
            onClick={onRetry}
            className="sq-press rounded-xl border border-border px-3 py-2 text-xs font-semibold"
          >
            {t('master.prospects.drawer.refresh')}
          </button>
        ) : undefined
      }
    >
      {phase === 'loading' && <MasterLoadingState variant="card" className="min-h-[12rem]" />}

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
          onRetry={onClose}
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
          <div className={`space-y-2.5 rounded-lg border border-border bg-muted/50 p-4`}>
            {detail.contactName ? (
              <div className="flex items-center gap-2">
                <User className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-sm text-foreground">{detail.contactName}</span>
              </div>
            ) : null}
            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-sm text-foreground">{detail.email || emptyValue}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-sm text-foreground">{detail.phone || emptyValue}</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              {detail.website?.trim() ? (
                <a
                  href={websiteHref(detail.website.trim())}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[color:var(--brand)] hover:underline"
                >
                  {detail.website}
                </a>
              ) : (
                <span className="text-sm text-foreground">{emptyValue}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-sm text-foreground">{formatLocation(detail, emptyValue)}</span>
            </div>
          </div>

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

          {detail.notes?.trim() ? (
            <p className="whitespace-pre-wrap rounded-lg border border-border bg-muted/40 p-3 text-sm">
              {detail.notes}
            </p>
          ) : null}
        </div>
      )}
    </DetailDrawer>
  );
}