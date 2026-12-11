import { masterBillingPricingExtensionsDe } from './master.billing.pricing.extensions.de';

export const masterBillingPricingDe = {
  'master.billing.pricing.saveDraft.button': 'Entwurf speichern',
  'master.billing.pricing.saveDraft.capabilityBlocked':
    'Diese Umgebung unterstützt kein zusammengesetztes SaveDraft. Nach Backend-Update neu laden; sequenzielle Tier-Speicherung wird nicht genutzt.',
  'master.billing.pricing.saveDraft.revisionRequired':
    'Eine Entwurfsrevision (lockVersion) ist erforderlich. Der Editor hat den Serverstand neu geladen — prüfen und erneut speichern.',
  'master.billing.pricing.saveDraft.staleRevision':
    'Der Entwurf wurde parallel geändert. Serverdaten wurden geladen — Änderungen zusammenführen und erneut speichern.',
  'master.billing.pricing.draft.versionLabel': 'Versionsname',
  'master.billing.pricing.draft.effectiveFrom': 'Gültig ab',
  'master.billing.pricing.draft.clearEffectiveFrom': 'Leeren',
  'master.billing.pricing.dirty.title': 'Ungespeicherte Entwurfsänderungen',
  'master.billing.pricing.dirty.description':
    'Dieser Entwurf enthält noch nicht gespeicherte Änderungen. Verwerfen und fortfahren?',
  'master.billing.pricing.dirty.discard': 'Änderungen verwerfen',
  'master.billing.pricing.dirty.stay': 'Weiter bearbeiten',
  'master.billing.pricing.delete.button': 'Entwurf löschen',
  'master.billing.pricing.delete.title': 'Entwurfsversion löschen',
  'master.billing.pricing.delete.description':
    '{{label}} endgültig löschen? Dies kann nicht rückgängig gemacht werden.',
  'master.billing.pricing.delete.confirm': 'Endgültig löschen',
  'master.billing.pricing.archive.button': 'Entwurf archivieren',
  'master.billing.pricing.archive.title': 'Entwurfsversion archivieren',
  'master.billing.pricing.archive.description':
    '{{label}} archivieren? Der Entwurf bleibt in der Historie, ist aber nicht mehr bearbeitbar.',
  'master.billing.pricing.archive.confirm': 'Archivieren',
  'master.billing.pricing.tier.remove': 'Staffel entfernen',
  'master.billing.pricing.tier.add': 'Staffel hinzufügen',
  'master.billing.pricing.tier.publish': 'Veröffentlichen',
  'master.billing.pricing.tier.min': 'Min',
  'master.billing.pricing.tier.max': 'Max',
  'master.billing.pricing.tier.price': 'Preis (€)',
  'master.billing.pricing.tier.readOnlyPublished':
    'Veröffentlichte Version — nur Lesen. Neue Version anlegen zum Bearbeiten.',
  'master.billing.pricing.tabs.products': 'Produkte',
  'master.billing.pricing.tabs.versions': 'Versionen',
  'master.billing.pricing.tabs.tiers': 'Staffeln',
  'master.billing.pricing.tabs.simulation': 'Simulation',
  'master.billing.pricing.tabs.catalogSync': 'Katalog-Sync',
  'master.billing.pricing.subTabBar.ariaLabel': 'Tarife & Preise Unterbereiche',
  'master.billing.pricing.publish.title': 'Preisversion veröffentlichen',
  'master.billing.pricing.publish.description':
    'Diese Version gilt ab: {{transitionAt}}. Historische Rechnungen bleiben unverändert.',
  'master.billing.pricing.publish.cancel': 'Abbrechen',
  'master.billing.pricing.publish.confirm': 'Veröffentlichen',
  'master.billing.pricing.publish.confirmUnpriced': 'Mit Unpriced veröffentlichen',
  'master.billing.pricing.publish.historicalNote':
    'Die Veröffentlichung erzeugt eine aktive oder geplante Version. Das bestätigte Gültigkeitsdatum gilt für die Abrechnung.',
  'master.billing.pricing.publish.scheduleLabel': 'Für späteres Gültigkeitsdatum planen',
  'master.billing.pricing.publish.transitionAtLabel': 'Gültigkeitsübergang',
  'master.billing.pricing.publish.transitionImmediate': 'Sofort (nach Veröffentlichung)',
  'master.billing.pricing.publish.transitionInvalid': 'Gültiges Datum und Uhrzeit eingeben',
  'master.billing.pricing.publish.missingPricesWarning':
    'Einige Staffeln haben noch keinen Preis. Bei Bedarf mit Unpriced veröffentlichen.',
  'master.billing.pricing.schedule.cancel.button': 'Geplante Version abbrechen',
  'master.billing.pricing.schedule.cancel.title': 'Geplante Veröffentlichung abbrechen',
  'master.billing.pricing.schedule.cancel.description':
    'Geplante Veröffentlichung von {{label}} abbrechen? Das vorherige aktive Fenster wird wiederhergestellt.',
  'master.billing.pricing.schedule.cancel.confirm': 'Planung abbrechen',
  'master.billing.pricing.stripe.runtimeBanner':
    'Stripe-Laufzeitmodus: {{mode}} — Katalogaktionen nur in diesem Modus möglich.',
  'master.billing.pricing.stripe.crossModeBlocked':
    'Dieses Panel ist {{panelMode}}. Aktionen sind deaktiviert, bis der Laufzeitmodus passt.',
  'master.billing.pricing.stripe.draftBlocked':
    'Entwürfe können nicht mit Stripe synchronisiert werden. Zuerst veröffentlichen.',
  'master.billing.pricing.stripe.versionSyncTitle': 'Veröffentlichte Versionen — Katalog-Sync',
  'master.billing.pricing.stripe.mappingStatus.synced': 'Synchronisiert',
  'master.billing.pricing.stripe.mappingStatus.pending': 'Ausstehend',
  'master.billing.pricing.stripe.mappingStatus.failed': 'Fehlgeschlagen',
  'master.billing.pricing.stripe.mappingStatus.disabled': 'Deaktiviert',
  'master.billing.pricing.stripe.mappingStatus.none': 'Kein Mapping',
  'master.billing.pricing.stripe.retrySync': 'Sync wiederholen',
  'master.billing.pricing.stripe.validate': 'Validieren',
  'master.billing.pricing.stripe.createSync': 'Katalog erstellen / sync',
  'master.billing.pricing.stripe.noMapping': 'Kein Stripe-Katalog-Mapping für diesen Modus.',
  'master.billing.pricing.stripe.advancedTitle': 'Erweitert — manuelles ID-Mapping',
  'master.billing.pricing.stripe.advancedConnect': 'Mapping verbinden',
  'master.billing.pricing.stripe.modeTest': 'Test',
  'master.billing.pricing.stripe.modeLive': 'Live',
  ...masterBillingPricingExtensionsDe,
};