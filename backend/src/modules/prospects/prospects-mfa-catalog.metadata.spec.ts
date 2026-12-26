import { METHOD_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { MASTER_ADMIN_MFA_ACTION_KEY } from '@shared/decorators/require-master-admin-mfa.decorator';
import { STEP_UP_ACTION, type StepUpActionCode } from '@modules/iam-mfa/iam-mfa.policy';
import { ProspectsController } from './prospects.controller';
import { PROSPECTS_MASTER_ADMIN_MFA } from './prospects-master-admin-mfa.catalog';

const MUTATING_METHODS = new Set<RequestMethod>([
  RequestMethod.POST,
  RequestMethod.PUT,
  RequestMethod.PATCH,
  RequestMethod.DELETE,
]);

const VALID_MUTATION_ACTIONS = new Set<StepUpActionCode>([
  PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION,
]);

type ProspectHandler = keyof ProspectsController & string;

/** POST handlers that do not mutate canonical CRM state (parse-only preview). */
const POST_HANDLERS_WITHOUT_MFA = new Set<ProspectHandler>(['previewResearchCsvImport']);

function controllerPrototype(): Record<string, object> {
  return ProspectsController.prototype as unknown as Record<string, object>;
}

function handlerMethodNames(controller: typeof ProspectsController): ProspectHandler[] {
  const proto = controller.prototype as unknown as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto).filter((name) => {
    if (name === 'constructor') return false;
    return typeof proto[name] === 'function';
  }) as ProspectHandler[];
}

function httpMethod(methodName: ProspectHandler): RequestMethod | undefined {
  return Reflect.getMetadata(METHOD_METADATA, controllerPrototype()[methodName]);
}

function mfaAction(methodName: ProspectHandler): StepUpActionCode | undefined {
  return Reflect.getMetadata(MASTER_ADMIN_MFA_ACTION_KEY, controllerPrototype()[methodName]);
}

describe('ProspectsController — MA catalog MFA metadata (PRS-U-P3-006)', () => {
  it('has no class-level step-up metadata', () => {
    expect(Reflect.getMetadata(MASTER_ADMIN_MFA_ACTION_KEY, ProspectsController)).toBeUndefined();
  });

  it('read handlers have no step-up metadata', () => {
    for (const name of handlerMethodNames(ProspectsController)) {
      const method = httpMethod(name);
      if (method === undefined || method === RequestMethod.GET || method === RequestMethod.HEAD) {
        expect(mfaAction(name)).toBeUndefined();
      }
    }
  });

  it('every mutating handler has valid per-route RequireMasterAdminMfa metadata', () => {
    const violations: string[] = [];
    for (const name of handlerMethodNames(ProspectsController)) {
      const method = httpMethod(name);
      if (method === undefined || !MUTATING_METHODS.has(method)) {
        continue;
      }
      if (POST_HANDLERS_WITHOUT_MFA.has(name)) {
        expect(mfaAction(name)).toBeUndefined();
        continue;
      }
      const action = mfaAction(name);
      if (action === undefined || !VALID_MUTATION_ACTIONS.has(action)) {
        violations.push(`${name} (HTTP ${RequestMethod[method]}) -> ${String(action)}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('catalog mutations and convert use MASTER_PLATFORM_SETTINGS', () => {
    for (const name of [
      'create',
      'update',
      'import',
      'delete',
      'convertToOrganization',
    ] as const) {
      expect(mfaAction(name)).toBe(STEP_UP_ACTION.MASTER_PLATFORM_SETTINGS);
      expect(mfaAction(name)).toBe(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION);
    }
  });
});