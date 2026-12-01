/**
 * P2B.3 acceptance contract TRACEABILITY check (not behavioral certification).
 *
 * Verifies that every TIME/ADV id in the owner contract keeps its original meaning entry and that each
 * declared binding resolves to an `it('<title>…')` in the named test file. Whether the behavior holds is
 * established only by executing those bound tests.
 */
import * as fs from 'fs';
import * as path from 'path';

const REPO_ROOT = path.resolve(__dirname, '../../../../');

interface Binding {
  file: string;
  title: string;
}
interface Row {
  id: string;
  meaning: string;
  bindings: Binding[];
}

const CONTRACT = JSON.parse(
  fs.readFileSync(
    path.join(REPO_ROOT, 'architecture/platform-admin/evidence/P2B3_TIME_ADV_ACCEPTANCE_CONTRACT.json'),
    'utf8',
  ),
) as { time: Row[]; adv: Row[] };

const EXPECTED_IDS = [
  ...Array.from({ length: 24 }, (_, i) => `TIME${String(i + 1).padStart(2, '0')}`),
  ...Array.from({ length: 12 }, (_, i) => `ADV${String(i + 1).padStart(2, '0')}`),
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function bindingResolves(binding: Binding): boolean {
  const full = path.join(REPO_ROOT, binding.file);
  if (!fs.existsSync(full)) return false;
  const source = fs.readFileSync(full, 'utf8');
  return new RegExp(`\\bit\\(\\s*['\`]${escapeRegExp(binding.title)}`).test(source);
}

describe('P2B.3 acceptance contract traceability (not behavioral certification)', () => {
  it('contract lists exactly the 36 owner ids, each with a meaning and at least one binding', () => {
    const rows = [...CONTRACT.time, ...CONTRACT.adv];
    expect(rows.map((r) => r.id)).toEqual(EXPECTED_IDS);
    for (const row of rows) {
      expect(row.meaning.length).toBeGreaterThan(0);
      expect(row.bindings.length).toBeGreaterThan(0);
    }
  });

  it.each([...CONTRACT.time, ...CONTRACT.adv].flatMap((row) => row.bindings.map((b) => [row.id, b] as const)))(
    '%s binding resolves to a test title',
    (_id, binding) => {
      expect(bindingResolves(binding)).toBe(true);
    },
  );
});
