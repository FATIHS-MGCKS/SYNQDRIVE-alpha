import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Wifi } from 'lucide-react';
import { StatusChip } from '../../components/patterns';
import { Button } from '../../components/ui/button';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations/en';
import { api } from '../../lib/api';
import { HighMobilityDataView } from '../components/HighMobilityDataView';
import { HighMobilityCompatibilityView } from '../components/HighMobilityCompatibilityView';
import { buildHmTechnicalEnvironmentView } from './hm-technical-environment.presentation';
import { relativeAgeLabel } from './connectivity-diagnostic.presentation';

type HmHubPanel = 'fleet' | 'compatibility' | 'diagnostics';

interface ConnectedVehiclesHmSubviewProps {
  isDarkMode: boolean;
  initialPanel?: HmHubPanel;
}

export function ConnectedVehiclesHmSubview({
  isDarkMode,
  initialPanel = 'fleet',
}: ConnectedVehiclesHmSubviewProps) {
  const { t } = useLanguage();
  const [panel, setPanel] = useState<HmHubPanel>(initialPanel);
  const [envLoading, setEnvLoading] = useState(true);
  const [envView, setEnvView] = useState(
    () => buildHmTechnicalEnvironmentView(null),
  );

  const loadEnv = useCallback(async () => {
    setEnvLoading(true);
    try {
      const status = await api.highMobility.getConsumerStatus();
      setEnvView(buildHmTechnicalEnvironmentView(status));
    } catch {
      setEnvView(null);
    } finally {
      setEnvLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEnv();
  }, [loadEnv]);

  const panels: { id: HmHubPanel; label: string }[] = [
    { id: 'fleet', label: t('master.cv.hub.hm.tab.fleet') },
    { id: 'compatibility', label: t('master.cv.hub.hm.tab.compatibility') },
    { id: 'diagnostics', label: t('master.cv.hub.hm.tab.diagnostics') },
  ];

  return (
    <div className="space-y-5" data-testid="cv-hm-subview">
      <p className="text-sm text-muted-foreground">{t('master.cv.hub.hm.description')}</p>

      <HmTechnicalEnvironmentPanel
        envLoading={envLoading}
        envView={envView}
        onRefresh={() => void loadEnv()}
        t={t}
      />

      <div className="sq-tab-bar flex flex-wrap gap-1 p-1 rounded-md w-fit" role="tablist">
        {panels.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={panel === item.id}
            className={panel === item.id ? 'sq-tab-active px-4 py-2 rounded-xl text-sm font-semibold' : 'sq-tab px-4 py-2 rounded-xl text-sm font-semibold text-muted-foreground'}
            onClick={() => setPanel(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {panel === 'fleet' ? (
        <HighMobilityDataView embedInVehiclesHub panel="fleet" />
      ) : null}
      {panel === 'compatibility' ? (
        <HighMobilityCompatibilityView isDarkMode={isDarkMode} />
      ) : null}
      {panel === 'diagnostics' ? (
        <HighMobilityDataView embedInVehiclesHub panel="diagnostics" />
      ) : null}
    </div>
  );
}

function HmTechnicalEnvironmentPanel({
  envLoading,
  envView,
  onRefresh,
  t,
}: {
  envLoading: boolean;
  envView: ReturnType<typeof buildHmTechnicalEnvironmentView>;
  onRefresh: () => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}) {
  return (
    <div className="surface-premium border border-border p-4 space-y-3" data-testid="cv-hm-technical-env">
      <div className="flex items-center gap-2">
        <Wifi className="h-4 w-4 text-muted-foreground" aria-hidden />
        <h3 className="text-sm font-semibold">{t('master.cv.hub.hm.technicalEnv.title')}</h3>
        {envView ? <StatusChip tone="info" dot>{envView.connectionState}</StatusChip> : null}
        <Button type="button" variant="ghost" size="icon" className="ml-auto" onClick={onRefresh}>
          <RefreshCw className="h-4 w-4" aria-hidden />
          <span className="sr-only">{t('master.cv.overview.unavailableTitle')}</span>
        </Button>
      </div>
      {envLoading ? (
        <div className="flex justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : envView ? (
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <dt className="text-muted-foreground">{t('master.cv.hub.hm.technicalEnv.environment')}</dt>
            <dd className="font-mono font-medium mt-0.5">{envView.environment}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('master.cv.hub.hm.technicalEnv.mqttEnabled')}</dt>
            <dd className="mt-0.5">{envView.mqttEnabledLabel}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('master.cv.hub.hm.technicalEnv.certConfigured')}</dt>
            <dd className="mt-0.5">{envView.certConfiguredLabel}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('master.cv.hub.hm.technicalEnv.lastMessage')}</dt>
            <dd className="mt-0.5">
              {envView.lastMessageAt
                ? relativeAgeLabel(
                    Date.now() - new Date(envView.lastMessageAt).getTime(),
                  )
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('master.cv.hub.hm.technicalEnv.applicationId')}</dt>
            <dd className="font-mono mt-0.5">{envView.applicationIdRedacted}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('master.cv.hub.hm.technicalEnv.consumerGroup')}</dt>
            <dd className="font-mono mt-0.5">{envView.consumerGroupRedacted}</dd>
          </div>
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">—</p>
      )}
      <p className="text-[11px] text-muted-foreground">{t('master.cv.hub.hm.technicalEnv.redactedHint')}</p>
      {envView?.lastErrorMessage ? (
        <p className="text-xs sq-tone-critical px-3 py-2 rounded-lg">{envView.lastErrorMessage}</p>
      ) : null}
    </div>
  );
}