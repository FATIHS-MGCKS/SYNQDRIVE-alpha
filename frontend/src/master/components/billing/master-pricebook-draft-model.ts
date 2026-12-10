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