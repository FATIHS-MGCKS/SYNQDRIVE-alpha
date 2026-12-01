import { useCallback, useRef } from 'react';
import { newIdempotencyKey } from '../../lib/mfa';

/** One stable id per confirmed logical operation; arm on dialog open/confirm intent, release after terminal outcome. */
export function useConfirmedOperationId() {
  const idRef = useRef<string | null>(null);

  const arm = useCallback((prefix: string) => {
    idRef.current = newIdempotencyKey(prefix);
    return idRef.current;
  }, []);

  const requireArmed = useCallback((prefix: string) => {
    if (!idRef.current) idRef.current = newIdempotencyKey(prefix);
    return idRef.current;
  }, []);

  const peek = useCallback(() => idRef.current, []);

  const release = useCallback(() => {
    idRef.current = null;
  }, []);

  return { arm, requireArmed, peek, release };
}