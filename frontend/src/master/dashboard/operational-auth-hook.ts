let operationalAuthResetHandler: (() => void) | null = null;

export function registerOperationalAuthReset(handler: () => void): void {
  operationalAuthResetHandler = handler;
}

export function fireOperationalAuthReset(): void {
  operationalAuthResetHandler?.();
}