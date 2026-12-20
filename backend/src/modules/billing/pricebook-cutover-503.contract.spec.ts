import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '@shared/decorators/roles.decorator';
import { BillingController } from './billing.controller';
import {
  getPricebookMutationsDrainingRetryAfterSeconds,
  isPricebookMutationsDrainingEnabled,
} from './pricebook-mutations-draining.config';
import { PRICEBOOK_MUTATIONS_DRAINING_CODE } from './pricebook-mutations-draining.errors';
import { PricebookMutationsDrainingExceptionFilter } from './pricebook-mutations-draining-exception.filter';
import { PricebookMutationsDrainingException } from './pricebook-mutations-draining.errors';
import { PRICEBOOK_MUTATION_ROUTE_KEY } from './pricebook-mutations-draining.decorator';
import { PricebookMutationsDrainingGuard } from './pricebook-mutations-draining.guard';

describe('CUTOVER-503 pricebook mutations draining barrier', () => {
  const envBackup = { ...process.env };

  afterEach(() => {
    process.env = { ...envBackup };
  });

  function mockContext(handler: object): ExecutionContext {
    return {
      getHandler: () => handler,
      getClass: () => BillingController,
    } as ExecutionContext;
  }

  it('defaults draining flag to false', () => {
    delete process.env.BILLING_PRICEBOOK_MUTATIONS_DRAINING;
    expect(isPricebookMutationsDrainingEnabled()).toBe(false);
  });

  it('blocks decorated mutation routes with PRICEBOOK_MUTATIONS_DRAINING when draining is enabled', () => {
    process.env.BILLING_PRICEBOOK_MUTATIONS_DRAINING = 'true';
    process.env.BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS = '120';
    const reflector = {
      getAllAndOverride: (key: string) =>
        key === PRICEBOOK_MUTATION_ROUTE_KEY ? true : undefined,
    } as unknown as Reflector;
    const guard = new PricebookMutationsDrainingGuard(reflector);
    expect(() =>
      guard.canActivate(mockContext(BillingController.prototype.saveDraftPriceVersion)),
    ).toThrow(PricebookMutationsDrainingException);
    try {
      guard.canActivate(mockContext(BillingController.prototype.saveDraftPriceVersion));
    } catch (err) {
      const ex = err as PricebookMutationsDrainingException;
      expect(ex.getResponse()).toMatchObject({ code: PRICEBOOK_MUTATIONS_DRAINING_CODE });
      expect(ex.retryAfterSeconds).toBe(120);
    }
  });

  it('allows GET handlers without mutation metadata while draining', () => {
    process.env.BILLING_PRICEBOOK_MUTATIONS_DRAINING = 'true';
    const reflector = {
      getAllAndOverride: () => undefined,
    } as unknown as Reflector;
    const guard = new PricebookMutationsDrainingGuard(reflector);
    expect(
      guard.canActivate(mockContext(BillingController.prototype.listPriceBooks)),
    ).toBe(true);
  });

  it('emits Retry-After on the exception filter', () => {
    const filter = new PricebookMutationsDrainingExceptionFilter();
    const setHeader = jest.fn();
    const status = jest.fn(() => ({ json: jest.fn() }));
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ setHeader, status }),
      }),
    } as unknown as Parameters<PricebookMutationsDrainingExceptionFilter['catch']>[1];
    filter.catch(new PricebookMutationsDrainingException(90), host);
    expect(setHeader).toHaveBeenCalledWith('Retry-After', '90');
    expect(status).toHaveBeenCalledWith(503);
  });

  it('ships controlled cutover release wrapper (no canonical rolling)', () => {
    const { readFileSync, existsSync } = require('node:fs');
    const { join } = require('node:path');
    const root = join(__dirname, '../../..');
    expect(existsSync(join(root, 'scripts/ops/vps-billing-pricebook-cutover-release.sh'))).toBe(true);
    const deploy = readFileSync(join(root, 'scripts/ops/vps-deploy-release.sh'), 'utf8');
    expect(deploy).toContain('SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING');
    expect(deploy).toContain('billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed');
  });

  it('documents external nginx barrier before new binaries', () => {
    const { readFileSync, existsSync } = require('node:fs');
    const { join } = require('node:path');
    const root = join(__dirname, '../../..');
    expect(existsSync(join(root, 'scripts/ops/billing-pricebook-cutover-external-barrier.conf.snippet'))).toBe(false);
    const httpTmpl = readFileSync(join(root, 'scripts/ops/billing-pricebook-cutover-nginx-barrier.http.conf.tmpl'), 'utf8');
    const serverTmpl = readFileSync(join(root, 'scripts/ops/billing-pricebook-cutover-nginx-barrier.server.conf.tmpl'), 'utf8');
    expect(httpTmpl).toContain('map $request_method');
    expect(httpTmpl).not.toMatch(/^\s*location\b/m);
    expect(serverTmpl).toContain('PRICEBOOK_MUTATIONS_DRAINING');
    expect(serverTmpl).not.toMatch(/^\s*map\b/m);
  });

  it('lists P2–P5 migration manifest for rolling interlock', () => {
    const { readFileSync, existsSync } = require('node:fs');
    const { join } = require('node:path');
    const manifest = join(
      __dirname,
      '../../../scripts/ops/billing-pricebook-cutover-p2-p5-migrations.manifest',
    );
    expect(existsSync(manifest)).toBe(true);
    const body = readFileSync(manifest, 'utf8');
    expect(body).toContain('20261208110000_billing_pricebook_p2_integrity_atomicity');
    expect(body).toContain('20261210100000_billing_pricebook_p5_mapping_account_identity');
  });

  it('documents BILLING_PRICEBOOK_MUTATIONS_DRAINING in backend/.env.example (default unset/false)', () => {
    const { readFileSync } = require('node:fs');
    const { join } = require('node:path');
    const envExample = readFileSync(join(__dirname, '../../../.env.example'), 'utf8');
    expect(envExample).toContain('BILLING_PRICEBOOK_MUTATIONS_DRAINING');
    expect(envExample).not.toContain('BILLING_PRICEBOOK_MUTATIONS_DRAINING=true');
  });

  it.each([
    'createPriceBook',
    'createDraftVersion',
    'saveDraftPriceVersion',
    'publishPriceVersion',
    'duplicatePriceVersion',
    'archivePriceVersion',
    'cancelScheduledPriceVersion',
    'deleteDraftPriceVersion',
  ] as const)('%s is MASTER_ADMIN mutation with draining metadata', (method) => {
    expect(Reflect.getMetadata(ROLES_KEY, BillingController.prototype[method])).toEqual([
      'MASTER_ADMIN',
    ]);
    expect(
      Reflect.getMetadata(PRICEBOOK_MUTATION_ROUTE_KEY, BillingController.prototype[method]),
    ).toBe(true);
  });

  it('does not mark simulatePriceVersion as a mutation route', () => {
    expect(
      Reflect.getMetadata(PRICEBOOK_MUTATION_ROUTE_KEY, BillingController.prototype.simulatePriceVersion),
    ).toBeUndefined();
  });

  it('uses bounded default retry-after when env is invalid', () => {
    delete process.env.BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS;
    expect(getPricebookMutationsDrainingRetryAfterSeconds()).toBe(300);
    process.env.BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS = '0';
    expect(getPricebookMutationsDrainingRetryAfterSeconds()).toBe(300);
  });
});