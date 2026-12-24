/**
 * Deterministic scope tier classification (§31 CG145 F01/F03).
 */

const PROTECTED_WORKFLOWS = /^\.github\/workflows\//;
const PROTECTED_RUNTIME_PREFIXES = [
  /^backend\/src\/modules\/auth\//,
  /^backend\/src\/.*\/guards\//,
];
const PRODUCT_RUNTIME = /^(backend\/|frontend\/)/;

function globMatch(globish, filePath) {
  if (!globish || !filePath) return false;
  const g = globish.replace(/\*\*/g, '§§').replace(/\*/g, '[^/]*').replace(/§§/g, '.*');
  return new RegExp(`^${g}$`).test(filePath);
}

function matchesAnyGlob(path, globs) {
  if (!Array.isArray(globs)) return false;
  return globs.some((g) => globMatch(g, path));
}

/** §31.4 / §25 — canonical `t0_globs` plus documented admission aliases. */
function primaryT0Globs(admission) {
  const a = admission || {};
  return [
    ...(a.t0_globs || []),
    ...(a.in_scope_primary_globs || []),
    ...(a.write_scope_globs || []),
  ];
}

function primaryT0Paths(admission) {
  const a = admission || {};
  return [
    ...(a.t0_paths || []),
    ...(a.in_scope_primary_paths || []),
  ];
}

function isT1_2Companion(path) {
  if (path === 'architecture/platform-reorientation/PROGRESS_LEDGER.md') return true;
  if (path === 'architecture/platform-reorientation/SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md') return true;
  if (path === 'architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md') return true;
  if (/^architecture\/merge-orchestration-infrastructure\/ledger\/events\//.test(path)) return true;
  if (
    /^architecture\/platform-reorientation\/audits\/merge-ci-efficiency\/evidence\/reconcile-admissions\//.test(
      path,
    )
  )
    return true;
  return false;
}

function isT1_3MetaDoc(path) {
  if (/^architecture\/scripts\/coordinator\//.test(path)) return true;
  if (/^architecture\/platform-reorientation\/evidence\/CG145_/.test(path)) return true;
  if (path.startsWith('architecture/platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR')) return true;
  if (path.startsWith('architecture/platform-reorientation/evidence/coordinator-exact-head-attestations/'))
    return true;
  return false;
}

function isT1_4Agents(path) {
  return path === 'AGENTS.md';
}

/**
 * @param {string} path
 * @param {object} admission
 */
export function classifyPath(path, admission = {}) {
  if (!path || typeof path !== 'string') {
    return { tier: null, state: 'INVALID', reasons: ['path missing'] };
  }

  const norm = path.replace(/^\.\//, '');

  if (PROTECTED_WORKFLOWS.test(norm)) {
    return { tier: 'T2', state: 'INVALID', reasons: ['protected CI workflow path'] };
  }

  if (primaryT0Paths(admission).includes(norm) || matchesAnyGlob(norm, primaryT0Globs(admission))) {
    return { tier: 'T0', state: 'VALID', reasons: [] };
  }

  for (const eq of admission.equivalent_t0 || []) {
    if (norm === eq.from || norm === eq.to) {
      return { tier: 'T0', state: 'VALID', reasons: [`proven equivalent T0 (${eq.module})`] };
    }
  }

  if (matchesAnyGlob(norm, admission.owner_ack_globs)) {
    return { tier: 'T2', state: 'VALID', reasons: ['Owner-acknowledged protected expansion'] };
  }

  for (const re of PROTECTED_RUNTIME_PREFIXES) {
    if (re.test(norm)) {
      return { tier: 'T2', state: 'INVALID', reasons: ['protected runtime/security path'] };
    }
  }

  if (PRODUCT_RUNTIME.test(norm)) {
    return { tier: 'T2', state: 'INVALID', reasons: ['product runtime outside T0 admission'] };
  }

  if (matchesAnyGlob(norm, admission.t1_authority_module_globs)) {
    return { tier: 'T1.1', state: 'VALID', reasons: [] };
  }

  if (isT1_2Companion(norm)) {
    if (norm.includes('PROGRESS_LEDGER') && admission.hand_edit_generated === true) {
      return { tier: 'T2', state: 'INVALID', reasons: ['hand-edit MOI generated ledger block'] };
    }
    return { tier: 'T1.2', state: 'VALID', reasons: [] };
  }

  if (isT1_3MetaDoc(norm)) {
    return { tier: 'T1.3', state: 'VALID', reasons: [] };
  }

  if (isT1_4Agents(norm)) {
    return { tier: 'T1.4', state: 'VALID', reasons: [] };
  }

  if (norm === 'architecture/CURSOR_PROJECTS_COORDINATOR.md') {
    return { tier: 'T0', state: 'VALID', reasons: ['coordinator governance primary (CG145 admission)'] };
  }

  if (/^architecture\/[^/]+\//.test(norm) && !/^architecture\/(platform-reorientation|scripts\/coordinator)/.test(norm)) {
    return {
      tier: 'T2',
      state: 'REVIEW_REQUIRED',
      reasons: ['module architecture path without explicit T0/T1.1 admission mapping'],
    };
  }

  return {
    tier: 'T2',
    state: 'REVIEW_REQUIRED',
    reasons: ['path not mapped to T0/T1; treat as foreign or protected expansion'],
  };
}

export function classifyChangeSet(changedPaths, admission) {
  if (!changedPaths || changedPaths.length === 0) {
    return { perPath: [], state: 'VALID' };
  }
  const perPath = changedPaths.map((p) => ({
    path: p,
    ...classifyPath(p, admission),
  }));
  const order = { INVALID: 3, REVIEW_REQUIRED: 2, UNKNOWN: 1, VALID: 0 };
  const state = perPath.reduce((worst, r) => {
    const st = r.state || 'UNKNOWN';
    return order[st] > order[worst] ? st : worst;
  }, 'VALID');
  return { perPath, state };
}