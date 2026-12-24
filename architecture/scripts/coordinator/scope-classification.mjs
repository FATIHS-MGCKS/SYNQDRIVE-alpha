/**
 * Deterministic scope tier classification (§31).
 * Governance binding paths require explicit admission authorization — never filename-only VALID.
 */

const PROTECTED_WORKFLOWS = /^\.github\/workflows\//;
const PROTECTED_RUNTIME_PREFIXES = [
  /^backend\/src\/modules\/auth\//,
  /^backend\/src\/.*\/guards\//,
];
const PRODUCT_RUNTIME = /^(backend\/|frontend\/)/;

const PROTECTED_GOVERNANCE_EXACT = new Set([
  'architecture/CURSOR_PROJECTS_COORDINATOR.md',
  'AGENTS.md',
]);

function globMatch(globish, filePath) {
  if (!globish || !filePath) return false;
  const g = globish.replace(/\*\*/g, '§§').replace(/\*/g, '[^/]*').replace(/§§/g, '.*');
  return new RegExp(`^${g}$`).test(filePath);
}

function matchesAnyGlob(path, globs) {
  if (!Array.isArray(globs)) return false;
  return globs.some((g) => globMatch(g, path));
}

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

export function governanceAmendmentAuthorized(admission = {}) {
  return admission.governance_amendment_authorized === true;
}

export function hasT0Admission(admission = {}) {
  return (
    primaryT0Paths(admission).length > 0 ||
    primaryT0Globs(admission).length > 0 ||
    (admission.equivalent_t0 || []).length > 0
  );
}

function isT1_2CompanionPath(norm) {
  if (norm === 'architecture/platform-reorientation/PROGRESS_LEDGER.md') return true;
  if (norm === 'architecture/platform-reorientation/SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md') return true;
  if (norm === 'architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md') return true;
  if (/^architecture\/merge-orchestration-infrastructure\/ledger\/events\//.test(norm)) return true;
  if (
    /^architecture\/platform-reorientation\/audits\/merge-ci-efficiency\/evidence\/reconcile-admissions\//.test(
      norm,
    )
  )
    return true;
  return false;
}

function isT1_3CompanionPath(norm) {
  if (/^architecture\/scripts\/coordinator\//.test(norm)) return true;
  if (/^architecture\/platform-reorientation\/evidence\/CG145_/.test(norm)) return true;
  if (norm.startsWith('architecture/platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR')) return true;
  if (norm.startsWith('architecture/platform-reorientation/evidence/coordinator-exact-head-attestations/'))
    return true;
  return false;
}

function protectedGovernanceWithoutAuth(norm, admission) {
  if (!PROTECTED_GOVERNANCE_EXACT.has(norm)) return null;
  if (governanceAmendmentAuthorized(admission)) return null;
  return {
    tier: 'T2',
    state: 'REVIEW_REQUIRED',
    reasons: ['protected governance binding path; explicit governance_amendment_authorized required (Owner-merge admission)'],
  };
}

function applyPathDiffEvidence(base, path, admission, evidenceByPath) {
  if (!evidenceByPath || typeof evidenceByPath !== 'object') return base;
  const ev = evidenceByPath[path];
  if (!ev || !ev.kind) return base;

  const reasons = [...(base.reasons || []), `diff_evidence:${ev.kind}`];

  switch (ev.kind) {
    case 'same_module_test':
      if (base.state === 'INVALID' && base.tier === 'T2') {
        return {
          ...base,
          state: 'REVIEW_REQUIRED',
          reasons: [...reasons, 'same-module test change; path-only — needs equivalent_t0 or review'],
        };
      }
      return { ...base, reasons };
    case 'cross_module_di_mock':
      return {
        tier: 'T2',
        state: 'REVIEW_REQUIRED',
        reasons: [...reasons, 'cross-module DI mock (#2906-class); path-only insufficient'],
      };
    case 'removed_assertions':
      return {
        tier: 'T2',
        state: 'REVIEW_REQUIRED',
        reasons: [...reasons, 'removed test assertions; human review required'],
      };
    case 'checksum_companion':
      if (!isT1_2CompanionPath(path)) {
        return {
          ...base,
          state: base.state === 'VALID' ? base.state : 'REVIEW_REQUIRED',
          reasons: [...reasons, 'checksum_companion applies only to T1.2 companion paths (not governance/runtime)'],
        };
      }
      if (governanceAmendmentAuthorized(admission) || hasT0Admission(admission)) {
        return { tier: 'T1.2', state: 'VALID', reasons: ['checksum companion with structured diff evidence'] };
      }
      return {
        tier: 'T2',
        state: 'REVIEW_REQUIRED',
        reasons: [...reasons, 'checksum companion without admission authorization'],
      };
    case 'equiv_path_ambiguity':
      return {
        tier: 'T2',
        state: 'REVIEW_REQUIRED',
        reasons: [...reasons, 'equivalent-path ambiguity (§33.C)'],
      };
    default:
      return { ...base, state: 'REVIEW_REQUIRED', reasons: [...reasons, 'unknown diff_evidence kind'] };
  }
}

/**
 * @param {string} path
 * @param {object} admission
 * @param {object} [options]
 */
export function classifyPath(path, admission = {}, options = {}) {
  if (!path || typeof path !== 'string') {
    return { tier: null, state: 'INVALID', reasons: ['path missing'] };
  }

  const norm = path.replace(/^\.\//, '');
  const evidenceByPath = options.diff_evidence || admission.diff_evidence;

  if (PROTECTED_WORKFLOWS.test(norm)) {
    return { tier: 'T2', state: 'INVALID', reasons: ['protected CI workflow path'] };
  }

  for (const re of PROTECTED_RUNTIME_PREFIXES) {
    if (re.test(norm)) {
      return { tier: 'T2', state: 'INVALID', reasons: ['protected runtime/security path'] };
    }
  }

  const govBlock = protectedGovernanceWithoutAuth(norm, admission);
  if (govBlock) {
    return applyPathDiffEvidence(govBlock, norm, admission, evidenceByPath);
  }

  if (primaryT0Paths(admission).includes(norm) || matchesAnyGlob(norm, primaryT0Globs(admission))) {
    const row = { tier: 'T0', state: 'VALID', reasons: [] };
    return applyPathDiffEvidence(row, norm, admission, evidenceByPath);
  }

  for (const eq of admission.equivalent_t0 || []) {
    if (norm === eq.from || norm === eq.to) {
      const row = { tier: 'T0', state: 'VALID', reasons: [`proven equivalent T0 (${eq.module})`] };
      return applyPathDiffEvidence(row, norm, admission, evidenceByPath);
    }
  }

  if (matchesAnyGlob(norm, admission.owner_ack_globs)) {
    return { tier: 'T2', state: 'VALID', reasons: ['Owner-acknowledged protected expansion'] };
  }

  if (PRODUCT_RUNTIME.test(norm)) {
    const row = { tier: 'T2', state: 'INVALID', reasons: ['product runtime outside T0 admission'] };
    return applyPathDiffEvidence(row, norm, admission, evidenceByPath);
  }

  const t1AuthOk =
    governanceAmendmentAuthorized(admission) ||
    hasT0Admission(admission) ||
    matchesAnyGlob(norm, admission.companion_scope_globs || []);

  if (matchesAnyGlob(norm, admission.t1_authority_module_globs) && t1AuthOk) {
    return { tier: 'T1.1', state: 'VALID', reasons: [] };
  }

  if (isT1_2CompanionPath(norm)) {
    if (norm.includes('PROGRESS_LEDGER') && admission.hand_edit_generated === true) {
      return { tier: 'T2', state: 'INVALID', reasons: ['hand-edit MOI generated ledger block'] };
    }
    if (t1AuthOk) {
      return { tier: 'T1.2', state: 'VALID', reasons: [] };
    }
    return {
      tier: 'T2',
      state: 'REVIEW_REQUIRED',
      reasons: ['T1.2 companion path without T0 admission or governance_amendment_authorized'],
    };
  }

  if (isT1_3CompanionPath(norm)) {
    if (governanceAmendmentAuthorized(admission)) {
      return { tier: 'T1.3', state: 'VALID', reasons: [] };
    }
    return {
      tier: 'T2',
      state: 'REVIEW_REQUIRED',
      reasons: ['T1.3 coordinator evidence without governance_amendment_authorized'],
    };
  }

  if (norm === 'AGENTS.md') {
    if (governanceAmendmentAuthorized(admission)) {
      return { tier: 'T1.4', state: 'VALID', reasons: [] };
    }
    return {
      tier: 'T2',
      state: 'REVIEW_REQUIRED',
      reasons: ['T1.4 AGENTS.md without governance_amendment_authorized'],
    };
  }

  if (norm === 'architecture/CURSOR_PROJECTS_COORDINATOR.md') {
    return {
      tier: 'T2',
      state: 'REVIEW_REQUIRED',
      reasons: ['coordinator governance primary requires explicit T0 path in admission'],
    };
  }

  if (/^architecture\/[^/]+\//.test(norm) && !/^architecture\/(platform-reorientation|scripts\/coordinator)/.test(norm)) {
    return {
      tier: 'T2',
      state: 'REVIEW_REQUIRED',
      reasons: ['module architecture path without explicit T0/T1.1 admission mapping'],
    };
  }

  const fallback = {
    tier: 'T2',
    state: 'REVIEW_REQUIRED',
    reasons: ['path not mapped to T0/T1; treat as foreign or protected expansion'],
  };
  return applyPathDiffEvidence(fallback, norm, admission, evidenceByPath);
}

export function classifyChangeSet(changedPaths, admission = {}, options = {}) {
  const evidence = options.diff_evidence || admission.diff_evidence;
  const opts = { diff_evidence: evidence };

  if (!changedPaths || changedPaths.length === 0) {
    return { perPath: [], state: 'VALID', diff_evidence_summary: [] };
  }

  const perPath = changedPaths.map((p) => ({
    path: p,
    ...classifyPath(p, admission, opts),
  }));

  const diffSummary = [];
  if (evidence && typeof evidence === 'object') {
    for (const [p, ev] of Object.entries(evidence)) {
      if (changedPaths.includes(p)) {
        diffSummary.push({ path: p, kind: ev.kind, module: ev.module });
      }
    }
  }

  const order = { INVALID: 3, REVIEW_REQUIRED: 2, UNKNOWN: 1, VALID: 0 };
  const state = perPath.reduce((worst, r) => {
    const st = r.state || 'UNKNOWN';
    return order[st] > order[worst] ? st : worst;
  }, 'VALID');

  return { perPath, state, diff_evidence_summary: diffSummary };
}

function parseCliAdmission(raw) {
  if (!raw || raw === '{}') return {};
  return JSON.parse(raw);
}

if (process.argv[1] && process.argv[1].endsWith('scope-classification.mjs')) {
  const args = process.argv.slice(2);
  const pathIdx = args.indexOf('--path');
  const admIdx = args.indexOf('--admission');
  if (pathIdx >= 0 && args[pathIdx + 1]) {
    const p = args[pathIdx + 1];
    const admission = admIdx >= 0 ? parseCliAdmission(args[admIdx + 1]) : {};
    const out = classifyPath(p, admission);
    console.log(JSON.stringify({ path: p, admission, ...out }, null, 2));
  } else {
    console.error('Usage: node scope-classification.mjs --path <file> [--admission \'{}\']');
    process.exit(1);
  }
}