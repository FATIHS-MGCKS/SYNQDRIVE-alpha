import type {
  AdminBillingPriceTierDto,
  AdminBillingPriceVersionDto,
} from '../../types/admin-billing.types';

export type PricebookTierMode = 'VOLUME' | 'GRADUATED';

export interface PricebookDraftForm {
  versionLabel: string;
  effectiveFrom: string | null;
  tierMode: PricebookTierMode;
  tiers: AdminBillingPriceTierDto[];
  lockVersion: number;
}

export interface PricebookMutationCapabilitiesDto {
  compositeSaveDraft: boolean;
  draftDeleteHttp: boolean;
  lockVersionRequired: boolean;
}

export interface SaveDraftPriceVersionBody {
  lockVersion: number;
  versionLabel: string;
  effectiveFrom: string | null;
  tierMode: PricebookTierMode;
  tiers: Array<{
    minVehicles: number;
    maxVehicles?: number | null;
    unitPriceCents?: number | null;
    sortOrder: number;
  }>;
}

export function draftFormFromVersion(
  version: AdminBillingPriceVersionDto,
  tiers: AdminBillingPriceTierDto[],
): PricebookDraftForm {
  return {
    versionLabel: version.versionLabel?.trim() || `v${version.versionNumber}`,
    effectiveFrom: version.effectiveFrom ?? null,
    tierMode: version.tierMode === 'GRADUATED' ? 'GRADUATED' : 'VOLUME',
    tiers,
    lockVersion: version.lockVersion ?? 0,
  };
}

export function toSaveDraftBody(form: PricebookDraftForm): SaveDraftPriceVersionBody {
  return {
    lockVersion: form.lockVersion,
    versionLabel: form.versionLabel.trim(),
    effectiveFrom: form.effectiveFrom,
    tierMode: form.tierMode,
    tiers: form.tiers.map((tier, index) => ({
      minVehicles: tier.minVehicles,
      maxVehicles: tier.maxVehicles,
      unitPriceCents: tier.unitPriceCents,
      sortOrder: index,
    })),
  };
}

export function applyServerSnapshotToForm(
  snapshot: AdminBillingPriceVersionDto & { tiers?: AdminBillingPriceTierDto[] },
): PricebookDraftForm {
  return draftFormFromVersion(snapshot, snapshot.tiers ?? []);
}

export function clonePricebookDraftForm(form: PricebookDraftForm): PricebookDraftForm {
  return {
    ...form,
    tiers: form.tiers.map((tier) => ({ ...tier })),
  };
}

export function arePricebookDraftFormsEqual(
  a: PricebookDraftForm,
  b: PricebookDraftForm,
): boolean {
  if (
    a.versionLabel !== b.versionLabel ||
    a.effectiveFrom !== b.effectiveFrom ||
    a.tierMode !== b.tierMode ||
    a.lockVersion !== b.lockVersion ||
    a.tiers.length !== b.tiers.length
  ) {
    return false;
  }
  for (let index = 0; index < a.tiers.length; index += 1) {
    const left = a.tiers[index];
    const right = b.tiers[index];
    if (
      left.minVehicles !== right.minVehicles ||
      left.maxVehicles !== right.maxVehicles ||
      left.unitPriceCents !== right.unitPriceCents ||
      left.sortOrder !== right.sortOrder
    ) {
      return false;
    }
  }
  return true;
}