/**
 * PDI-T-303 — baseline default-deny plate field omission assertions for read JSON trees.
 */

/** JSON keys that must not appear on PDI read responses until IAM plate serialization (PDI-T-401). */
export const PDI_FORBIDDEN_PLATE_JSON_KEYS = [
  'licensePlate',
  'license_plate',
  'vehiclePlate',
  'currentVehiclePlate',
  'plateLabel',
  'plateNumber',
  'displayPlate',
] as const;

export type PdiForbiddenPlateJsonKey = (typeof PDI_FORBIDDEN_PLATE_JSON_KEYS)[number];

export function collectForbiddenPlateJsonKeyPaths(
  value: unknown,
  path = '',
): string[] {
  if (value === null || value === undefined || typeof value !== 'object') {
    return [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) =>
      collectForbiddenPlateJsonKeyPaths(entry, `${path}[${index}]`),
    );
  }
  const found: string[] = [];
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if ((PDI_FORBIDDEN_PLATE_JSON_KEYS as readonly string[]).includes(key)) {
      found.push(path ? `${path}.${key}` : key);
    }
    found.push(...collectForbiddenPlateJsonKeyPaths(child, path ? `${path}.${key}` : key));
  }
  return found;
}

export function assertPdiReadJsonOmitsPlateFields(value: unknown): void {
  const paths = collectForbiddenPlateJsonKeyPaths(value);
  if (paths.length > 0) {
    throw new Error(
      `PDI read JSON must not expose plate fields (PDI-T-303); found: ${paths.join(', ')}`,
    );
  }
}