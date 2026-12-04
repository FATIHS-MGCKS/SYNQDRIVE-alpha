import { useCallback, useMemo, useRef } from 'react';
import { newIdempotencyKey } from '../../lib/mfa';

/** One stable id per confirmed logical operation; arm on confirm intent, release after terminal outcome. */
export function useConfirmedOperationId() {
  const idRef = useRef<string | null>(null);

  const arm = useCallback((prefix: string) => {
    if (!idRef.current) idRef.current = newIdempotencyKey(prefix);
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

  return useMemo(
    () => ({ arm, requireArmed, peek, release }),
    [arm, requireArmed, peek, release],
  );
}