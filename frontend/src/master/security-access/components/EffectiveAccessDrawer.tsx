import { useEffect, useState } from 'react';
import { DetailDrawer } from '../../../components/patterns/detail-drawer';
import { SkeletonCard } from '../../../components/patterns/states';
import { api } from '../../../lib/api';
import { MasterErrorState } from '../../shell';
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
  const requestKey = membership ? `${userId}:${membership.membershipId}` : '';

  useEffect(() => {
    if (!open || !membership) {
      setData(null);
      setError(null);
      return;
    }
    const captured = requestKey;
    setLoading(true);
    setError(null);
    void api.admin.securityAccess
      .getMembershipRoleAccess(userId, membership.membershipId)
      .then((res) => {
        if (captured !== requestKey) return;
        setData(res);
      })
      .catch((e) => {
        if (captured !== requestKey) return;
        setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (captured === requestKey) setLoading(false);
      });
  }, [open, membership, requestKey, userId]);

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
          onRetry={() => onOpenChange(false)}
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
          <section>
            <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
              {t('master.securityAccess.governance.roleAccess.effective')}
            </h4>
            <p className="mb-2 text-muted-foreground">
              {data.permissions.usableAccess
                ? t('master.securityAccess.governance.roleAccess.usableYes')
                : t('master.securityAccess.governance.roleAccess.usableNo')}
            </p>
            <ul className="max-h-48 list-inside list-disc overflow-y-auto">
              {data.permissions.authoritativeEffective.slice(0, 80).map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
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