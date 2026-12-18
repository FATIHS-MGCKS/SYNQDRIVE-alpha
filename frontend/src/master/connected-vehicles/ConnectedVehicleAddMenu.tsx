import { Plus } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { useLanguage } from '../../i18n/LanguageContext';

interface ConnectedVehicleAddMenuProps {
  onRegisterVehicle: () => void;
}

export function ConnectedVehicleAddMenu({ onRegisterVehicle }: ConnectedVehicleAddMenuProps) {
  const { t } = useLanguage();

  return (
    <div data-testid="cv-add-vehicle-menu">
      <Button type="button" onClick={onRegisterVehicle}>
        <Plus className="h-4 w-4 mr-2" aria-hidden />
        {t('master.cv.hub.registerPrimary')}
      </Button>
    </div>
  );
}