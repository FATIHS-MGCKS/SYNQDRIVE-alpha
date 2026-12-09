import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { StatusChip } from '../../../components/patterns';
import { Button } from '../../../components/ui/button';
import { parseHttpErrorCodeFromUnknown } from '../../../lib/http-error-code';
import type { MasterIdentityPrivilegedMutations } from '../useMasterIdentityPrivilegedMutations';
import { useConfirmedOperationId } from '../useConfirmedOperationId';
import { governanceErrorTranslationKey } from '../governance-error-presentation';
import type {
  GovernanceGlobalLifecycleAction,
  GovernanceUserDetailDto,
} from '../types';
import { useSecurityAccessPresentation } from '../useSecurityAccessPresentation';
import { PrivilegeActionDialog } from './PrivilegeActionDialog';
import {
  createPrivilegedDialogAdmission,
  type PrivilegedDialogOrigin,
} from '../master-security-dialog-admission';

const ACTION_MAP: Record<
  GovernanceGlobalLifecycleAction,
  'deactivate' | 'suspend' | 'reactivate' | null
> = {
  GLOBAL_DEACTIVATE: 'deactivate',
  GLOBAL_SUSPEND: 'suspend',
  GLOBAL_REACTIVATE: 'reactivate',
};

type PendingKind = 'deactivate' | 'suspend' | 'reactivate';

interface Props {
  userId: string;
  detail: GovernanceUserDetailDto;
  drawerGeneration: number;
  identityMutations?: MasterIdentityPrivilegedMutations;
  isMutationTargetCurrent: (targetId: string, generationAtStart: number) => boolean;
  onChanged: () => void | Promise<void>;
  onRefreshFailed?: () => void;
}

export function GlobalAccountLifecyclePanel({
  userId,
  detail,
  drawerGeneration,
  identityMutations,
  isMutationTargetCurrent,
  onChanged,
  onRefreshFailed,
}: Props) {
  const { t, accountStateLabel } = useSecurityAccessPresentation();
  const lifecycle = detail.globalAccountLifecycle;
  const [pending, setPending] = useState<PendingKind | null>(null);
  const [loading, setLoading] = useState(false);
  const operation = useConfirmedOperationId();
  const dialogGenRef = useRef(0);
  const dialogOriginRef = useRef<PrivilegedDialogOrigin | null>(null);
  const identityMutationsRef = useRef(identityMutations);
  identityMutationsRef.current = identityMutations;

  const globalStatus = lifecycle?.globalAccountStatus ?? detail.globalAccountStatus;

  const beginPending = (kind: PendingKind) => {
    dialogGenRef.current += 1;
    dialogOriginRef.current = {
      userId,
      drawerGeneration,
      dialogGeneration: dialogGenRef.current,
    };
    operation.arm(`global-${kind}`);
    setPending(kind);
  };

  const runMutation = async (kind: PendingKind, reason: string) => {
    if (!identityMutations) return;
    const generationAtStart = drawerGeneration;
    const operationKey = operation.peek() ?? operation.requireArmed(`global-${kind}`);
    const admitDialog = createPrivilegedDialogAdmission({
      origin: dialogOriginRef.current,
      isDialogOpen: () => Boolean(pending),
      getCurrentUserId: () => userId,
      getCurrentDrawerGeneration: () => drawerGeneration,
      getCurrentDialogGeneration: () => dialogGenRef.current,
    });
    setLoading(true);
    try {
      await identityMutations.runWithStepUp({
        op: {
          kind: 'global-lifecycle',
          action: 'MASTER_USER_MANAGEMENT',
          drawerGeneration,
          userId,
          operationKey,
          lifecycle: kind,
          payload: { idempotencyKey: operationKey, reason: reason || undefined },
        },
        assertStillAdmitted: () =>
          isMutationTargetCurrent(userId, generationAtStart) && admitDialog(),
        onSuccess: async () => {
          if (!isMutationTargetCurrent(userId, generationAtStart)) return;
          operation.release();
          toast.success(t(`master.securityAccess.governance.global.${kind}.success`));
          setPending(null);
          try {
            await onChanged();
          } catch {
            onRefreshFailed?.();
          }
        },
      });
    } catch (err) {
      if (!isMutationTargetCurrent(userId, generationAtStart)) return;
      const code = parseHttpErrorCodeFromUnknown(err);
      const msgKey = governanceErrorTranslationKey(code);
      if (code && classifyDefinitive(code)) {
        operation.release();
      }
      toast.error(
        msgKey ? t(msgKey) : t(`master.securityAccess.governance.global.${kind}.failed`),
      );
    } finally {
      if (isMutationTargetCurrent(userId, generationAtStart)) setLoading(false);
    }
  };

  function classifyDefinitive(code: string): boolean {
    return !['STEP_UP_REQUIRED'].includes(code);
  }

  if (!lifecycle) {
    return (
      <section
        className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive"
        data-testid="global-account-lifecycle-read-error"
      >
        {t('master.securityAccess.governance.lifecycleReadError')}
      </section>
    );
  }

  const permitted = lifecycle.lifecycleActionsPermitted ?? [];
  const orgAccessUsable = lifecycle.organizationAccessUsable;

  return (
    <section data-testid="global-account-lifecycle-panel">
      <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
        {t('master.securityAccess.governance.section.globalAccount')}
      </h3>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <StatusChip tone={globalStatus === 'ACTIVE' ? 'success' : globalStatus === 'SUSPENDED' ? 'warning' : 'neutral'}>
          {t('master.securityAccess.governance.global.status', {
            status: accountStateLabel(globalStatus),
          })}
        </StatusChip>
        <StatusChip tone={lifecycle.globalAccountEligible ? 'success' : 'neutral'}>
          {lifecycle.globalAccountEligible
            ? t('master.securityAccess.governance.global.eligibleYes')
            : t('master.securityAccess.governance.global.eligibleNo')}
        </StatusChip>
        <StatusChip tone={orgAccessUsable ? 'success' : 'warning'}>
          {orgAccessUsable
            ? t('master.securityAccess.governance.global.orgAccessUsableYes')
            : t('master.securityAccess.governance.global.orgAccessUsableNo')}
        </StatusChip>
        <StatusChip tone={lifecycle.hasActiveMembershipRows ? 'success' : 'neutral'}>
          {lifecycle.hasActiveMembershipRows
            ? t('master.securityAccess.governance.global.activeMembershipYes')
            : t('master.securityAccess.governance.global.activeMembershipNo')}
        </StatusChip>
        <span className="text-muted-foreground">
          {t('master.securityAccess.governance.global.membershipHint')}
        </span>
      </div>
      <MotionApproveActions permitted={permitted} t={t} pending={pending} onBegin={beginPending} />
      {pending && (
        <PrivilegeActionDialog
          open={Boolean(pending)}
          onOpenChange={(open) => {
            if (!open) {
              identityMutationsRef.current?.clearPendingIf((op) => op.kind === 'global-lifecycle');
              setPending(null);
              if (!loading) operation.release();
              dialogOriginRef.current = null;
            }
          }}
          title={t(`master.securityAccess.governance.global.${pending}.title`)}
          description={t(`master.securityAccess.governance.global.${pending}.description`)}
          category={pending === 'reactivate' ? 'sensitive' : 'high-risk'}
          requireReason={pending !== 'reactivate'}
          minReasonLength={10}
          confirmLabel={t(`master.securityAccess.governance.global.${pending}.confirm`)}
          loading={loading}
          onConfirm={(reason) => runMutation(pending, reason)}
        />
      )}
    </section>
  );
}

function MotionApproveActions({
  permitted,
  t,
  pending,
  onBegin,
}: {
  permitted: GovernanceGlobalLifecycleAction[];
  t: ReturnType<typeof useSecurityAccessPresentation>['t'];
  pending: PendingKind | null;
  onBegin: (kind: PendingKind) => void;
}) {
  const buttons = permitted
    .map((a) => ACTION_MAP[a])
    .filter((k): k is PendingKind => k != null);

  if (buttons.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">{t('master.securityAccess.governance.global.noActions')}</p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {buttons.map((kind) => (
        <Button
          key={kind}
          type="button"
          size="sm"
          variant={kind === 'reactivate' ? 'default' : 'destructive'}
          disabled={Boolean(pending)}
          onClick={() => onBegin(kind)}
          data-testid={`global-lifecycle-${kind}`}
        >
          {t(`master.securityAccess.governance.global.${kind}.action`)}
        </Button>
      ))}
    </div>
  );
}