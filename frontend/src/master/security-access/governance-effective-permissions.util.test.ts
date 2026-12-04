import { describe, expect, it } from 'vitest';
import { formatEffectiveRoleVersionLabel } from './governance-effective-permissions.util';

describe('formatEffectiveRoleVersionLabel', () => {
  it('extracts version field from structured objects', () => {
    expect(formatEffectiveRoleVersionLabel({ version: 'v3' })).toBe('v3');
    expect(formatEffectiveRoleVersionLabel('direct')).toBe('direct');
    expect(formatEffectiveRoleVersionLabel({ foo: 'bar' })).toBe('');
  });
});