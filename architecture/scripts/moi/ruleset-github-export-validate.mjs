#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { MOI_ROOT } from './intent-constants.mjs';

const EXPORTS_DIR = path.join(MOI_ROOT, 'rulesets/exports');
const ALLOWED_RULE_TYPES = new Set([
  'deletion',
  'non_fast_forward',
  'required_status_checks',
  'update',
  'pull_request',
  'commit_message_pattern',
  'commit_author_email_pattern',
]);

function validateExport(file, json) {
  if (json.schema !== 'github.repository.ruleset.v1') {
    throw new Error(`${file}: invalid export schema`);
  }
  const rs = json.ruleset;
  if (!rs?.name || rs.target !== 'branch' || !rs.enforcement) {
    throw new Error(`${file}: invalid ruleset envelope`);
  }
  if (!rs.conditions?.ref_name?.include?.length) {
    throw new Error(`${file}: missing ref_name include`);
  }
  for (const rule of rs.rules || []) {
    if (!ALLOWED_RULE_TYPES.has(rule.type)) {
      throw new Error(`${file}: unsupported rule type ${rule.type}`);
    }
    if (rule.type === 'required_status_checks') {
      const checks = rule.parameters?.required_check;
      if (!Array.isArray(checks) || !checks.length) {
        throw new Error(`${file}: required_status_checks missing contexts`);
      }
    }
  }
  if (Array.isArray(rs.bypass_actors) && rs.bypass_actors.length) {
    for (const actor of rs.bypass_actors) {
      if (actor.bypass_mode === 'always' && actor.actor_type === 'Integration') {
        throw new Error(`${file}: blanket integration bypass forbidden`);
      }
    }
  }
}

function main() {
  if (!fs.existsSync(EXPORTS_DIR)) {
    console.log('ruleset-github-export-validate: SKIP (no exports dir)');
    return;
  }
  const files = fs.readdirSync(EXPORTS_DIR).filter((f) => f.endsWith('.json'));
  for (const file of files) {
    validateExport(file, JSON.parse(fs.readFileSync(path.join(EXPORTS_DIR, file), 'utf8')));
  }
  console.log(`ruleset-github-export-validate: OK exports=${files.length}`);
}

main();