import { masterBillingPricingExtensionsEn } from './master.billing.pricing.extensions.en';

export const masterBillingPricingEn = {
  'master.billing.pricing.saveDraft.button': 'Save draft',
  'master.billing.pricing.saveDraft.capabilityBlocked':
    'This environment does not advertise composite SaveDraft. Reload after the billing backend is updated; sequential tier saves are not used.',
  'master.billing.pricing.saveDraft.revisionRequired':
    'A draft revision (lockVersion) is required. The editor reloaded the latest server state — review and save again.',
  'master.billing.pricing.saveDraft.staleRevision':
    'Someone else changed this draft. Server data was loaded into the editor — merge your changes and save again.',
  'master.billing.pricing.draft.versionLabel': 'Version name',
  'master.billing.pricing.draft.effectiveFrom': 'Effective from',
  'master.billing.pricing.draft.clearEffectiveFrom': 'Clear',
  'master.billing.pricing.dirty.title': 'Unsaved draft changes',
  'master.billing.pricing.dirty.description':
    'This draft has changes that are not saved yet. Discard them and continue?',
  'master.billing.pricing.dirty.discard': 'Discard changes',
  'master.billing.pricing.dirty.stay': 'Keep editing',
  'master.billing.pricing.delete.button': 'Delete draft',
  'master.billing.pricing.delete.title': 'Delete draft version',
  'master.billing.pricing.delete.description':
    'Permanently delete {{label}}? This cannot be undone.',
  'master.billing.pricing.delete.confirm': 'Delete permanently',
  'master.billing.pricing.archive.button': 'Archive draft',
  'master.billing.pricing.archive.title': 'Archive draft version',
  'master.billing.pricing.archive.description':
    'Archive {{label}}? The draft stays in history but is no longer editable.',
  'master.billing.pricing.archive.confirm': 'Archive',
  'master.billing.pricing.tier.remove': 'Remove tier',
  'master.billing.pricing.tier.add': 'Add tier',
  'master.billing.pricing.tier.publish': 'Publish',
  'master.billing.pricing.tier.min': 'Min',
  'master.billing.pricing.tier.max': 'Max',
  'master.billing.pricing.tier.price': 'Price (€)',
  'master.billing.pricing.tier.readOnlyPublished':
    'Published version — read only. Create a new version to edit.',
  'master.billing.pricing.tabs.products': 'Products',
  'master.billing.pricing.tabs.versions': 'Versions',
  'master.billing.pricing.tabs.tiers': 'Tiers',
  'master.billing.pricing.tabs.simulation': 'Simulation',
  'master.billing.pricing.tabs.catalogSync': 'Catalog sync',
  'master.billing.pricing.subTabBar.ariaLabel': 'Tariffs & pricing sections',
  'master.billing.pricing.publish.title': 'Publish price version',
  'master.billing.pricing.publish.description':
    'This version will take effect: {{transitionAt}}. Historical invoices stay unchanged.',
  'master.billing.pricing.publish.cancel': 'Cancel',
  'master.billing.pricing.publish.confirm': 'Publish',
  'master.billing.pricing.publish.confirmUnpriced': 'Publish with unpriced tiers',
  'master.billing.pricing.publish.historicalNote':
    'Publishing creates an active or scheduled version. Billing uses the effective date you confirm below.',
  'master.billing.pricing.publish.scheduleLabel': 'Schedule for a future effective date',
  'master.billing.pricing.publish.transitionAtLabel': 'Effective transition',
  'master.billing.pricing.publish.transitionImmediate': 'Immediately (after publish)',
  'master.billing.pricing.publish.transitionInvalid': 'Enter a valid date and time',
  'master.billing.pricing.publish.missingPricesWarning':
    'Some tiers have no price yet. You can publish with unpriced tiers if needed.',
  'master.billing.pricing.schedule.cancel.button': 'Cancel scheduled version',
  'master.billing.pricing.schedule.cancel.title': 'Cancel scheduled publication',
  'master.billing.pricing.schedule.cancel.description':
    'Cancel the scheduled publication of {{label}}? The previous active window will be restored.',
  'master.billing.pricing.schedule.cancel.confirm': 'Cancel schedule',
  'master.billing.pricing.stripe.runtimeBanner':
    'Stripe runtime mode: {{mode}} — catalog actions are enabled only for this mode.',
  'master.billing.pricing.stripe.crossModeBlocked':
    'This panel is {{panelMode}}. Actions are disabled until runtime mode matches or you switch environment configuration.',
  'master.billing.pricing.stripe.draftBlocked':
    'Draft versions cannot be synced to Stripe. Publish the version first.',
  'master.billing.pricing.stripe.versionSyncTitle': 'Published versions — catalog sync',
  'master.billing.pricing.stripe.mappingStatus.synced': 'Synced',
  'master.billing.pricing.stripe.mappingStatus.pending': 'Pending',
  'master.billing.pricing.stripe.mappingStatus.failed': 'Failed',
  'master.billing.pricing.stripe.mappingStatus.disabled': 'Disabled',
  'master.billing.pricing.stripe.mappingStatus.none': 'No mapping',
  'master.billing.pricing.stripe.retrySync': 'Retry sync',
  'master.billing.pricing.stripe.validate': 'Validate',
  'master.billing.pricing.stripe.createSync': 'Create / sync catalog',
  'master.billing.pricing.stripe.noMapping': 'No Stripe catalog mapping for this mode.',
  'master.billing.pricing.stripe.advancedTitle': 'Advanced — manual ID mapping',
  'master.billing.pricing.stripe.advancedConnect': 'Connect mapping',
  'master.billing.pricing.stripe.modeTest': 'Test',
  'master.billing.pricing.stripe.modeLive': 'Live',
  ...masterBillingPricingExtensionsEn,
};