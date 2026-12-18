import { useLanguage } from '../../i18n/LanguageContext';
import { ConnectedVehiclesListView } from './ConnectedVehiclesListView';
import type { VehicleOperationalRowDto } from './types';

interface ConnectedVehiclesDimoSubviewProps {
  initialFilters?: Record<string, string>;
  onOpenVehicle: (row: VehicleOperationalRowDto) => void;
}

export function ConnectedVehiclesDimoSubview({
  initialFilters,
  onOpenVehicle,
}: ConnectedVehiclesDimoSubviewProps) {
  const { t } = useLanguage();
  return (
    <div className="space-y-4" data-testid="cv-dimo-subview">
      <p className="text-sm text-muted-foreground">{t('master.cv.hub.dimo.description')}</p>
      <ConnectedVehiclesListView
        initialFilters={{ cvProvider: 'dimo', ...initialFilters }}
        providerFilter="dimo"
        hideAddActions
        onOpenVehicle={onOpenVehicle}
      />
    </div>
  );
}