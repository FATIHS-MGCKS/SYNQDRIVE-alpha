/** Flatten module permission maps for read-only UI display (not an authorization evaluator). */
export function formatEffectiveRoleVersionLabel(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (typeof value === 'object' && value !== null) {
    const rec = value as Record<string, unknown>;
    if (typeof rec.version === 'string' || typeof rec.version === 'number') {
      return String(rec.version);
    }
    if (typeof rec.id === 'string') {
      return rec.id;
    }
  }
  return '';
}

export function flattenModulePermissionEntries(
  permissions: Record<string, unknown> | null | undefined,
): string[] {
  if (!permissions || typeof permissions !== 'object') return [];
  const out: string[] = [];
  for (const [moduleKey, levelMap] of Object.entries(permissions)) {
    if (!levelMap || typeof levelMap !== 'object') continue;
    for (const [level, allowed] of Object.entries(levelMap as Record<string, unknown>)) {
      if (allowed === true) {
        out.push(`${moduleKey}.${level}`);
      }
    }
  }
  return out.sort();
}