import { describe, expect, it, vi } from 'vitest';
import { api } from '../../lib/api';
import { fetchAllOrgRolesForOrganization } from './security-access-org-roles.util';

describe('fetchAllOrgRolesForOrganization', () => {
  it('paginates until all org role pages are loaded', async () => {
    const listOrgRoles = vi.spyOn(api.admin.securityAccess, 'listOrgRoles');
    listOrgRoles
      .mockResolvedValueOnce({
        data: [{ id: 'r1', name: 'Admin', organizationId: 'o1' } as never],
        meta: { page: 1, limit: 100, total: 2, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'r2', name: 'Worker', organizationId: 'o1' } as never],
        meta: { page: 2, limit: 100, total: 2, totalPages: 2 },
      });

    const rows = await fetchAllOrgRolesForOrganization('o1');
    expect(rows).toHaveLength(2);
    expect(listOrgRoles).toHaveBeenCalledTimes(2);
    listOrgRoles.mockRestore();
  });
});