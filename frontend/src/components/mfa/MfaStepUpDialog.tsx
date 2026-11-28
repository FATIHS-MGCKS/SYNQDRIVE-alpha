import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldAlert } from 'lucide-react';
import { api } from '../../lib/api';
import { getStoredUser } from '../../lib/auth';
import { newIdempotencyKey } from '../../lib/mfa';
import {
  admitMfaStepUpChallengeCompletion,
  abortMfaStepUpChallengeAttempt,
  beginMfaStepUpChallengeAttempt,
  getActiveDialogGeneration,
  onMfaStepUpDialogOpened,
} from '../../lib/mfa-step-up-admission';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '../ui/input-otp';
import { Button } from '../ui/button';

interface MfaStepUpDialogProps {
  open: boolean;
  action?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function MfaStepUpDialog({ open, action, onClose, onSuccess }: MfaStepUpDialogProps) {
  const [code, setCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const inFlightChallengeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    onMfaStepUpDialogOpened();
  }, [open]);

  if (!open) return null;

  const submit = async () => {
    setError('');
    let challengeGeneration: number | null = null;
    const dialogGenerationAtOpen = getActiveDialogGeneration();
    setLoading(true);
    try {
      challengeGeneration = beginMfaStepUpChallengeAttempt();
      inFlightChallengeRef.current = challengeGeneration;
      const result = await api.account.mfa.challenge({
        code: useRecovery ? undefined : code,
        recoveryCode: useRecovery ? recoveryCode : undefined,
        idempotencyKey: newIdempotencyKey('mfa-step-up'),
      });
      if (dialogGenerationAtOpen !== getActiveDialogGeneration()) {
        throw new Error('MFA_CHALLENGE_DIALOG_STALE');
      }
      admitMfaStepUpChallengeCompletion({
        challengeGeneration,
        dialogGenerationAtOpen,
        stepUpToken: result.stepUpToken,
        accessToken: result.accessToken,
        user: getStoredUser(),
      });
      setCode('');
      setRecoveryCode('');
      onSuccess();
    } catch (err) {
      if (challengeGeneration != null) {
        abortMfaStepUpChallengeAttempt(challengeGeneration);
      }
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      inFlightChallengeRef.current = null;
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (inFlightChallengeRef.current != null) {
      abortMfaStepUpChallengeAttempt(inFlightChallengeRef.current);
      inFlightChallengeRef.current = null;
    }
    setLoading(false);
    onClose();
  };

  const panel = (
    <div
      data-testid="mfa-step-up-dialog"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-md rounded-dialog sq-dialog-panel border border-border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-3">
          <ShieldAlert className="h-5 w-5 text-amber-500" />
          <div>
            <h3 className="font-semibold">Sicherheitsbestätigung</h3>
            <p className="text-sm text-muted-foreground">
              Diese Aktion erfordert eine erneute 2FA-Bestätigung
              {action ? ` (${action})` : ''}.
            </p>
          </div>
        </div>

        {!useRecovery ? (
          <div className="space-y-3">
            <InputOTP data-testid="mfa-step-up-otp" maxLength={6} value={code} onChange={setCode}>
              <InputOTPGroup>
                {Array.from({ length: 6 }).map((_, i) => (
                  <InputOTPSlot key={i} index={i} />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <button
              type="button"
              className="text-xs text-primary underline-offset-2 hover:underline"
              onClick={() => setUseRecovery(true)}
            >
              Wiederherstellungscode verwenden
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <input
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              placeholder="XXXX-XXXX"
              value={recoveryCode}
              onChange={(e) => setRecoveryCode(e.target.value)}
            />
            <button
              type="button"
              className="text-xs text-primary underline-offset-2 hover:underline"
              onClick={() => setUseRecovery(false)}
            >
              Authenticator-Code verwenden
            </button>
          </div>
        )}

        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}

        <div className="mt-5 flex gap-2">
          <Button
            data-testid="mfa-step-up-cancel"
            variant="outline"
            className="flex-1"
            onClick={handleCancel}
          >
            Abbrechen
          </Button>
          <Button data-testid="mfa-step-up-confirm" className="flex-1" onClick={submit} disabled={loading}>
            {loading ? 'Prüfe…' : 'Bestätigen'}
          </Button>
        </div>
      </div>
    </div>
  );

  return createPortal(panel, document.body);
}
