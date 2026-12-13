import { isHmWebhookTenantBoundaryViolation } from './high-mobility-webhook-tenant.policy';

describe('high-mobility-webhook-tenant.policy', () => {
  it('allows platform-scoped HM rows without linked vehicle org', () => {
    expect(isHmWebhookTenantBoundaryViolation(null, 'org-a')).toBe(false);
  });

  it('detects cross-tenant linked vehicle', () => {
    expect(isHmWebhookTenantBoundaryViolation('org-a', 'org-b')).toBe(true);
  });

  it('allows matching org', () => {
    expect(isHmWebhookTenantBoundaryViolation('org-a', 'org-a')).toBe(false);
  });
});