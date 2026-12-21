import { useEffect, useId, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../lib/api';
import type { PdiVehicleInstallSearchRowDto } from '../../lib/physical-device-inventory.types';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '../../components/ui/command';
import { useDebouncedValue } from '../security-access/useDebouncedValue';

const MIN_QUERY_LENGTH = 2;

export interface PdiVehicleInstallTypeaheadProps {
  value: string;
  selectedLabel?: string;
  onSelect: (vehicleId: string, displayLabel: string) => void;
  organizationId?: string | null;
  disabled?: boolean;
  id?: string;
}

export function PdiVehicleInstallTypeahead({
  value,
  selectedLabel,
  onSelect,
  organizationId,
  disabled,
  id: idProp,
}: PdiVehicleInstallTypeaheadProps) {
  const { t } = useLanguage();
  const reactId = useId();
  const controlId = idProp ?? reactId;
  const [query, setQuery] = useState(selectedLabel ?? '');
  const debouncedQuery = useDebouncedValue(query.trim(), 300);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [rows, setRows] = useState<PdiVehicleInstallSearchRowDto[]>([]);

  useEffect(() => {
    if (selectedLabel && !query) {
      setQuery(selectedLabel);
    }
  }, [selectedLabel, query]);

  useEffect(() => {
    if (disabled) return;
    if (debouncedQuery.length < MIN_QUERY_LENGTH) {
      setRows([]);
      setError(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(false);
    void api.admin.physicalDeviceInventory
      .vehicleInstallSearch({
        q: debouncedQuery,
        limit: 20,
        organizationId: organizationId ?? undefined,
      })
      .then((res) => {
        if (!cancelled) setRows(res.data);
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setRows([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, disabled, organizationId]);

  return (
    <Command className="rounded-lg border border-border/60 bg-background" shouldFilter={false}>
      <CommandInput
        id={controlId}
        value={query}
        onValueChange={setQuery}
        disabled={disabled}
        placeholder={t('master.physicalDeviceInventory.vehicleSearch.placeholder')}
        aria-label={t('master.physicalDeviceInventory.vehicleSearch.placeholder')}
      />
      <CommandList className="max-h-48">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-3 py-4 text-[12px] text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            {t('master.physicalDeviceInventory.vehicleSearch.loading')}
          </div>
        ) : error ? (
          <div className="px-3 py-4 text-center text-[12px] text-destructive" role="alert">
            {t('master.physicalDeviceInventory.vehicleSearch.error')}
          </div>
        ) : debouncedQuery.length < MIN_QUERY_LENGTH ? (
          <div className="px-3 py-3 text-[12px] text-muted-foreground">
            {t('master.physicalDeviceInventory.vehicleSearch.hint')}
          </div>
        ) : (
          <>
            <CommandEmpty>{t('master.physicalDeviceInventory.vehicleSearch.empty')}</CommandEmpty>
            <CommandGroup>
              {rows.map((row) => {
                const isSelected = row.vehicleId === value;
                return (
                  <CommandItem
                    key={row.vehicleId}
                    value={row.vehicleId}
                    onSelect={() => {
                      onSelect(row.vehicleId, row.displayLabel);
                      setQuery(row.displayLabel);
                    }}
                    className="flex items-center gap-2"
                  >
                    <span className="min-w-0 flex-1 truncate text-[13px]">{row.displayLabel}</span>
                    {row.organizationName ? (
                      <span className="truncate text-[11px] text-muted-foreground max-w-[40%]">
                        {row.organizationName}
                      </span>
                    ) : null}
                    {isSelected ? (
                      <Check className="h-4 w-4 shrink-0 text-[color:var(--brand)]" aria-hidden />
                    ) : null}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </Command>
  );
}