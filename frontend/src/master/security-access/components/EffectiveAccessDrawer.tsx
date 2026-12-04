import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { DetailDrawer } from '../../../components/patterns/detail-drawer';
import { SkeletonCard } from '../../../components/patterns/states';
import { StatusChip } from '../../../components/patterns';
import { Button } from '../../../components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../../../components/ui/collapsible';
import { api } from '../../../lib/api';
import { MasterErrorState } from '../../shell';
import {
  flattenModulePermissionEntries,
  formatEffectiveRoleVersionLabel,
} from '../governance-effective-permissions.util';
import { validateMembershipRoleAccessResponse } from '../role-access-response-validation';
import type { GovernanceMembershipRoleAccessDto, GovernanceUserMembershipDto } from '../types';
import { useSecurityAccessPresentation } from '../useSecurityAccessPresentation';

interface Props {
  userId: string;
  membership: GovernanceUserMembershipDto | null;
  open: boolean;
  dataRevision?: number;
  onOpenChange: (open: boolean) => void;
}

function PermissionListSection({
  testId,
  title,
  note,
  entries,
  defaultOpen = false,
}: {
  testId: string;
  title: string;
  note?: string;
  entries: string[];
  defaultOpen?: boolean;
}) {
  const { t } = useSecurityAccessPresentation();
  const [showAll, setShowAll] = useState(false);
  const displayed = showAll ? entries : entries.slice(0, 80);

  const body = (
    <div className="space-y-1" data-testid={testId}>
      {note && <p className="text-[10px] text-muted-foreground">{note}</p>}
      {entries.length === 0 ? (
        <p className="text-muted-foreground">{t('master.securityAccess.governance.roleAccess.noPermissions')}</p>
      ) : (
        <>
          <ul className="max-h-40 list-inside list-disc overflow-y-auto">
            {displayed.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          {entries.length > 80 && (
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0 text-xs"
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll
                ? t('master.securityAccess.governance.roleAccess.showLess')
                : t('master.securityAccess.governance.roleAccess.showAll', { count: entries.length })}
            </Button>
          )}
        </>
      )}
    </div>
  );

  return (
    <Collapsible defaultOpen={defaultOpen}>
      <CollapsibleTrigger className="flex w-full items-center justify-between py-1 text-left">
        <h4 className="font-semibold uppercase text-muted-foreground">{title}</h4>
        <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-1">{body}</CollapsibleContent>
    </Collapsible>
  );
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
  const fetchGenerationRef = useRef(0);

  const load = useCallback(() => {
    if (!open || !membership) return;
    const generation = ++fetchGenerationRef.current;
    const targetUserId = userId;
    const targetMembershipId = membership.membershipId;
    const organizationId = membership.organizationId;
    setLoading(true);
    setError(null);
    setData(null);
    void api.admin.securityAccess
      .getMembershipRoleAccess(targetUserId, targetMembershipId)
      .then((res) => {
        if (generation !== fetchGenerationRef.current) return;
        const mismatch = validateMembershipRoleAccessResponse(res, {
          targetUserId,
          membershipId: targetMembershipId,
          organizationId,
        });
        if (mismatch) {
          setError(t('master.securityAccess.governance.roleAccess.responseMismatch', { code: mismatch }));
          return;
        }
        setData(res);
      })
      .catch((e) => {
        if (generation !== fetchGenerationRef.current) return;
        setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (generation === fetchGenerationRef.current) setLoading(false);
      });
  }, [open, membership, userId, t]);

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

  const perms = data?.permissions;
  const configuredAssignedEntries = flattenModulePermissionEntries(
    perms?.configuredAssigned as Record<string, unknown> | undefined,
  );
  const roleVersionDerivedEntries = flattenModulePermissionEntries(
    (perms?.roleVersionDerived ?? undefined) as Record<string, unknown> | undefined,
  );
  const overrideProjectionEntries = flattenModulePermissionEntries(
    perms?.configuredOverrideProjection as Record<string, unknown> | undefined,
  );
  const authoritativeEntries = flattenModulePermissionEntries(
    perms?.authoritativeEffective as Record<string, unknown> | undefined,
  );
  const runtimeSource =
    (perms?.runtimeGuardEffective as Record<string, unknown> | undefined) ??
    (perms?.effective as Record<string, unknown> | undefined);
  const runtimeEntries = flattenModulePermissionEntries(runtimeSource);

  const overridesNotRuntimeEnforced = perms?.overridesEnforcedByRuntimeAuthority === false;
  const inactiveOverrides = perms?.storedInactiveOverrides ?? [];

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
        <div className="space-y-3 text-xs" data-testid="effective-access-panel">
          <section data-testid="effective-access-identity-context">
            <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
              {t('master.securityAccess.governance.roleAccess.identityContext')}
            </h4>
            <p className="text-muted-foreground" data-testid="effective-access-context-ids">
              {t('master.securityAccess.governance.roleAccess.contextIds', {
                userId: data.targetUserId,
                membershipId: data.membershipId,
              })}
            </p>
            <p className="text-muted-foreground">{data.organization.name}</p>
          </section>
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
              {typeof data.permissions.runtimeMembershipActive === 'boolean' && (
                <StatusChip tone={data.permissions.runtimeMembershipActive ? 'success' : 'warning'}>
                  {data.permissions.runtimeMembershipActive
                    ? t('master.securityAccess.governance.roleAccess.runtimeMembershipActiveYes')
                    : t('master.securityAccess.governance.roleAccess.runtimeMembershipActiveNo')}
                </StatusChip>
              )}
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
          <PermissionListSection
            testId="configured-assigned-list"
            title={t('master.securityAccess.governance.roleAccess.configuredAssigned')}
            entries={configuredAssignedEntries}
          />
          <PermissionListSection
            testId="role-version-derived-list"
            title={t('master.securityAccess.governance.roleAccess.roleVersionDerived')}
            entries={roleVersionDerivedEntries}
          />
          <PermissionListSection
            testId="configured-override-projection-list"
            title={t('master.securityAccess.governance.roleAccess.configuredOverrideProjection')}
            entries={overrideProjectionEntries}
          />
          <PermissionListSection
            testId="authoritative-effective-list"
            title={t('master.securityAccess.governance.roleAccess.authoritativeLabel')}
            note={t('master.securityAccess.governance.roleAccess.authoritativeNote')}
            entries={authoritativeEntries}
            defaultOpen
          />
          <section data-testid="effective-access-runtime-section">
            <PermissionListSection
              testId="runtime-effective-list"
              title={t('master.securityAccess.governance.roleAccess.runtimeGuard')}
              note={t('master.securityAccess.governance.roleAccess.runtimeGuardNote')}
              entries={runtimeEntries}
              defaultOpen
            />
          </section>
          <section data-testid="effective-access-restrictions-scopes">
            <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
              {t('master.securityAccess.governance.roleAccess.restrictionsAndScopes')}
            </h4>
            {(perms?.stationScope ?? data.membership.stationScope) && (
              <p>
                {t('master.securityAccess.governance.roleAccess.stationScope', {
                  scope: String(perms?.stationScope ?? data.membership.stationScope),
                })}
              </p>
            )}
            {(perms?.effectiveStationIds?.length ?? 0) > 0 && (
              <ul className="list-inside list-disc" data-testid="effective-station-ids">
                {perms!.effectiveStationIds!.map((id) => (
                  <li key={id}>{id}</li>
                ))}
              </ul>
            )}
            {(perms?.fieldAgentAccess != null || data.membership.fieldAgentAccess != null) && (
              <p data-testid="field-agent-access">
                {t('master.securityAccess.governance.roleAccess.fieldAgentAccess', {
                  value: String(perms?.fieldAgentAccess ?? data.membership.fieldAgentAccess),
                })}
              </p>
            )}
            {perms?.platformBypass === true && (
              <p className="text-amber-600" data-testid="platform-bypass-reported">
                {t('master.securityAccess.governance.roleAccess.platformBypass')}
              </p>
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
          {inactiveOverrides.length > 0 && (
            <section data-testid="effective-access-inactive-overrides">
              <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
                {t('master.securityAccess.governance.roleAccess.storedInactiveOverrides')}
              </h4>
              <ul className="list-inside list-disc">
                {inactiveOverrides.map((o) => (
                  <li key={o.id}>
                    {t('master.securityAccess.governance.roleAccess.inactiveOverrideEntry', {
                      moduleKey: o.moduleKey,
                      effect: o.effect,
                    })}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {overridesNotRuntimeEnforced && (
            <section data-testid="effective-access-override-limitation">
              <h4 className="mb-1 font-semibold uppercase text-muted-foreground">
                {t('master.securityAccess.governance.roleAccess.runtimeLimitations')}
              </h4>
              <p className="rounded-md border border-border/60 bg-muted/30 p-2 text-[10px] text-muted-foreground">
                {t('master.securityAccess.governance.roleAccess.overrideLimitation')}
              </p>
            </section>
          )}
        </div>
      )}
    </DetailDrawer>
  );
}