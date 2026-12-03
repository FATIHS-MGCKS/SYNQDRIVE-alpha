/**
 * Portable evidence path helpers (repo-relative; no runner-specific absolutes in records).
 */
import path from 'node:path';

export function evidenceRootRepoRelative(repoRoot, evidenceDir) {
  const abs = path.resolve(evidenceDir);
  const rel = path.relative(repoRoot, abs);
  return rel.split(path.sep).join('/');
}

export function toRepoRelativePath(repoRoot, absoluteOrRelative) {
  if (!absoluteOrRelative) return null;
  const abs = path.isAbsolute(absoluteOrRelative)
    ? absoluteOrRelative
    : path.resolve(repoRoot, absoluteOrRelative);
  const rel = path.relative(repoRoot, abs);
  if (rel.startsWith('..')) {
    return null;
  }
  return rel.split(path.sep).join('/');
}

export function resolveFromRepoRelative(repoRoot, repoRelative) {
  if (!repoRelative) return null;
  return path.join(repoRoot, repoRelative);
}