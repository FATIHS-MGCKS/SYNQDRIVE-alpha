import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { RefreshCw, ShieldOff, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DetailDrawer } from '../../../components/patterns/detail-drawer';
import { StatusChip, DataTable } from '../../../components/patterns';
import type { DataTableColumn } from '../../../components/patterns';
import { SkeletonCard } from '../../../components/patterns/states';
import { Button } from '../../../components/ui/button';
import { api } from '../../../lib/api';
import { newIdempotencyKey } from '../../../lib/mfa';
import { useSecurityUserDetail } from '../useSecurityAccess';
import type { GovernanceUserSessionDto } from '../types';
import { useSecurityAccessPresentation } from '../useSecurityAccessPresentation';
import {
  attentionCodeIcon,
  attentionCodeTone,
  mfaStateIcon,
  mfaStateTone,
} from '../security-access.utils';
import { MasterErrorState } from '../../shell';
import { PrivilegeActionDialog } from './PrivilegeActionDialog';
import { GlobalProfileEditPanel } from './GlobalProfileEditPanel';
import { GlobalAccountLifecyclePanel } from './GlobalAccountLifecyclePanel';
import { MembershipGovernanceSection } from './MembershipGovernanceSection';
import type { MasterIdentityPrivilegedMutations } from '../useMasterIdentityPrivilegedMutations';
import { useConfirmedOperationId } from '../useConfirmedOperationId';
import { parseHttpErrorCodeFromUnknown } from '../../../lib/http-error-code';
import { isAmbiguousPrivilegedTransportFailure } from '../master-security-privileged-retry';
import { PrivilegedOperationRecoveryBanner } from './PrivilegedOperationRecoveryBanner';
import {
  clearGovernedDeletionUnresolved,
  getGovernedDeletionUnresolvedStoreRevision,
  getUnresolvedGovernedDeletion,
  subscribeGovernedDeletionUnresolved,
} from '../governed-deletion-unresolved-store';
import {
  createPrivilegedDialogAdmission,
  type PrivilegedDialogOrigin,
} from '../master-security-dialog-admission';
import type { GovernanceAuthoritativeRefreshScope } from '../security-access-authoritative-refresh';
import {
  REFRESH_AFTER_GLOBAL_LIFECYCLE,
  REFRESH_AFTER_MEMBERSHIP_CHANGE,
  REFRESH_AFTER_MFA_RESET,
  REFRESH_AFTER_PROFILE_SAVE,
  REFRESH_AFTER_REVOKE_ALL,
  REFRESH_AFTER_SESSION_REVOKE,
  REFRESH_AFTER_USER_DELETE,
} from '../security-access-authoritative-refresh';
import type {
  AuthoritativeAttentionReadResult,
  AuthoritativeUsersListReadResult,
} from '../security-access-read-result';

interface UserDetailDrawerProps {
  userId: string | null;
  contextLabel?: string;
  onClose: () => void;
  onOpenAudit?: (auditId: string) => void;
  onOpenOrganization?: (orgId: string) => void;
  onUserDeleted?: () => void;
  identityMutations: MasterIdentityPrivilegedMutations;
  onUsersListRefresh?: () => Promise<AuthoritativeUsersListReadResult | void>;
  onAttentionRefresh?: () => Promise<AuthoritativeAttentionReadResult | void>;
}

export function UserDetailDrawer({
  userId,
  contextLabel,
  onClose,
  onOpenAudit,
  onOpenOrganization,
  onUserDeleted,
  identityMutations,
  onUsersListRefresh,
  onAttentionRefresh,
}: UserDetailDrawerProps) {
  const { t, mfaStateLabel, attentionCodeLabel, accountStateLabel, platformRoleLabel, formatRelative, loadError } =
    useSecurityAccessPresentation();
  const {
    detail,
    sessions,
    loading,
    sessionsLoading,
    sessionsError,
    error,
    refresh,
    refreshAuthoritative,
    refreshSessions,
    refreshSessionsAuthoritative,
    detailAuthoritativeStale,
    detailRefreshError,
  } = useSecurityUserDetail(userId, loadError);
  const detailAuthoritativeStaleRef = useRef(detailAuthoritativeStale);
  detailAuthoritativeStaleRef.current = detailAuthoritativeStale;
  const lastRefreshScopeRef = useRef<GovernanceAuthoritativeRefreshScope | null>(null);
  const recoveryBindingRef = useRef<{ userId: string; generation: number } | null>(null);
  const refreshRecoveryEpochRef = useRef(0);
  const [readRecoveryInFlight, setReadRecoveryInFlight] = useState(false);
  const [readRefreshRecoveryOpen, setReadRefreshRecoveryOpen] = useState(false);
  const [mfaResetOpen, setMfaResetOpen] = useState(false);
  const mfaResetOperation = useConfirmedOperationId();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const deleteOperation = useConfirmedOperationId();
  const [revokeAllOpen, setRevokeAllOpen] = useState(false);
  const revokeAllOperation = useConfirmedOperationId();
  const [actionLoading, setActionLoading] = useState(false);
  const [stepUpUiOpen, setStepUpUiOpen] = useState(false);
  const [unresolvedDeleteRevision, setUnresolvedDeleteRevision] = useState(0);
  const mfaDialogOriginRef = useRef<PrivilegedDialogOrigin | null>(null);
  const deleteDialogOriginRef = useRef<PrivilegedDialogOrigin | null>(null);
  const revokeAllDialogOriginRef = useRef<PrivilegedDialogOrigin | null>(null);
  const mfaDialogGenRef = useRef(0);
  const deleteDialogGenRef = useRef(0);
  const revokeAllDialogGenRef = useRef(0);

  useEffect(() => {
    const onStepUp = () => setStepUpUiOpen(true);
    const onSettled = () => setStepUpUiOpen(false);
    window.addEventListener('synqdrive:step-up-required', onStepUp);
    window.addEventListener('synqdrive:step-up-settled', onSettled);
    return () => {
      window.removeEventListener('synqdrive:step-up-required', onStepUp);
      window.removeEventListener('synqdrive:step-up-settled', onSettled);
    };
  }, []);
  const targetUserIdRef = useRef<string | null>(userId);
  targetUserIdRef.current = userId;
  const drawerGenerationRef = useRef(0);
  const [drawerGeneration, setDrawerGeneration] = useState(0);

  const clearPendingRef = useRef(identityMutations.clearPending);
  clearPendingRef.current = identityMutations.clearPending;
  const getPendingKindRef = useRef(identityMutations.getPendingRetentionKind);
  getPendingKindRef.current = identityMutations.getPendingRetentionKind;

  const prevUserIdRef = useRef<string | null>(null);
  useEffect(() => {
    const prevUserId = prevUserIdRef.current;
    prevUserIdRef.current = userId;
    drawerGenerationRef.current += 1;
    setDrawerGeneration(drawerGenerationRef.current);
    setMfaResetOpen(false);
    setDeleteOpen(false);
    setRevokeAllOpen(false);
    setActionLoading(false);
    mfaResetOperation.release();
    revokeAllOperation.release();
    deleteOperation.release();
    mfaDialogOriginRef.current = null;
    deleteDialogOriginRef.current = null;
    revokeAllDialogOriginRef.current = null;
    const clearStepUpPendingOnly = () => {
      if (getPendingKindRef.current() === 'STEP_UP') {
        clearPendingRef.current();
      }
    };
    if (!userId) {
      clearStepUpPendingOnly();
      if (prevUserId) {
        window.dispatchEvent(new CustomEvent('synqdrive:step-up-origin-invalidated'));
      }
    } else if (prevUserId && prevUserId !== userId) {
      clearStepUpPendingOnly();
      window.dispatchEvent(new CustomEvent('synqdrive:step-up-origin-invalidated'));
    }
    setReadRefreshRecoveryOpen(false);
    recoveryBindingRef.current = null;
    refreshRecoveryEpochRef.current += 1;
  }, [userId]);

  const mfaResetPendingForDrawerRef = useRef(false);
  useEffect(() => {
    const pending = Boolean(
      userId &&
        identityMutations.isPendingFor(
          (op) =>
            op.kind === 'mfa-reset' &&
            op.userId === userId &&
            op.drawerGeneration === drawerGenerationRef.current,
        ),
    );
    if (mfaResetPendingForDrawerRef.current && !pending) {
      mfaResetOperation.release();
    }
    mfaResetPendingForDrawerRef.current = pending;
  }, [userId, identityMutations.pendingRevision, mfaResetOperation, identityMutations]);

  const isMutationTargetCurrent = (targetId: string, generationAtStart: number) =>
    targetUserIdRef.current === targetId && drawerGenerationRef.current === generationAtStart;

  const isGovernanceMutationTargetCurrent = (targetId: string, generationAtStart: number) =>
    isMutationTargetCurrent(targetId, generationAtStart) && !detailAuthoritativeStaleRef.current;

  const isPrivilegedMutationTargetCurrent = (targetId: string, generationAtStart: number) =>
    isMutationTargetCurrent(targetId, generationAtStart) && !detailAuthoritativeStaleRef.current;

  const notifyRefreshFailed = () => {
    toast.error(t('master.securityAccess.governance.privileged.refreshFailed'));
  };

  const openReadRefreshRecovery = () => {
    if (!userId) return;
    recoveryBindingRef.current = { userId, generation: drawerGenerationRef.current };
    refreshRecoveryEpochRef.current += 1;
    setReadRefreshRecoveryOpen(true);
  };

  const recoveryBindingMatches = () =>
    Boolean(
      userId &&
        recoveryBindingRef.current &&
        recoveryBindingRef.current.userId === userId &&
        recoveryBindingRef.current.generation === drawerGenerationRef.current,
    );

  const runAuthoritativeRefresh = async (
    scope: GovernanceAuthoritativeRefreshScope,
    options?: { afterMutation?: boolean },
  ): Promise<boolean> => {
    const targetAtStart = userId;
    const generationAtStart = drawerGenerationRef.current;
    const recoveryEpochAtStart = refreshRecoveryEpochRef.current;
    if (!targetAtStart) return true;
    lastRefreshScopeRef.current = scope;
    const preserveDetail = Boolean(options?.afterMutation);
    let readFailed = false;
    if (scope.detail) {
      const detailResult = await refreshAuthoritative({ preserveDetailOnError: preserveDetail });
      if (detailResult.status === 'stale' || detailResult.targetUserId !== targetAtStart) {
        return false;
      }
      if (detailResult.status === 'failed' || detailResult.status === 'not_found') {
        readFailed = true;
      }
    }
    if (scope.sessions) {
      const sessionsResult = await refreshSessionsAuthoritative();
      if (sessionsResult.status === 'stale') {
        return false;
      }
      if (
        sessionsResult.status !== 'not_required' &&
        sessionsResult.targetUserId !== targetAtStart
      ) {
        return false;
      }
      if (sessionsResult.status === 'failed') readFailed = true;
    }
    if (scope.usersList && onUsersListRefresh) {
      const listResult = await onUsersListRefresh();
      if (listResult && listResult.status === 'failed') readFailed = true;
    }
    if (scope.attention && onAttentionRefresh) {
      const attentionResult = await onAttentionRefresh();
      if (attentionResult && attentionResult.status === 'failed') readFailed = true;
    }
    if (
      targetUserIdRef.current !== targetAtStart ||
      drawerGenerationRef.current !== generationAtStart ||
      refreshRecoveryEpochRef.current !== recoveryEpochAtStart
    ) {
      return false;
    }
    if (readFailed) {
      openReadRefreshRecovery();
      notifyRefreshFailed();
      return false;
    }
    if (recoveryBindingMatches()) {
      setReadRefreshRecoveryOpen(false);
    }
    return true;
  };

  const recoveryReadAdmissionRef = useRef(false);

  const retryReadRefreshOnly = async () => {
    if (recoveryReadAdmissionRef.current || readRecoveryInFlight || !recoveryBindingMatches()) return;
    const scope = lastRefreshScopeRef.current;
    if (!scope) return;
    recoveryReadAdmissionRef.current = true;
    setReadRecoveryInFlight(true);
    try {
      await runAuthoritativeRefresh(scope, { afterMutation: true });
    } finally {
      recoveryReadAdmissionRef.current = false;
      setReadRecoveryInFlight(false);
    }
  };

  const handleGovernanceChanged = async (
    scope: GovernanceAuthoritativeRefreshScope = REFRESH_AFTER_MEMBERSHIP_CHANGE,
  ) => {
    await runAuthoritativeRefresh(scope, { afterMutation: true });
  };

  const reconcileDeletionOutcome = async () => {
    if (!userId) return;
    const targetUserId = userId;
    const result = await refreshAuthoritative();
    if (result.status === 'stale' || result.targetUserId !== targetUserId) return;
    if (result.status === 'failed') {
      notifyRefreshFailed();
      return;
    }
    toast.info(t('master.securityAccess.userDetail.delete.reconcileInconclusive'));
    setUnresolvedDeleteRevision((n) => n + 1);
  };

  useSyncExternalStore(
    subscribeGovernedDeletionUnresolved,
    getGovernedDeletionUnresolvedStoreRevision,
    getGovernedDeletionUnresolvedStoreRevision,
  );
  const unresolvedDeletion = userId ? getUnresolvedGovernedDeletion(userId) : null;
  const deleteOutcomeUnresolved = Boolean(unresolvedDeletion);
  void unresolvedDeleteRevision;

  const sessionRevokeIdsRef = useRef<Map<string, string>>(new Map());

  const profileStepUpStacked =
    stepUpUiOpen ||
    (Boolean(userId) &&
      Boolean(
        identityMutations?.isPendingFor(
          (op) => op.kind === 'profile' && op.userId === userId && op.drawerGeneration === drawerGeneration,
        ),
      ));

  const boundDetail = detail && userId && detail.id === userId ? detail : null;
  const boundSessions = userId && boundDetail ? sessions : [];
  const targetReady = Boolean(userId && boundDetail && !loading && !detailAuthoritativeStale);
  const showStaleDetail = Boolean(boundDetail && detailAuthoritativeStale);

  const hasIdentityStepUpPendingForDrawer = () =>
    Boolean(
      userId &&
        identityMutations?.getPendingRetentionKind() === 'STEP_UP' &&
        identityMutations.isPendingFor((op) => {
          if (op.kind === 'create' || op.kind === 'profile') return false;
          return op.userId === userId && op.drawerGeneration === drawerGenerationRef.current;
        }),
    );

  const refreshDetailFromFooter = () => {
    if (hasIdentityStepUpPendingForDrawer()) {
      void runAuthoritativeRefresh(
        { detail: true, sessions: false, usersList: false, attention: false },
        { afterMutation: true },
      );
      return;
    }
    void refresh();
  };

  const MfaIcon = boundDetail ? mfaStateIcon(boundDetail.mfaState) : ShieldOff;

  const sessionColumns = useMemo<DataTableColumn<GovernanceUserSessionDto>[]>(
    () => [
      {
        key: 'device',
        header: t('master.securityAccess.own.columns.device'),
        cell: (s) => (
          <div>
            <p className="text-xs font-medium">{s.device || s.browser || t('master.securityAccess.common.unknown')}</p>
            <p className="text-[10px] text-muted-foreground">{s.os}</p>
          </div>
        ),
      },
      {
        key: 'ip',
        header: t('master.securityAccess.own.columns.ip'),
        cell: (s) => <span className="text-xs font-mono text-muted-foreground">{s.ipAddress}</span>,
      },
      {
        key: 'last',
        header: t('master.securityAccess.own.columns.lastActivity'),
        cell: (s) => (
          <span className="text-xs text-muted-foreground">{formatRelative(s.lastUsedAt ?? s.createdAt)}</span>
        ),
      },
      {
        key: 'action',
        header: '',
        cell: (s) =>
          !s.current ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs"
              disabled={!targetReady}
              onClick={async () => {
                const generationAtStart = drawerGenerationRef.current;
                const targetId = targetUserIdRef.current;
                if (!targetId || !boundDetail || boundDetail.id !== targetId) return;
                let sessionOpId = sessionRevokeIdsRef.current.get(s.id);
                if (!sessionOpId) {
                  sessionOpId = newIdempotencyKey('sess-revoke');
                  sessionRevokeIdsRef.current.set(s.id, sessionOpId);
                }
                try {
                  await identityMutations.runWithStepUp({
                    op: {
                      kind: 'session-revoke',
                      action: 'REVOKE_OTHER_USER_SESSIONS',
                      drawerGeneration: generationAtStart,
                      userId: targetId,
                      operationKey: sessionOpId,
                      sessionId: s.id,
                      securityOperationId: sessionOpId,
                    },
                    assertStillAdmitted: () => isPrivilegedMutationTargetCurrent(targetId, generationAtStart),
                    onSuccess: async () => {
                      if (!isMutationTargetCurrent(targetId, generationAtStart)) return;
                      sessionRevokeIdsRef.current.delete(s.id);
                      toast.success(t('master.securityAccess.userDetail.toast.sessionEnded'));
                      await runAuthoritativeRefresh(REFRESH_AFTER_SESSION_REVOKE, { afterMutation: true });
                    },
                  });
                } catch {
                  if (!isMutationTargetCurrent(targetId, generationAtStart)) return;
                  toast.error(t('master.securityAccess.userDetail.toast.sessionEndFailed'));
                }
              }}
            >
              {t('master.securityAccess.own.endSession')}
            </Button>
          ) : null,
      },
    ],
    [boundDetail, formatRelative, refreshSessions, t, targetReady],
  );

  return (
    <>
      <DetailDrawer
        open={!!userId}
        modal={!profileStepUpStacked}
        blockDismiss={profileStepUpStacked}
        onOpenChange={(open) => !open && onClose()}
        eyebrow={contextLabel ?? t('master.securityAccess.userDetail.defaultEyebrow')}
        title={boundDetail?.name ?? t('master.securityAccess.userDetail.defaultTitle')}
        description={boundDetail?.email}
        status={
          boundDetail ? (
            <div className="flex flex-wrap gap-1.5">
              <StatusChip tone={mfaStateTone(boundDetail.mfaState)} icon={<MfaIcon className="h-3 w-3" />}>
                {t('master.securityAccess.userDetail.mfaChip', { state: mfaStateLabel(boundDetail.mfaState) })}
              </StatusChip>
              {boundDetail.attentionCodes.slice(0, 2).map((code) => {
                const Icon = attentionCodeIcon(code);
                return (
                  <StatusChip key={code} tone={attentionCodeTone(code)} icon={<Icon className="h-3 w-3" />}>
                    {attentionCodeLabel(code)}
                  </StatusChip>
                );
              })}
            </div>
          ) : undefined
        }
        widthClassName="sm:max-w-xl"
        footer={
          targetReady && boundDetail && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => refreshDetailFromFooter()}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                {t('master.securityAccess.userDetail.refresh')}
              </Button>
              {boundDetail.mfa.enrolled && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (!userId) return;
                    mfaDialogGenRef.current += 1;
                    mfaDialogOriginRef.current = {
                      userId,
                      drawerGeneration: drawerGenerationRef.current,
                      dialogGeneration: mfaDialogGenRef.current,
                    };
                    setMfaResetOpen(true);
                  }}
                >
                  {t('master.securityAccess.userDetail.resetMfa')}
                </Button>
              )}
              <Button
                type="button"
                variant="destructive"
                size="sm"
                data-testid="user-detail-delete"
                disabled={deleteOutcomeUnresolved}
                onClick={() => {
                  if (!userId) return;
                  deleteDialogGenRef.current += 1;
                  deleteDialogOriginRef.current = {
                    userId,
                    drawerGeneration: drawerGenerationRef.current,
                    dialogGeneration: deleteDialogGenRef.current,
                  };
                  setDeleteOpen(true);
                }}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                {t('master.securityAccess.userDetail.deleteUser')}
              </Button>
            </div>
          )
        }
      >
        {userId && readRefreshRecoveryOpen && recoveryBindingMatches() && (
          <section
            className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs"
            data-testid="read-refresh-recovery-banner"
          >
            <p>{t('master.securityAccess.userDetail.readRefreshBanner')}</p>
            {detailRefreshError && (
              <p className="mt-1 text-muted-foreground" data-testid="read-refresh-error-detail">
                {detailRefreshError}
              </p>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-2"
              data-testid="read-refresh-retry-only"
              disabled={readRecoveryInFlight}
              onClick={() => void retryReadRefreshOnly()}
            >
              {t('master.securityAccess.userDetail.readRefreshRetry')}
            </Button>
          </section>
        )}
        {userId && loading && !boundDetail && !showStaleDetail ? (
          <SkeletonCard className="h-48" />
        ) : userId && error && !boundDetail && !showStaleDetail ? (
          <MasterErrorState
            title={t('master.securityAccess.userDetail.errorTitle')}
            error={error}
            onRetry={() => void refresh()}
          />
        ) : boundDetail ? (
          <div className="space-y-6 text-sm">
            <PrivilegedOperationRecoveryBanner identityMutations={identityMutations} />
            {showStaleDetail && (
              <section
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs"
                data-testid="detail-authoritative-stale-banner"
              >
                <p>{t('master.securityAccess.userDetail.detailAuthoritativeStale')}</p>
              </section>
            )}
            {deleteOutcomeUnresolved && (
              <section
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs"
                data-testid="deletion-unknown-outcome"
              >
                <p>{t('master.securityAccess.userDetail.delete.unknownOutcome')}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  data-testid="deletion-reconcile-refresh"
                  onClick={() => void reconcileDeletionOutcome()}
                >
                  {t('master.securityAccess.userDetail.delete.reconcile')}
                </Button>
              </section>
            )}
            {boundDetail && userId && (
              <GlobalProfileEditPanel
                userId={userId}
                detail={boundDetail}
                drawerGeneration={drawerGeneration}
                onSaved={() => void runAuthoritativeRefresh(REFRESH_AFTER_PROFILE_SAVE, { afterMutation: true })}
                isMutationTargetCurrent={isGovernanceMutationTargetCurrent}
                identityMutations={identityMutations}
              />
            )}

            {boundDetail.globalAccountLifecycle && userId && (
              <GlobalAccountLifecyclePanel
                userId={userId}
                detail={boundDetail}
                drawerGeneration={drawerGeneration}
                identityMutations={identityMutations}
                isMutationTargetCurrent={isGovernanceMutationTargetCurrent}
                onChanged={() => handleGovernanceChanged(REFRESH_AFTER_GLOBAL_LIFECYCLE)}
                onRefreshFailed={notifyRefreshFailed}
              />
            )}

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                {t('master.securityAccess.userDetail.section.identity')}
              </h3>
              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-muted-foreground">{t('master.securityAccess.userDetail.field.status')}</dt>
                  <dd className="font-medium">{accountStateLabel(boundDetail.accountState)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{t('master.securityAccess.userDetail.field.created')}</dt>
                  <dd className="font-medium">{formatRelative(boundDetail.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{t('master.securityAccess.userDetail.field.platformRole')}</dt>
                  <dd className="font-medium">{platformRoleLabel(boundDetail.platformRole)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{t('master.securityAccess.userDetail.field.lastActive')}</dt>
                  <dd className="font-medium">{formatRelative(boundDetail.lastActive)}</dd>
                </div>
              </dl>
            </section>

            <MembershipGovernanceSection
              userId={userId!}
              detail={boundDetail}
              drawerGeneration={drawerGeneration}
              identityMutations={identityMutations}
              isMutationTargetCurrent={isGovernanceMutationTargetCurrent}
              onChanged={handleGovernanceChanged}
              onRefreshFailed={notifyRefreshFailed}
            />

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                {t('master.securityAccess.userDetail.section.security')}
              </h3>
              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-muted-foreground">{t('master.securityAccess.userDetail.field.mfaFactors')}</dt>
                  <dd>{boundDetail.mfa.factorTypes.join(', ') || t('master.securityAccess.common.none')}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{t('master.securityAccess.userDetail.field.recoveryCodes')}</dt>
                  <dd>
                    {t('master.securityAccess.userDetail.recoveryRemaining', {
                      count: String(boundDetail.mfa.recoveryCodesRemaining),
                    })}
                  </dd>
                </div>
              </dl>
            </section>

            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground">
                  {t('master.securityAccess.userDetail.section.sessions')}
                </h3>
                {boundSessions.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (!userId) return;
                      revokeAllDialogGenRef.current += 1;
                      revokeAllDialogOriginRef.current = {
                        userId,
                        drawerGeneration: drawerGenerationRef.current,
                        dialogGeneration: revokeAllDialogGenRef.current,
                      };
                      setRevokeAllOpen(true);
                    }}
                  >
                    {t('master.securityAccess.userDetail.revokeOtherSessions')}
                  </Button>
                )}
              </div>
              {sessionsLoading ? (
                <SkeletonCard className="h-24" />
              ) : sessionsError ? (
                <MasterErrorState
                  title={t('master.securityAccess.users.sessionsErrorTitle')}
                  error={sessionsError}
                  onRetry={() => void refreshSessions()}
                />
              ) : (
                <DataTable
                  columns={sessionColumns}
                  rows={boundSessions}
                  getRowKey={(s) => s.id}
                  empty={t('master.securityAccess.userDetail.sessionsEmpty')}
                  dense
                />
              )}
            </section>

            {boundDetail.recentPrivilegedActivity.length > 0 && (
              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                  {t('master.securityAccess.userDetail.section.privilegedActivity')}
                </h3>
                <ul className="space-y-1.5">
                  {boundDetail.recentPrivilegedActivity.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        className="w-full rounded-lg border border-border/50 px-3 py-2 text-left text-xs hover:bg-muted/30"
                        onClick={() => onOpenAudit?.(a.id)}
                      >
                        <p className="font-medium">{a.description}</p>
                        <p className="text-muted-foreground">{formatRelative(a.createdAt)}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <details className="text-[10px] text-muted-foreground">
              <summary className="cursor-pointer font-semibold uppercase">
                {t('master.securityAccess.userDetail.techDetails')}
              </summary>
              <p className="mt-2 font-mono">
                {t('master.securityAccess.userDetail.techUserId', { id: boundDetail.id })}
              </p>
            </details>
          </div>
        ) : userId && !loading && !error ? (
          <p className="text-sm text-muted-foreground">{t('master.securityAccess.userDetail.notFound')}</p>
        ) : null}
      </DetailDrawer>

      <PrivilegeActionDialog
        key={`mfa-reset-${userId ?? 'closed'}`}
        open={mfaResetOpen && targetReady}
        onOpenChange={(open) => {
          if (!open) {
            identityMutations.clearPendingIf((op) => op.kind === 'mfa-reset');
            mfaResetOperation.release();
            mfaDialogOriginRef.current = null;
          }
          setMfaResetOpen(open);
        }}
        title={t('master.securityAccess.userDetail.mfaReset.title')}
        description={t('master.securityAccess.userDetail.mfaReset.description')}
        category="high-risk"
        requireReason
        minReasonLength={10}
        confirmLabel={t('master.securityAccess.userDetail.mfaReset.confirm')}
        loading={actionLoading}
        targetSummary={
          boundDetail ? (
            <div className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs">
              <p className="font-semibold">{boundDetail.name}</p>
              <p className="text-muted-foreground">{boundDetail.email}</p>
            </div>
          ) : undefined
        }
        onConfirm={async (reason) => {
          const generationAtStart = drawerGenerationRef.current;
          const targetId = targetUserIdRef.current;
          if (!targetId || !boundDetail || boundDetail.id !== targetId) return;
          const operationKey = mfaResetOperation.requireArmed('mfa-reset');
          const confirmedPayload = { reason, idempotencyKey: operationKey };
          const admitMfa = createPrivilegedDialogAdmission({
            origin: mfaDialogOriginRef.current,
            isDialogOpen: () => mfaResetOpen,
            getCurrentUserId: () => targetUserIdRef.current,
            getCurrentDrawerGeneration: () => drawerGenerationRef.current,
            getCurrentDialogGeneration: () => mfaDialogGenRef.current,
          });
          setActionLoading(true);
          try {
            await identityMutations.runWithStepUp({
              op: {
                kind: 'mfa-reset',
                action: 'MFA_RESET_OTHER_USER',
                drawerGeneration: generationAtStart,
                userId: targetId,
                operationKey,
                payload: confirmedPayload,
              },
              assertStillAdmitted: () =>
                admitMfa() && isPrivilegedMutationTargetCurrent(targetId, generationAtStart),
              onSuccess: () => {
                if (!isMutationTargetCurrent(targetId, generationAtStart)) return;
                mfaResetOperation.release();
                toast.success(t('master.securityAccess.userDetail.mfaReset.success'));
                setMfaResetOpen(false);
                void runAuthoritativeRefresh(REFRESH_AFTER_MFA_RESET, { afterMutation: true });
              },
            });
          } catch {
            if (!isMutationTargetCurrent(targetId, generationAtStart)) return;
            toast.error(t('master.securityAccess.userDetail.mfaReset.failed'));
          } finally {
            if (isMutationTargetCurrent(targetId, generationAtStart)) setActionLoading(false);
          }
        }}
      />

      <PrivilegeActionDialog
        key={`delete-${userId ?? 'closed'}`}
        open={deleteOpen && targetReady}
        onOpenChange={(open) => {
          if (!open) {
            identityMutations.clearPendingIf((op) => op.kind === 'user-delete');
            deleteOperation.release();
            deleteDialogOriginRef.current = null;
          }
          setDeleteOpen(open);
        }}
        title={t('master.securityAccess.userDetail.delete.title')}
        description={t('master.securityAccess.userDetail.delete.description')}
        category="destructive"
        requireReason
        minReasonLength={10}
        confirmLabel={t('master.securityAccess.userDetail.delete.confirm')}
        loading={actionLoading}
        onConfirm={async (reason) => {
          const generationAtStart = drawerGenerationRef.current;
          const targetId = targetUserIdRef.current;
          if (!targetId || !boundDetail || boundDetail.id !== targetId) return;
          const operationKey = deleteOperation.requireArmed('user-delete');
          const confirmedPayload = { reason };
          const admitDelete = createPrivilegedDialogAdmission({
            origin: deleteDialogOriginRef.current,
            isDialogOpen: () => deleteOpen,
            getCurrentUserId: () => targetUserIdRef.current,
            getCurrentDrawerGeneration: () => drawerGenerationRef.current,
            getCurrentDialogGeneration: () => deleteDialogGenRef.current,
          });
          setActionLoading(true);
          try {
            await identityMutations.runWithStepUp({
              op: {
                kind: 'user-delete',
                action: 'PRIVACY_DATA_DELETION',
                drawerGeneration: generationAtStart,
                userId: targetId,
                operationKey,
                payload: confirmedPayload,
              },
              allowAmbiguousRetry: false,
              assertStillAdmitted: () =>
                isPrivilegedMutationTargetCurrent(targetId, generationAtStart) && admitDelete(),
              onSuccess: () => {
                if (!isMutationTargetCurrent(targetId, generationAtStart)) return;
                deleteOperation.release();
                clearGovernedDeletionUnresolved(targetId);
                toast.success(t('master.securityAccess.userDetail.delete.success'));
                setDeleteOpen(false);
                onClose();
                onUserDeleted?.();
                void runAuthoritativeRefresh(REFRESH_AFTER_USER_DELETE, { afterMutation: true });
              },
            });
          } catch (err) {
            if (!isMutationTargetCurrent(targetId, generationAtStart)) return;
            const code = parseHttpErrorCodeFromUnknown(err);
            if (
              isAmbiguousPrivilegedTransportFailure(err) ||
              (err instanceof Error && err.message === 'USER_DELETION_OUTCOME_UNRESOLVED')
            ) {
              setUnresolvedDeleteRevision((n) => n + 1);
              toast.error(t('master.securityAccess.userDetail.delete.unknownOutcome'));
              return;
            }
            toast.error(
              code === 'USER_DELETION_BLOCKED'
                ? t('master.securityAccess.userDetail.delete.blocked')
                : t('master.securityAccess.userDetail.delete.failed'),
            );
          } finally {
            if (isMutationTargetCurrent(targetId, generationAtStart)) setActionLoading(false);
          }
        }}
      />

      <PrivilegeActionDialog
        key={`revoke-all-${userId ?? 'closed'}`}
        open={revokeAllOpen && targetReady}
        onOpenChange={(open) => {
          if (!open) {
            identityMutations.clearPendingIf((op) => op.kind === 'session-revoke-all');
            revokeAllOperation.release();
            revokeAllDialogOriginRef.current = null;
          }
          setRevokeAllOpen(open);
        }}
        title={t('master.securityAccess.userDetail.revokeAll.title')}
        description={t('master.securityAccess.userDetail.revokeAll.description')}
        category="sensitive"
        confirmLabel={t('master.securityAccess.userDetail.revokeAll.confirm')}
        loading={actionLoading}
        onConfirm={async () => {
          const generationAtStart = drawerGenerationRef.current;
          const targetId = targetUserIdRef.current;
          if (!targetId || !boundDetail || boundDetail.id !== targetId) return;
          const operationKey = revokeAllOperation.requireArmed('sess-revoke-all');
          const admitRevokeAll = createPrivilegedDialogAdmission({
            origin: revokeAllDialogOriginRef.current,
            isDialogOpen: () => revokeAllOpen,
            getCurrentUserId: () => targetUserIdRef.current,
            getCurrentDrawerGeneration: () => drawerGenerationRef.current,
            getCurrentDialogGeneration: () => revokeAllDialogGenRef.current,
          });
          setActionLoading(true);
          try {
            await identityMutations.runWithStepUp({
              op: {
                kind: 'session-revoke-all',
                action: 'REVOKE_OTHER_USER_SESSIONS',
                drawerGeneration: generationAtStart,
                userId: targetId,
                operationKey,
                securityOperationId: operationKey,
              },
              assertStillAdmitted: () =>
                isPrivilegedMutationTargetCurrent(targetId, generationAtStart) && admitRevokeAll(),
              onSuccess: () => {
                if (!isMutationTargetCurrent(targetId, generationAtStart)) return;
                revokeAllOperation.release();
                toast.success(t('master.securityAccess.userDetail.revokeAll.success'));
                setRevokeAllOpen(false);
                void runAuthoritativeRefresh(REFRESH_AFTER_REVOKE_ALL, { afterMutation: true });
              },
            });
          } catch {
            if (!isMutationTargetCurrent(targetId, generationAtStart)) return;
            toast.error(t('master.securityAccess.userDetail.revokeAll.failed'));
          } finally {
            if (isMutationTargetCurrent(targetId, generationAtStart)) setActionLoading(false);
          }
        }}
      />
    </>
  );
}