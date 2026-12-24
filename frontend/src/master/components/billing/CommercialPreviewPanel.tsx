import { useLanguage } from '../../../i18n/LanguageContext';
import type { MasterFinancialChangePreviewDto } from '../../types/master-contract.types';
import { formatMoneyCents } from './admin-billing.utils';

interface CommercialPreviewPanelProps {
  financial: MasterFinancialChangePreviewDto | null | undefined;
  className?: string;
}

function formatDeltaCents(value: number | null | undefined): string {
  if (value == null) return '—';
  const formatted = formatMoneyCents(Math.abs(value));
  if (value === 0) return formatted;
  return `${value > 0 ? '+' : '−'}${formatted}`;
}

export function CommercialPreviewPanel({ financial, className }: CommercialPreviewPanelProps) {
  const { t } = useLanguage();

  if (!financial) return null;

  if (!financial.available) {
    return (
      <div
        className={className ?? 'rounded-xl border border-border/70 bg-muted/20 p-4'}
        data-testid="master-commercial-preview-panel"
      >
        <p className="text-[12px] font-semibold text-foreground">
          {t('master.productCommercial.commercialPreview.title')}
        </p>
        <p className="text-[11px] text-muted-foreground mt-2">
          {t('master.productCommercial.commercialPreview.unavailable')}
        </p>
        {financial.warnings.length > 0 ? (
          <ul className="text-[11px] text-muted-foreground list-disc pl-4 mt-2 space-y-1">
            {financial.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }

  const rows = [
    {
      key: 'base',
      label: t('master.productCommercial.commercialPreview.baseAmount'),
      current: financial.current.baseAmountCents,
      proposed: financial.proposed.baseAmountCents,
      delta: financial.delta.baseAmountCents,
    },
    {
      key: 'discount',
      label: t('master.productCommercial.commercialPreview.discountTotal'),
      current: financial.current.totalDiscountCents,
      proposed: financial.proposed.totalDiscountCents,
      delta: financial.delta.totalDiscountCents,
    },
    {
      key: 'net',
      label: t('master.productCommercial.commercialPreview.afterDiscount'),
      current: financial.current.amountAfterDiscountCents,
      proposed: financial.proposed.amountAfterDiscountCents,
      delta: financial.delta.amountAfterDiscountCents,
    },
    {
      key: 'unit',
      label: t('master.productCommercial.commercialPreview.unitPrice'),
      current: financial.current.unitPriceCents,
      proposed: financial.proposed.unitPriceCents,
      delta: financial.delta.unitPriceCents,
    },
  ];

  return (
    <div
      className={className ?? 'rounded-xl border border-border/70 bg-muted/20 p-4 space-y-3'}
      data-testid="master-commercial-preview-panel"
    >
      <div>
        <h4 className="text-[12px] font-semibold text-foreground">
          {t('master.productCommercial.commercialPreview.title')}
        </h4>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          {t('master.productCommercial.commercialPreview.subtitle')}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="pb-2 font-semibold" />
              <th className="pb-2 font-semibold">{t('master.productCommercial.commercialPreview.current')}</th>
              <th className="pb-2 font-semibold">{t('master.productCommercial.commercialPreview.proposed')}</th>
              <th className="pb-2 font-semibold text-right">
                {t('master.productCommercial.commercialPreview.delta')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-t border-border/40">
                <td className="py-2 pr-2 text-muted-foreground">{row.label}</td>
                <td className="py-2 tabular-nums">{formatMoneyCents(row.current)}</td>
                <td className="py-2 tabular-nums">{formatMoneyCents(row.proposed)}</td>
                <td className="py-2 tabular-nums text-right font-medium">{formatDeltaCents(row.delta)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {financial.warnings.length > 0 ? (
        <ul className="text-[11px] text-muted-foreground list-disc pl-4 space-y-1">
          {financial.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}