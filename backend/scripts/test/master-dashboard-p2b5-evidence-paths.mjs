/**
 * Portable evidence path helpers (repo-relative; no runner-specific absolutes in records).
 */
import fs from 'node:fs';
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

export function structuredReportRelativeForRecord(repoRoot, evidenceDir, absoluteReportPath) {
  if (!absoluteReportPath) return null;
  const repoRel = toRepoRelativePath(repoRoot, absoluteReportPath);
  if (repoRel) return repoRel;
  const evAbs = path.resolve(evidenceDir);
  const abs = path.resolve(absoluteReportPath);
  if (abs.startsWith(evAbs)) {
    return path.relative(evAbs, abs).split(path.sep).join('/');
  }
  return null;
}

export function resolveStructuredReportAbsolute(repoRoot, outDir, rel, absoluteFallback) {
  if (!rel && !absoluteFallback) return null;
  const candidates = [
    absoluteFallback && fs.existsSync(absoluteFallback) ? absoluteFallback : null,
    rel && outDir ? path.resolve(outDir, rel) : null,
    rel ? resolveFromRepoRelative(repoRoot, rel) : null,
    rel && outDir ? path.join(outDir, path.basename(rel)) : null,
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}