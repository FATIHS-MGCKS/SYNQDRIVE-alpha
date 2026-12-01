/** Flatten module permission maps for read-only UI display (not an authorization evaluator). */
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