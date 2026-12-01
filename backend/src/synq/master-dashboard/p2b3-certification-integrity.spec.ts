/**
 * P2B.3 certification integrity — each TIME/ADV id must have a dedicated executable test
 * whose name starts with the id (Jest/Vitest discovery). This file fails if bindings are missing.
 */
import * as fs from 'fs';
import * as path from 'path';

const REPO_ROOT = path.resolve(__dirname, '../../../../');
const CONTRACT = JSON.parse(
  fs.readFileSync(
    path.join(REPO_ROOT, 'architecture/platform-admin/evidence/P2B3_TIME_ADV_ACCEPTANCE_CONTRACT.json'),
    'utf8',
  ),
) as {
  time: { id: string; meaning: string }[];
  adv: { id: string; meaning: string }[];
};

const BACKEND_SRC = path.join(REPO_ROOT, 'backend/src');
const FRONTEND_SRC = path.join(REPO_ROOT, 'frontend/src');

function scanRoots(roots: string[]): string {
  return roots
    .flatMap((root) => {
      const out: string[] = [];
      const walk = (dir: string) => {
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, ent.name);
          if (ent.isDirectory()) {
            if (ent.name === 'node_modules') continue;
            walk(full);
          } else if (/\.(spec|test)\.[tj]sx?$/.test(ent.name)) {
            out.push(fs.readFileSync(full, 'utf8'));
          }
        }
      };
      walk(root);
      return out;
    })
    .join('\n');
}

const CORPUS = scanRoots([BACKEND_SRC, FRONTEND_SRC]);

function hasExecutableTest(id: string): boolean {
  const patterns = [
    new RegExp(`\\bit\\(['\`]${id}\\b`),
    new RegExp(`\\bit\\.\\w+\\(['\`]${id}\\b`),
    new RegExp(`\\bit\\(\\s*['\`]${id}\\s*[-—]`),
  ];
  return patterns.some((re) => re.test(CORPUS));
}

describe('P2B.3 certification integrity (contract bindings)', () => {
  it.each(CONTRACT.time.map((row) => [row.id, row.meaning] as const))(
    '%s has dedicated executable test in repository',
    (id) => {
      expect(hasExecutableTest(id)).toBe(true);
    },
  );

  it.each(CONTRACT.adv.map((row) => [row.id, row.meaning] as const))(
    '%s has dedicated executable test in repository',
    (id) => {
      expect(hasExecutableTest(id)).toBe(true);
    },
  );
});