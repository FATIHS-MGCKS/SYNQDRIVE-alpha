import { useEffect, useMemo, useState } from 'react';
import { FormDialog } from '../../../components/patterns/app-dialog';
import { Button } from '../../../components/ui/button';
import { useLanguage } from '../../../i18n/LanguageContext';

export interface BillingPublishConfirmOptions {
  allowUnpriced: boolean;
  effectiveFrom: string | null;
}

interface BillingPublishModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Draft effective-from stored on the version (may be null → immediate). */
  draftEffectiveFrom: string | null | undefined;
  hasMissingPrices: boolean;
  onConfirm: (options: BillingPublishConfirmOptions) => void;
  loading?: boolean;
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function datetimeLocalToIso(value: string): string | null {
  if (!value.trim()) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export function BillingPublishModal({
  open,
  onOpenChange,
  draftEffectiveFrom,
  hasMissingPrices,
  onConfirm,
  loading,
}: BillingPublishModalProps) {
  const { t, formattingLocale } = useLanguage();
  const [transitionInput, setTransitionInput] = useState('');
  const [scheduleEnabled, setScheduleEnabled] = useState(false);

  useEffect(() => {
    if (!open) return;
    const hasSchedule = Boolean(draftEffectiveFrom);
    setScheduleEnabled(hasSchedule);
    setTransitionInput(hasSchedule ? toDatetimeLocalValue(draftEffectiveFrom) : '');
  }, [open, draftEffectiveFrom]);

  const transitionLabel = useMemo(() => {
    if (!scheduleEnabled) {
      return t('master.billing.pricing.publish.transitionImmediate');
    }
    const iso = datetimeLocalToIso(transitionInput);
    if (!iso) {
      return t('master.billing.pricing.publish.transitionInvalid');
    }
    return new Intl.DateTimeFormat(formattingLocale, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZoneName: 'short',
    }).format(new Date(iso));
  }, [formattingLocale, scheduleEnabled, t, transitionInput]);

  const resolvedEffectiveFrom = scheduleEnabled ? datetimeLocalToIso(transitionInput) : null;
  const canSubmit = !scheduleEnabled || resolvedEffectiveFrom != null;

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('master.billing.pricing.publish.title')}
      description={t('master.billing.pricing.publish.description', { transitionAt: transitionLabel })}
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            {t('master.billing.pricing.publish.cancel')}
          </Button>
          {hasMissingPrices ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || !canSubmit}
              onClick={() =>
                onConfirm({ allowUnpriced: true, effectiveFrom: resolvedEffectiveFrom })
              }
            >
              {t('master.billing.pricing.publish.confirmUnpriced')}
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            disabled={loading || !canSubmit}
            onClick={() => onConfirm({ allowUnpriced: false, effectiveFrom: resolvedEffectiveFrom })}
          >
            {t('master.billing.pricing.publish.confirm')}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-xs">
        <p className="text-muted-foreground">{t('master.billing.pricing.publish.historicalNote')}</p>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={scheduleEnabled}
            onChange={(event) => setScheduleEnabled(event.target.checked)}
          />
          <span>{t('master.billing.pricing.publish.scheduleLabel')}</span>
        </label>
        {scheduleEnabled ? (
          <label className="block space-y-1">
            <span className="text-muted-foreground">
              {t('master.billing.pricing.publish.transitionAtLabel')}
            </span>
            <input
              type="datetime-local"
              value={transitionInput}
              onChange={(event) => setTransitionInput(event.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-border/70"
            />
          </label>
        ) : null}
        {hasMissingPrices ? (
          <p className="sq-tone-warning rounded-lg px-3 py-2">
            {t('master.billing.pricing.publish.missingPricesWarning')}
          </p>
        ) : null}
      </div>
    </FormDialog>
  );
}