import { Injectable } from '@nestjs/common';
import { FreeLicenseExpiryService } from './free-license-expiry.service';

export interface FreeLicenseMarkerSnapshot {
  active: boolean;
  organizationId: string;
  productSlug: string;
  evaluatedAt: string;
}

@Injectable()
export class FreeLicenseGrantMarkerService {
  constructor(private readonly expiry: FreeLicenseExpiryService) {}

  async resolveProductMarker(input: {
    organizationId: string;
    productSlug: string;
    asOf?: Date;
  }): Promise<FreeLicenseMarkerSnapshot> {
    const asOf = input.asOf ?? new Date();
    const keys = await this.expiry.listActiveProductKeysForOrganization(
      input.organizationId,
      asOf,
    );
    const active = this.expiry.productSlugMatchesGrant(input.productSlug, keys);
    return {
      active,
      organizationId: input.organizationId,
      productSlug: input.productSlug,
      evaluatedAt: asOf.toISOString(),
    };
  }
}