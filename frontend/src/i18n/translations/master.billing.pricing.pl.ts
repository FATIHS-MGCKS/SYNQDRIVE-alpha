import { masterBillingPricingExtensionsPl } from './master.billing.pricing.extensions.pl';
export const masterBillingPricingPl = {
  'master.billing.pricing.saveDraft.button': 'Zapisz wersję roboczą',
  'master.billing.pricing.saveDraft.capabilityBlocked':
    'To środowisko nie udostępnia złożonego SaveDraft. Odśwież po aktualizacji backendu rozliczeń; sekwencyjny zapis progów nie jest używany.',
  'master.billing.pricing.saveDraft.revisionRequired':
    'Wymagana jest rewizja wersji roboczej (lockVersion). Edytor przeładował stan z serwera — sprawdź i zapisz ponownie.',
  'master.billing.pricing.saveDraft.staleRevision':
    'Ktoś inny zmienił tę wersję roboczą. Dane z serwera zostały wczytane — scal zmiany i zapisz ponownie.',
  'master.billing.pricing.draft.versionLabel': 'Nazwa wersji',
  'master.billing.pricing.draft.effectiveFrom': 'Obowiązuje od',
  'master.billing.pricing.draft.clearEffectiveFrom': 'Wyczyść',
  'master.billing.pricing.dirty.title': 'Niezapisane zmiany wersji roboczej',
  'master.billing.pricing.dirty.description':
    'Ta wersja robocza ma niezapisane zmiany. Odrzucić je i kontynuować?',
  'master.billing.pricing.dirty.discard': 'Odrzuć zmiany',
  'master.billing.pricing.dirty.stay': 'Kontynuuj edycję',
  'master.billing.pricing.delete.button': 'Usuń wersję roboczą',
  'master.billing.pricing.delete.title': 'Usuń wersję roboczą',
  'master.billing.pricing.delete.description':
    'Trwale usunąć {{label}}? Tej operacji nie można cofnąć.',
  'master.billing.pricing.delete.confirm': 'Usuń trwale',
  'master.billing.pricing.archive.button': 'Archiwizuj wersję roboczą',
  'master.billing.pricing.archive.title': 'Archiwizuj wersję roboczą',
  'master.billing.pricing.archive.description':
    'Zarchiwizować {{label}}? Wersja pozostanie w historii, ale nie będzie edytowalna.',
  'master.billing.pricing.archive.confirm': 'Archiwizuj',
  'master.billing.pricing.tier.remove': 'Usuń próg',
  'master.billing.pricing.tier.add': 'Dodaj próg',
  'master.billing.pricing.tier.publish': 'Opublikuj',
  'master.billing.pricing.tier.min': 'Min',
  'master.billing.pricing.tier.max': 'Max',
  'master.billing.pricing.tier.price': 'Cena (€)',
  'master.billing.pricing.tier.readOnlyPublished':
    'Opublikowana wersja — tylko do odczytu. Utwórz nową wersję, aby edytować.',
  'master.billing.pricing.tabs.products': 'Produkty',
  'master.billing.pricing.tabs.versions': 'Wersje',
  'master.billing.pricing.tabs.tiers': 'Progi',
  'master.billing.pricing.tabs.simulation': 'Symulacja',
  'master.billing.pricing.tabs.catalogSync': 'Synchronizacja katalogu',
  'master.billing.pricing.subTabBar.ariaLabel': 'Sekcje taryf i cen',
  'master.billing.pricing.publish.title': 'Opublikuj wersję cenową',
  'master.billing.pricing.publish.description':
    'Ta wersja obowiązuje od: {{transitionAt}}. Historyczne faktury pozostają bez zmian.',
  'master.billing.pricing.publish.cancel': 'Anuluj',
  'master.billing.pricing.publish.confirm': 'Opublikuj',
  'master.billing.pricing.publish.confirmUnpriced': 'Opublikuj z nie wycenionymi progami',
  'master.billing.pricing.publish.historicalNote':
    'Publikacja tworzy aktywną lub zaplanowaną wersję. Potwierdzona data obowiązywania dotyczy rozliczeń.',
  'master.billing.pricing.publish.scheduleLabel': 'Zaplanuj przyszłą datę obowiązywania',
  'master.billing.pricing.publish.transitionAtLabel': 'Moment wejścia w życie',
  'master.billing.pricing.publish.transitionImmediate': 'Natychmiast (po publikacji)',
  'master.billing.pricing.publish.transitionInvalid': 'Wpisz prawidłową datę i godzinę',
  'master.billing.pricing.publish.missingPricesWarning':
    'Niektóre progi nie mają jeszcze ceny. W razie potrzeby opublikuj z nie wycenionymi progami.',
  'master.billing.pricing.schedule.cancel.button': 'Anuluj zaplanowaną wersję',
  'master.billing.pricing.schedule.cancel.title': 'Anuluj zaplanowaną publikację',
  'master.billing.pricing.schedule.cancel.description':
    'Anulować zaplanowaną publikację {{label}}? Przywrócone zostanie poprzednie aktywne okno.',
  'master.billing.pricing.schedule.cancel.confirm': 'Anuluj planowanie',
  'master.billing.pricing.stripe.runtimeBanner':
    'Tryb Stripe: {{mode}} — akcje katalogu tylko w tym trybie.',
  'master.billing.pricing.stripe.crossModeBlocked':
    'Panel: {{panelMode}}. Akcje wyłączone, dopóki tryb środowiska się nie zgadza.',
  'master.billing.pricing.stripe.draftBlocked':
    'Wersji roboczych nie synchronizuje się ze Stripe. Najpierw opublikuj wersję.',
  'master.billing.pricing.stripe.versionSyncTitle': 'Opublikowane wersje — synchronizacja katalogu',
  'master.billing.pricing.stripe.mappingStatus.synced': 'Zsynchronizowano',
  'master.billing.pricing.stripe.mappingStatus.pending': 'Oczekuje',
  'master.billing.pricing.stripe.mappingStatus.failed': 'Niepowodzenie',
  'master.billing.pricing.stripe.mappingStatus.disabled': 'Wyłączone',
  'master.billing.pricing.stripe.mappingStatus.none': 'Brak mapowania',
  'master.billing.pricing.stripe.retrySync': 'Ponów synchronizację',
  'master.billing.pricing.stripe.validate': 'Waliduj',
  'master.billing.pricing.stripe.createSync': 'Utwórz / synchronizuj katalog',
  'master.billing.pricing.stripe.noMapping': 'Brak mapowania katalogu Stripe dla tego trybu.',
  'master.billing.pricing.stripe.advancedTitle': 'Zaawansowane — ręczne mapowanie ID',
  'master.billing.pricing.stripe.advancedConnect': 'Połącz mapowanie',
  'master.billing.pricing.stripe.modeTest': 'Test',
  'master.billing.pricing.stripe.modeLive': 'Live',
  ...masterBillingPricingExtensionsPl,
};