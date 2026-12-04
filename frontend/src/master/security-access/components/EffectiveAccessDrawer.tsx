import { useCallback, useEffect, useRef, useState } from 'react';
import { DetailDrawer } from '../../../components/patterns/detail-drawer';
import { SkeletonCard } from '../../../components/patterns/states';
import { StatusChip } from '../../../components/patterns';
import { Button } from '../../../components/ui/button';
import { api } from '../../../lib/api';
import { MasterErrorState } from '../../shell';
import {
  flattenModulePermissionEntries,
  formatEffectiveRoleVersionLabel,
} from '../governance-effective-permissions.util';
import type { GovernanceMembershipRoleAccessDto, GovernanceUserMembershipDto } from '../types';
import { useSecurityAccessPresentation } from '../useSecurityAccessPresentation';

interface Props {
  userId: string;
  membership: GovernanceUserMembershipDto | null;
  open: boolean;
  dataRevision?: number;
  onOpenChange: (open: boolean) => void;
}

export function EffectiveAccessDrawer({
  userId,
  membership,
  open,
  dataRevision = 0,
  onOpenChange,
}: Props) {
  const { t, accountStateLabel } = useSecurityAccessPresentation();
  const [data, setData] = useState<GovernanceMembershipRoleAccessDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAllAuthoritative, setShowAllAuthoritative] = useState(false);
  const fetchGenerationRef = useRef(0);

  const load = useCallback(() => {
    if (!open || !membership) return;
    const generation = ++fetchGenerationRef.current;
    const targetUserId = userId;
    const targetMembershipId = membership.membershipId;
    setLoading(true);
    setError(null);
    setData(null);
    setShowAllAuthoritative(false);
    void api.admin.securityAccess
      .getMembershipRoleAccess(targetUserId, targetMembershipId)
      .then((res) => {
        if (generation !== fetchGenerationRef.current) return;
        if (res.targetUserId !== targetUserId || res.membershipId !== targetMembershipId) return;
        setData(res);
      })
      .catch((e) => {
        if (generation !== fetchGenerationRef.current) return;
        setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (generation === fetchGenerationRef.current) setLoading(false);
      });
  }, [open, membership, userId]);

  useEffect(() => {
    if (!open || !membership) {
      fetchGenerationRef.current += 1;
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    load();
  }, [open, membership, userId, dataRevision, load]);

  const authoritativeEntries = flattenModulePermissionEntries(
    data?.permissions.authoritativeEffective as Record<string, unknown> | undefined,
  );
  const runtimeEntries = flattenModulePermissionEntries(
    data?.permissions.effective as Record<string, unknown> | undefined,
  );
  const displayedAuthoritative = showAllAuthoritative
    ? authoritativeEntries
    : authoritativeEntries.slice(0, 120);

  const overridesNotRuntimeEnforced = data?.permissions.overridesEnforcedByRuntimeAuthority === false;

  return (
    <DetailDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={t('master.securityAccess.governance.roleAccess.title')}
      description={membership?.organizationName}
      widthClassName="sm:max-w-lg"
    >
      {loading && <SkeletonCard className="h-40" />}
      {error && (
        <MasterErrorState
          title={t('master.securityAccess.governance.roleAccess.errorTitle')}
          error={error}
          onRetry={load}
        />
      )}
      {data && !loading && (
        <div className="space-y-4 text-xs" data-testid="effective-access-panel">
          <p className="text-muted-foreground" data-testid="effective-access-context-ids">
            {t('master.securityAccess.governance.roleAccess.contextIds', {
              userId: data.targetUserId,
              membershipId: data.membershipId,
            })}
          </p>
          <section data-testid="effective-access-status-row">
            <div className="flex flex-wrap gap-2">
              <StatusChip tone={data.organization.status === 'ACTIVE' ? 'success' : 'warning'}>
                {t('master.securityAccess.governance.roleAccess.organizationStatus', {
                  status: data.organization.status,
                })}
              </StatusChip>
              <StatusChip tone={data.globalIdentity.status === 'ACTIVE' ? 'success' : 'warning'}>
                {t('master.securityAccess.governance.roleAccess.globalIdentityStatus', {
                  status: accountStateLabel(data.globalIdentity.status),
                })}
              </StatusChip>
              <StatusChip tone={data.membership.status === 'ACTIVE' ? 'success' : 'neutral'}>
                {t('master.securityAccess.governance.roleAccess.membershipStatus', {
                  status: data.membership.status,
                })}
              </StatusChip>
              <StatusChip tone={data.permissions.membershipActive ? 'success' : 'warning'}>
                {data.permissions.membershipActive
                  ? t('master.securityAccess.governance.roleAccess.membershipActiveYes')
                  : t('master.securityAccess.governance.roleAccess.membershipActiveNo')}
              </StatusChip>
            </div>
          </section>
          <section>
            <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
              {t('master.securityAccess.governance.roleAccess.assignedRole')}
            </h4>
            <p>{data.organizationRole?.name ?? data.membership.membershipRole}</p>
          </section>
          {data.effectiveRoleVersion != null && (
            <section>
              <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
                {t('master.securityAccess.governance.roleAccess.effectiveVersion')}
              </h4>
              <p data-testid="effective-role-version-label">
                {formatEffectiveRoleVersionLabel(data.effectiveRoleVersion)}
              </p>
            </section>
          )}
          <section>
            <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
              {t('master.securityAccess.governance.roleAccess.usableAccess')}
            </h4>
            <p className="text-muted-foreground">
              {data.permissions.usableAccess
                ? t('master.securityAccess.governance.roleAccess.usableYes')
                : t('master.securityAccess.governance.roleAccess.usableNo')}
            </p>
          </section>
          {overridesNotRuntimeEnforced && (
            <p
              className="rounded-md border border-border/60 bg-muted/30 p-2 text-[10px] text-muted-foreground"
              data-testid="effective-access-override-limitation"
            >
              {t('master.securityAccess.governance.roleAccess.overrideLimitation')}
            </p>
          )}
          <section>
            <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
              {t('master.securityAccess.governance.roleAccess.authoritativeLabel')}
            </h4>
            <p className="mb-1 text-[10px] text-muted-foreground">
              {t('master.securityAccess.governance.roleAccess.authoritativeNote')}
            </p>
            {authoritativeEntries.length === 0 ? (
              <p className="text-muted-foreground">{t('master.securityAccess.governance.roleAccess.noPermissions')}</p>
            ) : (
              <ul className="max-h-48 list-inside list-disc overflow-y-auto" data-testid="authoritative-effective-list">
                {displayedAuthoritative.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
            {authoritativeEntries.length > 120 && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="mt-1 h-auto p-0 text-xs"
                onClick={() => setShowAllAuthoritative((v) => !v)}
              >
                {showAllAuthoritative
                  ? t('master.securityAccess.governance.roleAccess.showLess')
                  : t('master.securityAccess.governance.roleAccess.showAll', {
                      count: authoritativeEntries.length,
                    })}
              </Button>
            )}
          </section>
          <section data-testid="effective-access-runtime-section">
            <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
              {t('master.securityAccess.governance.roleAccess.runtimeGuard')}
            </h4>
            <p className="mb-1 text-[10px] text-muted-foreground">
              {t('master.securityAccess.governance.roleAccess.runtimeGuardNote')}
            </p>
            {runtimeEntries.length === 0 ? (
              <p className="text-muted-foreground">{t('master.securityAccess.governance.roleAccess.noPermissions')}</p>
            ) : (
              <ul className="max-h-32 list-inside list-disc overflow-y-auto" data-testid="runtime-effective-list">
                {runtimeEntries.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
          </section>
          {data.permissions.privilegedCapabilities.length > 0 && (
            <section data-testid="effective-access-privileged">
              <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
                {t('master.securityAccess.governance.roleAccess.privileged')}
              </h4>
              <ul className="list-inside list-disc">
                {data.permissions.privilegedCapabilities.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </section>
          )}
          {data.permissions.decisionReasons && data.permissions.decisionReasons.length > 0 && (
            <section data-testid="effective-access-decision-reasons">
              <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
                {t('master.securityAccess.governance.roleAccess.decisionReasons')}
              </h4>
              <ul className="list-inside list-disc">
                {data.permissions.decisionReasons.map((reason) => (
                  <li key={reason}>{t('master.securityAccess.governance.roleAccess.reasonEntry', { reason })}</li>
                ))}
              </ul>
            </section>
          )}
          {data.permissions.deniedCapabilities.length > 0 && (
            <section data-testid="effective-access-denied">
              <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
                {t('master.securityAccess.governance.roleAccess.denied')}
              </h4>
              <ul className="list-inside list-disc">
                {data.permissions.deniedCapabilities.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </DetailDrawer>
  );
}