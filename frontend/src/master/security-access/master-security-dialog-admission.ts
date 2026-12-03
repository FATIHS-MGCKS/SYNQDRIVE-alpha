export type PrivilegedDialogOrigin = {
  userId: string;
  drawerGeneration: number;
  dialogGeneration: number;
  /** Optional scope (e.g. membershipId) so retargeting invalidates admission. */
  scopeKey?: string;
};

export function createPrivilegedDialogAdmission(input: {
  origin: PrivilegedDialogOrigin | null;
  isDialogOpen: boolean | (() => boolean);
  getCurrentUserId: () => string | null;
  getCurrentDrawerGeneration: () => number;
  getCurrentDialogGeneration: () => number;
  getCurrentScopeKey?: () => string | null;
}): () => boolean {
  return () => {
    const dialogOpen =
      typeof input.isDialogOpen === 'function' ? input.isDialogOpen() : input.isDialogOpen;
    if (!dialogOpen || !input.origin) return false;
    const { userId, drawerGeneration, dialogGeneration, scopeKey } = input.origin;
    if (input.getCurrentUserId() !== userId) return false;
    if (input.getCurrentDrawerGeneration() !== drawerGeneration) return false;
    if (scopeKey !== undefined && input.getCurrentScopeKey?.() !== scopeKey) return false;
    return input.getCurrentDialogGeneration() === dialogGeneration;
  };
}

export function nextDialogGeneration(previous: number): number {
  return previous + 1;
}