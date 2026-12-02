import { useCallback, useEffect, useRef, useState } from 'react';
import { DetailDrawer } from '../../../components/patterns/detail-drawer';
import { SkeletonCard } from '../../../components/patterns/states';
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
  onOpenChange: (open: boolean) => void;
}

export function EffectiveAccessDrawer({ userId, membership, open, onOpenChange }: Props) {
  const { t } = useSecurityAccessPresentation();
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
  }, [open, membership, userId, load]);

  const authoritativeEntries = flattenModulePermissionEntries(
    data?.permissions.authoritativeEffective as Record<string, unknown> | undefined,
  );
  const runtimeEntries = flattenModulePermissionEntries(
    data?.permissions.effective as Record<string, unknown> | undefined,
  );
  const displayedAuthoritative = showAllAuthoritative
    ? authoritativeEntries
    : authoritativeEntries.slice(0, 120);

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
              <p>{formatEffectiveRoleVersionLabel(data.effectiveRoleVersion)}</p>
            </section>
          )}
          <section>
            <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
              {t('master.securityAccess.governance.roleAccess.effective')}
            </h4>
            <p className="mb-2 text-muted-foreground">
              {data.permissions.usableAccess
                ? t('master.securityAccess.governance.roleAccess.usableYes')
                : t('master.securityAccess.governance.roleAccess.usableNo')}
            </p>
            <p className="mb-1 text-[10px] text-muted-foreground">
              {t('master.securityAccess.governance.roleAccess.authoritativeNote')}
            </p>
            <ul className="max-h-48 list-inside list-disc overflow-y-auto" data-testid="authoritative-effective-list">
              {displayedAuthoritative.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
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
          {runtimeEntries.length > 0 && (
            <section>
              <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
                {t('master.securityAccess.governance.roleAccess.runtimeGuard')}
              </h4>
              <p className="mb-1 text-[10px] text-muted-foreground">
                {t('master.securityAccess.governance.roleAccess.runtimeGuardNote')}
              </p>
              <ul className="max-h-32 list-inside list-disc overflow-y-auto">
                {runtimeEntries.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </section>
          )}
          {data.permissions.deniedCapabilities.length > 0 && (
            <section>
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