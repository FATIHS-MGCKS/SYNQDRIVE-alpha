import { Car } from 'lucide-react';
import { EmptyState, StatusChip } from '../../components/patterns';
import { useLanguage } from '../../i18n/LanguageContext';

export function ConnectedVehiclesSmartcarSubview() {
  const { t } = useLanguage();
  return (
    <div data-testid="cv-smartcar-subview" className="space-y-4">
      <StatusChip tone="neutral" dot>
        {t('master.cv.hub.smartcar.badge')}
      </StatusChip>
      <EmptyState
        icon={<Car className="h-5 w-5" aria-hidden />}
        title={t('master.cv.hub.smartcar.title')}
        description={t('master.cv.hub.smartcar.body')}
      />
    </div>
  );
}