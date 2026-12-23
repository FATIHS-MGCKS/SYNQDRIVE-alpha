import { readFileSync, readdirSync, statSync } from 'fs';
import * as path from 'path';

const PROSPECTS_SRC = path.join(__dirname);

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) continue;
    if (full.endsWith('.ts') && !full.endsWith('.spec.ts')) out.push(full);
  }
  return out;
}

describe('Prospects module — no hard delete (PRS-U-P3-004-F2)', () => {
  it('bans prisma.prospect.delete and prospect.deleteMany under backend/src/modules/prospects', () => {
    const violations: string[] = [];
    for (const file of collectTsFiles(PROSPECTS_SRC)) {
      const rel = path.relative(PROSPECTS_SRC, file);
      const text = readFileSync(file, 'utf8');
      if (/\bprospect\.delete\s*\(/.test(text) || /\bprospect\.deleteMany\s*\(/.test(text)) {
        violations.push(rel);
      }
    }
    expect(violations).toEqual([]);
  });
});