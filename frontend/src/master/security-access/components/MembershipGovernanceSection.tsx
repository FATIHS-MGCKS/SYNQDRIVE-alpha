import { useEffect, useRef, useState } from 'react';
import { Eye, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { StatusChip } from '../../../components/patterns';
import { Button } from '../../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog';
import { Label } from '../../../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select';
import { api } from '../../../lib/api';
import { parseHttpErrorCodeFromUnknown } from '../../../lib/http-error-code';
import { MEMBERSHIP_ROLE_OPTIONS } from '../global-profile.constants';
import { useConfirmedOperationId } from '../useConfirmedOperationId';
import {
  createPrivilegedDialogAdmission,
  type PrivilegedDialogOrigin,
} from '../master-security-dialog-admission';
import { fetchAllOrgRolesForOrganization } from '../security-access-org-roles.util';
import type { MasterIdentityPrivilegedMutations } from '../useMasterIdentityPrivilegedMutations';
import type { GovernanceUserDetailDto, GovernanceUserMembershipDto } from '../types';
import {
  REFRESH_AFTER_MEMBERSHIP_CHANGE,
  REFRESH_AFTER_MEMBERSHIP_ROLE_CHANGE,
  type GovernanceAuthoritativeRefreshScope,
} from '../security-access-authoritative-refresh';
import { useSecurityAccessPresentation } from '../useSecurityAccessPresentation';
import { PrivilegeActionDialog } from './PrivilegeActionDialog';
import type { OrganizationOperationalRowDto } from '../../organizations/types';
import { EffectiveAccessDrawer } from './EffectiveAccessDrawer';
import type {
  GovernanceMembershipAssignPendingOp,
  GovernanceMembershipInvitePendingOp,
} from '../master-security-governance-admission';
import { Input } from '../../../components/ui/input';

function isIdInAuthoritativeList(id: string, rows: Array<{ id: string }>): boolean {
  return Boolean(id) && rows.some((r) => r.id === id);
}

async function fetchAllActiveOperationalOrgs(): Promise<OrganizationOperationalRowDto[]> {
  const all: OrganizationOperationalRowDto[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await api.organizations.listOperational({ page, limit: 100 });
    all.push(...((res.data ?? []) as OrganizationOperationalRowDto[]));
    totalPages = res.meta?.totalPages ?? 1;
    page += 1;
  } while (page <= totalPages);
  return all.filter((o) => o.orgStatus === 'ACTIVE');
}

type ScopedKind = 'suspend' | 'reactivate' | 'remove';

interface Props {
  userId: string;
  detail: GovernanceUserDetailDto;
  drawerGeneration: number;
  identityMutations?: MasterIdentityPrivilegedMutations;
  isMutationTargetCurrent: (targetId: string, generationAtStart: number) => boolean;
  onChanged: (scope?: GovernanceAuthoritativeRefreshScope) => void | Promise<void>;
  onRefreshFailed?: () => void;
}

export type MembershipGovernanceOnChanged = Props['onChanged'];

export function MembershipGovernanceSection({
  userId,
  detail,
  drawerGeneration,
  identityMutations,
  isMutationTargetCurrent,
  onChanged,
  onRefreshFailed,
}: Props) {
  const { t } = useSecurityAccessPresentation();
  const scopedOperation = useConfirmedOperationId();
  const [assignOpen, setAssignOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [scoped, setScoped] = useState<{ kind: ScopedKind; membership: GovernanceUserMembershipDto } | null>(null);
  const scopedOpenRef = useRef(false);
  scopedOpenRef.current = Boolean(scoped);
  const [roleTarget, setRoleTarget] = useState<GovernanceUserMembershipDto | null>(null);
  const [accessTarget, setAccessTarget] = useState<GovernanceUserMembershipDto | null>(null);
  const [effectiveAccessRevision, setEffectiveAccessRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const scopedDialogGenRef = useRef(0);
  const scopedDialogOriginRef = useRef<PrivilegedDialogOrigin | null>(null);
  const identityMutationsRef = useRef(identityMutations);
  identityMutationsRef.current = identityMutations;

  const openScoped = (kind: ScopedKind, membership: GovernanceUserMembershipDto) => {
    scopedDialogGenRef.current += 1;
    scopedDialogOriginRef.current = {
      userId,
      drawerGeneration,
      dialogGeneration: scopedDialogGenRef.current,
      scopeKey: membership.membershipId,
    };
    scopedOperation.arm(`mem-${kind}`);
    setScoped({ kind, membership });
  };

  const notifyMembershipChanged = async (
    scope: GovernanceAuthoritativeRefreshScope = REFRESH_AFTER_MEMBERSHIP_CHANGE,
  ) => {
    try {
      await onChanged(scope);
      setEffectiveAccessRevision((n) => n + 1);
    } catch {
      onRefreshFailed?.();
    }
  };

  useEffect(() => {
    if (!accessTarget) return;
    if (!detail.memberships.some((m) => m.membershipId === accessTarget.membershipId)) {
      setAccessTarget(null);
    }
  }, [detail.memberships, accessTarget]);

  const runScoped = async (kind: ScopedKind, membership: GovernanceUserMembershipDto, reason: string) => {
    if (!identityMutations) return;
    const generationAtStart = drawerGeneration;
    const operationKey = scopedOperation.peek() ?? scopedOperation.requireArmed(`mem-${kind}`);
    const admitDialog = createPrivilegedDialogAdmission({
      getOrigin: () => scopedDialogOriginRef.current,
      isDialogOpen: () => scopedOpenRef.current,
      getCurrentUserId: () => userId,
      getCurrentDrawerGeneration: () => drawerGeneration,
      getCurrentDialogGeneration: () => scopedDialogGenRef.current,
      getCurrentScopeKey: () => membership.membershipId,
    });
    setBusy(true);
    const opKind =
      kind === 'suspend' ? 'membership-suspend' : kind === 'reactivate' ? 'membership-reactivate' : 'membership-remove';
    try {
      await identityMutations.runWithStepUp({
        op: {
          kind: opKind,
          action: 'MASTER_USER_MANAGEMENT',
          drawerGeneration,
          userId,
          operationKey,
          membershipId: membership.membershipId,
          payload: { idempotencyKey: operationKey, reason: reason || undefined },
        },
        assertStillAdmitted: () =>
          isMutationTargetCurrent(userId, generationAtStart) && admitDialog(),
        onSuccess: async () => {
          if (!isMutationTargetCurrent(userId, generationAtStart)) return;
          scopedOperation.release();
          toast.success(t(`master.securityAccess.governance.membership.${kind}.success`));
          setScoped(null);
          try {
            await notifyMembershipChanged();
          } catch {
            onRefreshFailed?.();
          }
        },
      });
    } catch (err) {
      if (!isMutationTargetCurrent(userId, generationAtStart)) return;
      const code = parseHttpErrorCodeFromUnknown(err);
      toast.error(
        code
          ? t('master.securityAccess.governance.error.code', { code })
          : t(`master.securityAccess.governance.membership.${kind}.failed`),
      );
    } finally {
      if (isMutationTargetCurrent(userId, generationAtStart)) setBusy(false);
    }
  };

  return (
    <section data-testid="membership-governance-section">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase text-muted-foreground">
          {t('master.securityAccess.userDetail.section.access')}
        </h3>
        <div className="flex gap-1">
          <Button type="button" size="sm" variant="outline" onClick={() => setAssignOpen(true)}>
            <UserPlus className="mr-1 h-3 w-3" />
            {t('master.securityAccess.governance.membership.assign.action')}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setInviteOpen(true)}>
            {t('master.securityAccess.governance.membership.invite.action')}
          </Button>
        </div>
      </div>
      {detail.memberships.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t('master.securityAccess.userDetail.noMemberships')}</p>
      ) : (
        <ul className="space-y-2">
          {detail.memberships.map((m) => (
            <li
              key={m.membershipId}
              className="rounded-lg border border-border/60 px-3 py-2 text-xs"
              data-testid={`membership-row-${m.membershipId}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{m.organizationName}</p>
                  <p className="text-muted-foreground">{m.roleLabel}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <StatusChip tone={m.status === 'ACTIVE' ? 'success' : 'neutral'}>
                      {t('master.securityAccess.governance.membership.statusChip', { status: m.status })}
                    </StatusChip>
                    {m.organizationStatus && m.organizationStatus !== 'ACTIVE' && (
                      <StatusChip tone="warning">
                        {t('master.securityAccess.governance.orgStatus', { status: m.organizationStatus })}
                      </StatusChip>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button type="button" size="sm" variant="ghost" onClick={() => setAccessTarget(m)}>
                    <Eye className="mr-1 h-3 w-3" />
                    {t('master.securityAccess.governance.roleAccess.open')}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setRoleTarget(m)}>
                    {t('master.securityAccess.governance.roleChange.action')}
                  </Button>
                  {m.status === 'ACTIVE' && (
                    <Button type="button" size="sm" variant="outline" onClick={() => openScoped('suspend', m)}>
                      {t('master.securityAccess.governance.membership.suspend.action')}
                    </Button>
                  )}
                  {m.status === 'SUSPENDED' && (
                    <Button type="button" size="sm" variant="outline" onClick={() => openScoped('reactivate', m)}>
                      {t('master.securityAccess.governance.membership.reactivate.action')}
                    </Button>
                  )}
                  {m.status !== 'REMOVED' && (
                    <Button type="button" size="sm" variant="destructive" onClick={() => openScoped('remove', m)}>
                      {t('master.securityAccess.governance.membership.remove.action')}
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <MembershipAssignInviteDialog
        mode="assign"
        open={assignOpen}
        onOpenChange={setAssignOpen}
        userId={userId}
        drawerGeneration={drawerGeneration}
        identityMutations={identityMutations}
        isMutationTargetCurrent={isMutationTargetCurrent}
        onSuccess={notifyMembershipChanged}
        onRefreshFailed={onRefreshFailed}
      />
      <MembershipAssignInviteDialog
        mode="invite"
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        userId={userId}
        drawerGeneration={drawerGeneration}
        identityMutations={identityMutations}
        isMutationTargetCurrent={isMutationTargetCurrent}
        onSuccess={notifyMembershipChanged}
        onRefreshFailed={onRefreshFailed}
      />

      {scoped && (
        <PrivilegeActionDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              const membershipId = scoped?.membership.membershipId;
              if (membershipId) {
                identityMutationsRef.current?.clearPendingIf(
                  (op) =>
                    (op.kind === 'membership-suspend' ||
                      op.kind === 'membership-reactivate' ||
                      op.kind === 'membership-remove') &&
                    'membershipId' in op &&
                    op.membershipId === membershipId,
                );
              }
              setScoped(null);
              if (!busy) scopedOperation.release();
              scopedDialogOriginRef.current = null;
            }
          }}
          title={t(`master.securityAccess.governance.membership.${scoped.kind}.title`)}
          description={t(`master.securityAccess.governance.membership.${scoped.kind}.description`, {
            org: scoped.membership.organizationName,
          })}
          category={scoped.kind === 'remove' ? 'destructive' : 'sensitive'}
          requireReason={scoped.kind !== 'reactivate'}
          minReasonLength={10}
          loading={busy}
          onConfirm={(reason) => runScoped(scoped.kind, scoped.membership, reason)}
        />
      )}

      {roleTarget && (
        <MembershipRoleChangeDialog
          userId={userId}
          membership={roleTarget}
          drawerGeneration={drawerGeneration}
          open={Boolean(roleTarget)}
          onOpenChange={(open) => !open && setRoleTarget(null)}
          identityMutations={identityMutations}
          isMutationTargetCurrent={isMutationTargetCurrent}
          onSuccess={async () => {
            setRoleTarget(null);
            await notifyMembershipChanged(REFRESH_AFTER_MEMBERSHIP_ROLE_CHANGE);
          }}
          onRefreshFailed={onRefreshFailed}
        />
      )}

      <EffectiveAccessDrawer
        userId={userId}
        membership={accessTarget}
        open={Boolean(accessTarget)}
        dataRevision={effectiveAccessRevision}
        onOpenChange={(open) => !open && setAccessTarget(null)}
      />
    </section>
  );
}

function MembershipAssignInviteDialog({
  mode,
  open,
  onOpenChange,
  userId,
  drawerGeneration,
  identityMutations,
  isMutationTargetCurrent,
  onSuccess,
  onRefreshFailed,
}: {
  mode: 'assign' | 'invite';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  drawerGeneration: number;
  identityMutations?: MasterIdentityPrivilegedMutations;
  isMutationTargetCurrent: (targetId: string, generationAtStart: number) => boolean;
  onSuccess: () => void | Promise<void>;
  onRefreshFailed?: () => void;
}) {
  const { t } = useSecurityAccessPresentation();
  const operation = useConfirmedOperationId();
  const [orgs, setOrgs] = useState<OrganizationOperationalRowDto[]>([]);
  const [orgSearch, setOrgSearch] = useState('');
  const [orgRoles, setOrgRoles] = useState<Array<{ id: string; name: string }>>([]);
  const [orgRolesLoading, setOrgRolesLoading] = useState(false);
  const [orgRolesError, setOrgRolesError] = useState<string | null>(null);
  const [orgsLoading, setOrgsLoading] = useState(false);
  const [orgsError, setOrgsError] = useState<string | null>(null);
  const [organizationId, setOrganizationId] = useState('');
  const [membershipRole, setMembershipRole] = useState('WORKER');
  const [organizationRoleId, setOrganizationRoleId] = useState('');
  const [loading, setLoading] = useState(false);
  const roleFetchGenRef = useRef(0);
  const orgFetchGenRef = useRef(0);
  const [orgsLoadToken, setOrgsLoadToken] = useState(0);
  const [rolesLoadToken, setRolesLoadToken] = useState(0);
  const dialogGenRef = useRef(0);
  const dialogOriginRef = useRef<PrivilegedDialogOrigin | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const identityMutationsRef = useRef(identityMutations);
  identityMutationsRef.current = identityMutations;

  useEffect(() => {
    if (open) {
      dialogGenRef.current += 1;
      dialogOriginRef.current = {
        userId,
        drawerGeneration,
        dialogGeneration: dialogGenRef.current,
      };
    } else {
      identityMutationsRef.current?.clearPendingIf(
        (op) => op.kind === 'membership-assign' || op.kind === 'membership-invite',
      );
      operation.release();
      dialogOriginRef.current = null;
    }
  }, [open, userId, drawerGeneration]);

  useEffect(() => {
    if (!open) return;
    const fetchGen = ++orgFetchGenRef.current;
    const dialogGenAtStart = dialogGenRef.current;
    setOrgsLoading(true);
    setOrgsError(null);
    void fetchAllActiveOperationalOrgs()
      .then((rows) => {
        if (!openRef.current) return;
        if (dialogGenRef.current !== dialogGenAtStart) return;
        if (fetchGen !== orgFetchGenRef.current) return;
        setOrgs(rows);
      })
      .catch((e) => {
        if (!openRef.current) return;
        if (dialogGenRef.current !== dialogGenAtStart) return;
        if (fetchGen !== orgFetchGenRef.current) return;
        setOrgsError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (fetchGen === orgFetchGenRef.current) setOrgsLoading(false);
      });
  }, [open, orgsLoadToken]);

  useEffect(() => {
    const generation = ++roleFetchGenRef.current;
    const orgAtStart = organizationId;
    setOrgRoles([]);
    setOrganizationRoleId('');
    setOrgRolesError(null);
    if (!organizationId) return;
    setOrgRolesLoading(true);
    void fetchAllOrgRolesForOrganization(organizationId)
      .then((rows) => {
        if (generation !== roleFetchGenRef.current) return;
        if (orgAtStart !== organizationId) return;
        setOrgRoles(rows.map((r) => ({ id: r.id, name: r.name })));
      })
      .catch((e) => {
        if (generation !== roleFetchGenRef.current) return;
        if (orgAtStart !== organizationId) return;
        setOrgRolesError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (generation === roleFetchGenRef.current) setOrgRolesLoading(false);
      });
  }, [organizationId, rolesLoadToken]);

  useEffect(() => {
    if (organizationId && orgs.length > 0 && !orgs.some((o) => o.id === organizationId)) {
      setOrganizationId('');
    }
  }, [orgs, organizationId]);

  const filteredOrgs = orgSearch.trim()
    ? orgs.filter((o) => o.companyName.toLowerCase().includes(orgSearch.trim().toLowerCase()))
    : orgs;

  const organizationSelectionValid = isIdInAuthoritativeList(organizationId, orgs);
  const optionalOrgRoleValid =
    !organizationRoleId || isIdInAuthoritativeList(organizationRoleId, orgRoles);
  const assignInviteConfirmDisabled =
    loading ||
    orgsLoading ||
    orgRolesLoading ||
    Boolean(orgsError) ||
    Boolean(orgRolesError) ||
    orgs.length === 0 ||
    !organizationSelectionValid ||
    !optionalOrgRoleValid;

  const submit = async () => {
    if (!identityMutations || assignInviteConfirmDisabled) return;
    const generationAtStart = drawerGeneration;
    const operationKey = operation.peek() ?? operation.requireArmed(`mem-${mode}`);
    const admitDialog = createPrivilegedDialogAdmission({
      getOrigin: () => dialogOriginRef.current,
      isDialogOpen: () => openRef.current,
      getCurrentUserId: () => userId,
      getCurrentDrawerGeneration: () => drawerGeneration,
      getCurrentDialogGeneration: () => dialogGenRef.current,
    });
    setLoading(true);
    try {
      const payload = {
        idempotencyKey: operationKey,
        organizationId,
        membershipRole,
        organizationRoleId: organizationRoleId || undefined,
      };
      const op: GovernanceMembershipAssignPendingOp | GovernanceMembershipInvitePendingOp =
        mode === 'assign'
          ? {
              kind: 'membership-assign',
              action: 'MASTER_USER_MANAGEMENT',
              drawerGeneration,
              userId,
              operationKey,
              payload,
            }
          : {
              kind: 'membership-invite',
              action: 'MASTER_USER_MANAGEMENT',
              drawerGeneration,
              userId,
              operationKey,
              payload,
            };
      await identityMutations.runWithStepUp({
        op,
        assertStillAdmitted: () =>
          isMutationTargetCurrent(userId, generationAtStart) && admitDialog(),
        onSuccess: async () => {
          if (!isMutationTargetCurrent(userId, generationAtStart)) return;
          operation.release();
          toast.success(t(`master.securityAccess.governance.membership.${mode}.success`));
          onOpenChange(false);
          try {
            await onSuccess();
          } catch {
            onRefreshFailed?.();
          }
        },
      });
    } catch (err) {
      if (!isMutationTargetCurrent(userId, generationAtStart)) return;
      const code = parseHttpErrorCodeFromUnknown(err);
      toast.error(
        code
          ? t('master.securityAccess.governance.error.code', { code })
          : t(`master.securityAccess.governance.membership.${mode}.failed`),
      );
    } finally {
      if (isMutationTargetCurrent(userId, generationAtStart)) setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t(`master.securityAccess.governance.membership.${mode}.title`)}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div>
            <Label>{t('master.securityAccess.governance.membership.field.organization')}</Label>
            <Input
              value={orgSearch}
              onChange={(e) => setOrgSearch(e.target.value)}
              placeholder={t('master.securityAccess.governance.membership.field.organizationSearch')}
              className="mb-2"
            />
            {orgsLoading && (
              <p className="text-xs text-muted-foreground">{t('master.securityAccess.common.loading')}</p>
            )}
            {orgsError && (
              <div className="space-y-1" data-testid="assign-invite-orgs-error">
                <p className="text-xs text-destructive">{t('master.securityAccess.errors.orgRoles')}</p>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  data-testid="assign-invite-orgs-retry"
                  onClick={() => setOrgsLoadToken((n) => n + 1)}
                >
                  {t('master.securityAccess.userDetail.readRefreshRetry')}
                </Button>
              </div>
            )}
            {!orgsLoading && !orgsError && orgs.length === 0 && (
              <p className="text-xs text-muted-foreground">
                {t('master.securityAccess.governance.membership.noActiveOrganizations')}
              </p>
            )}
            <Select value={organizationId} onValueChange={setOrganizationId}>
              <SelectTrigger>
                <SelectValue placeholder={t('master.securityAccess.governance.membership.field.organizationPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {filteredOrgs.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.companyName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t('master.securityAccess.governance.membership.field.role')}</Label>
            <Select value={membershipRole} onValueChange={setMembershipRole}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MEMBERSHIP_ROLE_OPTIONS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {t(`master.securityAccess.governance.membershipRole.${r}` as const)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {orgRolesLoading && (
            <p className="text-xs text-muted-foreground">{t('master.securityAccess.common.loading')}</p>
          )}
          {orgRolesError && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs text-destructive" data-testid="assign-invite-roles-error">
                {t('master.securityAccess.governance.membership.orgRolesRequired')}
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="assign-invite-roles-retry"
                onClick={() => setRolesLoadToken((n) => n + 1)}
              >
                {t('master.securityAccess.common.refresh')}
              </Button>
            </div>
          )}
          {orgRoles.length > 0 && (
            <div>
              <Label>{t('master.securityAccess.governance.membership.field.orgRole')}</Label>
              <Select value={organizationRoleId} onValueChange={setOrganizationRoleId}>
                <SelectTrigger>
                  <SelectValue placeholder={t('master.securityAccess.common.none')} />
                </SelectTrigger>
                <SelectContent>
                  {orgRoles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t('master.securityAccess.common.cancel')}
          </Button>
          <Button
            type="button"
            data-testid={`membership-${mode}-confirm`}
            disabled={assignInviteConfirmDisabled}
            onClick={() => void submit()}
          >
            {t('master.securityAccess.common.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MembershipRoleChangeDialog({
  userId,
  membership,
  drawerGeneration,
  open,
  onOpenChange,
  identityMutations,
  isMutationTargetCurrent,
  onSuccess,
  onRefreshFailed,
}: {
  userId: string;
  membership: GovernanceUserMembershipDto;
  drawerGeneration: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  identityMutations?: MasterIdentityPrivilegedMutations;
  isMutationTargetCurrent: (targetId: string, generationAtStart: number) => boolean;
  onSuccess: () => void | Promise<void>;
  onRefreshFailed?: () => void;
}) {
  const { t } = useSecurityAccessPresentation();
  const operation = useConfirmedOperationId();
  const [roles, setRoles] = useState<Array<{ id: string; name: string }>>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesError, setRolesError] = useState<string | null>(null);
  const [roleId, setRoleId] = useState(membership.organizationRoleId ?? '');
  const [loading, setLoading] = useState(false);
  const [rolesLoadToken, setRolesLoadToken] = useState(0);
  const fetchGenRef = useRef(0);
  const dialogGenRef = useRef(0);
  const dialogOriginRef = useRef<PrivilegedDialogOrigin | null>(null);
  const membershipIdRef = useRef(membership.membershipId);
  membershipIdRef.current = membership.membershipId;
  const openRef = useRef(open);
  openRef.current = open;
  const identityMutationsRef = useRef(identityMutations);
  identityMutationsRef.current = identityMutations;

  useEffect(() => {
    if (open) {
      operation.release();
      dialogGenRef.current += 1;
      dialogOriginRef.current = {
        userId,
        drawerGeneration,
        dialogGeneration: dialogGenRef.current,
        scopeKey: membership.membershipId,
      };
    } else {
      identityMutationsRef.current?.clearPendingIf((op) => op.kind === 'membership-role');
      operation.release();
      dialogOriginRef.current = null;
    }
  }, [open, userId, drawerGeneration, membership.membershipId]);

  useEffect(() => {
    if (!open) return;
    const generation = ++fetchGenRef.current;
    const dialogGenAtStart = dialogGenRef.current;
    const orgAtStart = membership.organizationId;
    setRoles([]);
    setRoleId(membership.organizationRoleId ?? '');
    setRolesLoading(true);
    setRolesError(null);
    void fetchAllOrgRolesForOrganization(membership.organizationId)
      .then((rows) => {
        if (!openRef.current) return;
        if (dialogGenRef.current !== dialogGenAtStart) return;
        if (generation !== fetchGenRef.current) return;
        if (orgAtStart !== membership.organizationId) return;
        setRoles(rows.map((r) => ({ id: r.id, name: r.name })));
      })
      .catch((e) => {
        if (!openRef.current) return;
        if (dialogGenRef.current !== dialogGenAtStart) return;
        if (generation !== fetchGenRef.current) return;
        setRolesError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (generation === fetchGenRef.current) setRolesLoading(false);
      });
  }, [open, membership.organizationId, membership.organizationRoleId, rolesLoadToken]);

  const roleSelectionValid = isIdInAuthoritativeList(roleId, roles);
  const roleChangeConfirmDisabled =
    loading || rolesLoading || Boolean(rolesError) || roles.length === 0 || !roleSelectionValid;

  const submit = async () => {
    if (!identityMutations || roleChangeConfirmDisabled) return;
    const generationAtStart = drawerGeneration;
    const operationKey = operation.peek() ?? operation.requireArmed('mem-role');
    const originAtSubmit = dialogOriginRef.current ? { ...dialogOriginRef.current } : null;
    const admitDialog = createPrivilegedDialogAdmission({
      origin: originAtSubmit,
      isDialogOpen: () => openRef.current,
      getCurrentUserId: () => userId,
      getCurrentDrawerGeneration: () => drawerGeneration,
      getCurrentDialogGeneration: () => dialogGenRef.current,
      getCurrentScopeKey: () => membershipIdRef.current,
    });
    const assertStillAdmitted = () =>
      isMutationTargetCurrent(userId, generationAtStart) && admitDialog();
    setLoading(true);
    try {
      await identityMutations.runWithStepUp({
        op: {
          kind: 'membership-role',
          action: 'MASTER_USER_MANAGEMENT',
          drawerGeneration,
          userId,
          operationKey,
          membershipId: membership.membershipId,
          payload: { idempotencyKey: operationKey, organizationRoleId: roleId },
        },
        assertStillAdmitted,
        onSuccess: async () => {
          if (!assertStillAdmitted()) return;
          operation.release();
          toast.success(t('master.securityAccess.governance.roleChange.success'));
          try {
            await onSuccess();
          } catch {
            onRefreshFailed?.();
          }
        },
      });
    } catch (err) {
      if (!isMutationTargetCurrent(userId, generationAtStart)) return;
      toast.error(t('master.securityAccess.governance.roleChange.failed'));
    } finally {
      if (isMutationTargetCurrent(userId, generationAtStart)) setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('master.securityAccess.governance.roleChange.title')}</DialogTitle>
        </DialogHeader>
        {rolesLoading && (
          <p className="text-xs text-muted-foreground">{t('master.securityAccess.common.loading')}</p>
        )}
        {rolesError && (
          <div className="space-y-1" data-testid="role-change-roles-error">
            <p className="text-xs text-destructive">
              {t('master.securityAccess.governance.membership.orgRolesRequired')}
            </p>
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0 text-xs"
              data-testid="role-change-roles-retry"
              onClick={() => setRolesLoadToken((n) => n + 1)}
            >
              {t('master.securityAccess.userDetail.readRefreshRetry')}
            </Button>
          </div>
        )}
        <Select value={roleId} onValueChange={setRoleId}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {roles.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('master.securityAccess.common.cancel')}
          </Button>
          <Button
            data-testid="membership-role-change-confirm"
            disabled={roleChangeConfirmDisabled}
            onClick={() => void submit()}
          >
            {t('master.securityAccess.common.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}