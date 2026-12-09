import { api } from '../../lib/api';
import type { OrgRoleSummaryDto } from './types';

/** Loads every organization role page for an org (no silent limit=200 truncation). */
export async function fetchAllOrgRolesForOrganization(organizationId: string): Promise<OrgRoleSummaryDto[]> {
  const all: OrgRoleSummaryDto[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await api.admin.securityAccess.listOrgRoles({ organizationId, page, limit: 100 });
    all.push(...(res.data ?? []));
    totalPages = res.meta?.totalPages ?? 1;
    page += 1;
  } while (page <= totalPages);
  return all;
}