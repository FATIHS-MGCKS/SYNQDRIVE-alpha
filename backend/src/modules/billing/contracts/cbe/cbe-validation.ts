import Ajv2020, { type ValidateFunction } from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CBE_COMMON_DEFINITIONS_RELATIVE_PATH,
  CBE_CONTRACTS_REPO_ROOT,
  CBE_SCHEMA_IDS,
  type CbeSchemaCatalogKey,
  cbeSchemaRelativePath,
} from './cbe-schema-catalog';

const validators = new Map<CbeSchemaCatalogKey, ValidateFunction>();

function readSchemaJson(relativeFromRepoRoot: string): object {
  return JSON.parse(
    readFileSync(join(CBE_CONTRACTS_REPO_ROOT, relativeFromRepoRoot), 'utf8'),
  ) as object;
}

function buildAjvWithCbeSchemas(): Ajv2020 {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  ajv.addSchema(readSchemaJson(CBE_COMMON_DEFINITIONS_RELATIVE_PATH));
  for (const key of Object.keys(CBE_SCHEMA_IDS) as CbeSchemaCatalogKey[]) {
    ajv.addSchema(readSchemaJson(cbeSchemaRelativePath(key)));
  }
  return ajv;
}

let ajvInstance: Ajv2020 | null = null;

function getAjv(): Ajv2020 {
  if (!ajvInstance) {
    ajvInstance = buildAjvWithCbeSchemas();
  }
  return ajvInstance;
}

export function getCbeSchemaValidator(key: CbeSchemaCatalogKey): ValidateFunction {
  const cached = validators.get(key);
  if (cached) {
    return cached;
  }
  const ajv = getAjv();
  const validate = ajv.getSchema(CBE_SCHEMA_IDS[key]);
  if (!validate) {
    throw new Error(`CBE schema validator missing for ${key} (${CBE_SCHEMA_IDS[key]})`);
  }
  validators.set(key, validate);
  return validate;
}

export function validateCbePayload(key: CbeSchemaCatalogKey, input: unknown): boolean {
  return getCbeSchemaValidator(key)(input) === true;
}

export function assertValidCbePayload(key: CbeSchemaCatalogKey, input: unknown): void {
  const validate = getCbeSchemaValidator(key);
  if (!validate(input)) {
    const detail = JSON.stringify(validate.errors ?? []);
    throw new Error(`CBE schema validation failed for ${key}: ${detail}`);
  }
}