import type { Prisma } from '@prisma/client';

/**
 * OrganizationsService.createWithAdmin (buildOrganizationCreateInput) omits vatId,
 * legalCompanyName, and zip today. Conversion recheck (AF-004 + PENDING supplement)
 * needs those fields on the row for serialized waiters to link.
 *
 * Interim P7 consumer fix — no edits under organizations/**. Producer follow-up:
 * persist identity in buildOrganizationCreateInput or score conversion attempts.
 */
export async function applyConversionOrganizationIdentityPatch(
  tx: Prisma.TransactionClient,
  organizationId: string,
  orgData: Record<string, unknown>,
): Promise<void> {
  const data: Prisma.OrganizationUpdateInput = {};

  const vatId = orgData.vatId;
  if (vatId != null && String(vatId).trim()) {
    data.vatId = String(vatId).trim();
  }

  const legalCompanyName = orgData.legalCompanyName;
  if (legalCompanyName != null && String(legalCompanyName).trim()) {
    data.legalCompanyName = String(legalCompanyName).trim();
  }

  const zip = orgData.zip;
  if (zip != null && String(zip).trim()) {
    data.zip = String(zip).trim();
  }

  if (Object.keys(data).length === 0) {
    return;
  }

  await tx.organization.update({
    where: { id: organizationId },
    data,
  });
}