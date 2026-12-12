#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { MOI_ROOT } from './intent-constants.mjs';

const PROFILES_DIR = path.join(MOI_ROOT, 'rulesets/profiles');

function validateProfile(file, json) {
  if (json.schema !== 'moi.ruleset.profile.v1') {
    throw new Error(`${file}: invalid schema`);
  }
  if (!json.profile_id || typeof json.profile_id !== 'string') {
    throw new Error(`${file}: missing profile_id`);
  }
  if (json.live_activation === 'NOT_APPLIED' && json.profile_id.includes('normal')) {
    if (json.operational_semantics?.privileged_moi_merge_to_main !== true) {
      throw new Error(`${file}: normal target must declare privileged merge when activated`);
    }
  }
}

function main() {
  const files = fs.readdirSync(PROFILES_DIR).filter((f) => f.endsWith('.json'));
  for (const file of files) {
    const p = path.join(PROFILES_DIR, file);
    validateProfile(file, JSON.parse(fs.readFileSync(p, 'utf8')));
  }
  console.log(`ruleset-profile-validate: OK profiles=${files.length}`);
}

main();