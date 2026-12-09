import { Button } from '../../../components/ui/button';
import type { MasterIdentityPrivilegedMutations } from '../useMasterIdentityPrivilegedMutations';
import { useSecurityAccessPresentation } from '../useSecurityAccessPresentation';

interface Props {
  identityMutations: MasterIdentityPrivilegedMutations;
}

/** Deliberate ambiguous-transport retry — never tied to MFA step-up success. */
export function PrivilegedOperationRecoveryBanner({ identityMutations }: Props) {
  const { t } = useSecurityAccessPresentation();
  const kind = identityMutations.getPendingRetentionKind();
  const pendingOp = identityMutations.getPendingOp?.();

  if (kind !== 'AMBIGUOUS_TRANSPORT') return null;
  if (pendingOp?.kind === 'user-delete') return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs"
      data-testid="privileged-ambiguous-retry-banner"
    >
      <span>{t('master.securityAccess.governance.error.ambiguousOutcome')}</span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        data-testid="privileged-ambiguous-retry-button"
        onClick={() => {
          void identityMutations.retryPendingAfterAmbiguousTransport().catch(() => {
            /* Errors surfaced by mutation caller / toast layers */
          });
        }}
      >
        {t('master.securityAccess.governance.privileged.ambiguousRetry')}
      </Button>
    </div>
  );
}