import type { Prospect } from '@prisma/client';

export function prospectScalarFieldAsString(
  prospect: Pick<
    Prospect,
    | 'companyName'
    | 'businessType'
    | 'website'
    | 'phone'
    | 'email'
    | 'contactName'
    | 'city'
    | 'country'
    | 'fleetSizeEstimate'
    | 'notes'
  >,
  fieldKey: string,
): string | null {
  switch (fieldKey) {
    case 'companyName':
      return prospect.companyName ?? null;
    case 'businessType':
      return prospect.businessType ?? null;
    case 'website':
      return prospect.website ?? null;
    case 'phone':
      return prospect.phone ?? null;
    case 'email':
      return prospect.email ?? null;
    case 'contactName':
      return prospect.contactName ?? null;
    case 'city':
      return prospect.city ?? null;
    case 'country':
      return prospect.country ?? null;
    case 'fleetSizeEstimate':
      return prospect.fleetSizeEstimate == null ? null : String(prospect.fleetSizeEstimate);
    case 'notes':
      return prospect.notes ?? null;
    default:
      return null;
  }
}