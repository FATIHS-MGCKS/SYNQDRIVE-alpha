import type { BusinessType, Prospect } from '@prisma/client';
import type { ProspectConversionFieldMapResult } from './prospect-conversion.types';

type ProspectForConversionMapping = Pick<
  Prospect,
  'companyName' | 'businessType' | 'website' | 'email' | 'phone' | 'city' | 'country'
> & {
  companyIdentity?: {
    brandName: string | null;
    vatIdNormalized: string | null;
    legalNameNormalized: string | null;
    domainNormalized: string | null;
    phoneNormalized: string | null;
    emailNormalized: string | null;
  } | null;
  locations?: Array<{
    isPrimary: boolean;
    street: string | null;
    postalCode: string | null;
    city: string | null;
    country: string | null;
  }>;
};

type ProspectConversionLocation = NonNullable<
  ProspectForConversionMapping['locations']
>[number];

function primaryLocation(
  prospect: ProspectForConversionMapping,
): ProspectConversionLocation | undefined {
  const rows = prospect.locations ?? [];
  return rows.find((row) => row.isPrimary) ?? rows[0];
}

/**
 * Steps 1–4 field-mapping hook: prospect research + CRM projection → Organizations create payload.
 * Catalog/billing/invite steps remain future P7 work.
 */
export function mapProspectToConversionOrganizationFields(
  prospect: ProspectForConversionMapping,
): ProspectConversionFieldMapResult {
  const location = primaryLocation(prospect);
  const identity = prospect.companyIdentity;
  const legalCompanyName =
    identity?.legalNameNormalized ?? identity?.brandName ?? prospect.companyName;
  const domainFromIdentity = identity?.domainNormalized?.trim();
  const websiteUrl =
    prospect.website?.trim() ||
    (domainFromIdentity ? `https://${domainFromIdentity}` : undefined);
  const email = prospect.email ?? identity?.emailNormalized ?? undefined;
  const phone = prospect.phone ?? identity?.phoneNormalized ?? undefined;
  const country = location?.country ?? prospect.country ?? undefined;

  const organizationCreatePayload: Record<string, unknown> = {
    companyName: prospect.companyName,
    legalCompanyName,
    businessType: prospect.businessType as BusinessType,
    website: websiteUrl,
    email,
    phone,
    city: location?.city ?? prospect.city ?? undefined,
    country,
    address: location?.street ?? undefined,
    zip: location?.postalCode ?? undefined,
    vatId: identity?.vatIdNormalized ?? undefined,
  };

  const duplicateCheckInput: Record<string, unknown> = {
    legalCompanyName,
    companyName: prospect.companyName,
    websiteUrl,
    email,
    phone,
    vatId: identity?.vatIdNormalized ?? undefined,
    country,
    address: location
      ? {
          street: location.street ?? undefined,
          postalCode: location.postalCode ?? undefined,
          city: location.city ?? undefined,
          country: location.country ?? undefined,
        }
      : undefined,
  };

  return { organizationCreatePayload, duplicateCheckInput };
}