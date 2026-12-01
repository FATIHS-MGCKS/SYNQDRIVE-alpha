import { MasterSecurityGlobalAccountLifecycleService } from '../master-security-global-account-lifecycle.service';
import { MasterSecurityMembershipRoleService } from '../master-security-membership-role.service';

/** Minimal stubs for SecurityGovernanceController HTTP security harnesses. */
export const securityGovernanceControllerHttpStubs = [
  { provide: MasterSecurityMembershipRoleService, useValue: {} },
  { provide: MasterSecurityGlobalAccountLifecycleService, useValue: {} },
];