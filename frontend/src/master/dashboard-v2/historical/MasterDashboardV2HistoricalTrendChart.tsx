import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useLanguage } from '../../../i18n/LanguageContext';
import type { MasterDashboardV2HistoricalChartPoint } from './master-dashboard-v2-historical.types';

type Props = {
  points: MasterDashboardV2HistoricalChartPoint[];
  testId: string;
  valueLabel: string;
};

export function MasterDashboardV2HistoricalTrendChart({ points, testId, valueLabel }: Props) {
  const { t } = useLanguage();
  const chartData = useMemo(
    () =>
      points.map((p) => ({
        ...p,
        y: p.value,
      })),
    [points],
  );
  const plotted = points.filter((p) => p.value != null);

  if (plotted.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid={`${testId}-empty`}>
        {t('master.dashboard.v2.historical.chart.empty')}
      </p>
    );
  }

  return (
    <div className="h-56 w-full min-w-0" data-testid={testId} role="img" aria-label={valueLabel}>
      <div className="h-full w-full" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 11 }} width={48} tickFormatter={(v) => String(v)} />
          <Tooltip
            formatter={(value) => {
              const n = typeof value === 'number' ? value : Number(value);
              return [Number.isFinite(n) ? n : '—', valueLabel];
            }}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''}
            contentStyle={{ fontSize: 12 }}
          />
          <Line
            type="monotone"
            dataKey="y"
            stroke="hsl(var(--chart-1))"
            strokeWidth={2}
            dot={{ r: 3 }}
            connectNulls={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      </div>
    </div>
  );
}