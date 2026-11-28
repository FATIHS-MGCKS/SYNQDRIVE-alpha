/**
 * USR-P3A.3C — production-equivalent AppModule bootstrap on disposable PostgreSQL.
 *
 * RUN: USR_P3A3_FULL_APPMODULE_BOOT_PG=1 DATABASE_URL=postgresql://...@127.0.0.1:5432/usr_p2_... \
 *   npx jest usr-p3a3-full-appmodule-boot.postgres.integration.spec --runInBand
 */
import { execFileSync } from 'node:child_process';
import { createClient } from 'redis';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import * as request from 'supertest';
import { AppModule } from '../../app.module';
import { MasterGlobalIdentityService } from '@modules/users/master-global-identity.service';

const OPT_IN = 'USR_P3A3_FULL_APPMODULE_BOOT_PG';
const run = process.env[OPT_IN] === '1';

function assertDisposableDatabaseUrl(): void {
  const raw = process.env.DATABASE_URL ?? '';
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('DATABASE_URL must be a valid URL');
  }
  const host = parsed.hostname;
  if (!/^(127\.0\.0\.1|localhost)$/i.test(host)) {
    throw new Error(`DATABASE_URL must target loopback disposable PostgreSQL (got host ${host})`);
  }
  if (/srv1374778|app\.synqdrive|production/i.test(raw)) {
    throw new Error('Refusing production-like DATABASE_URL');
  }
  const dbName = decodeURIComponent(parsed.pathname.replace(/^\//, '')).split('?')[0] ?? '';
  if (!/^usr_p2_/i.test(dbName)) {
    throw new Error(`DATABASE_URL database must match usr_p2_* disposable prefix (got ${dbName})`);
  }
}

function assertLoopbackRedisEnv(): { host: string; port: number } {
  const urlRaw = process.env.REDIS_URL;
  let host = process.env.REDIS_HOST ?? '127.0.0.1';
  let port = Number(process.env.REDIS_PORT ?? '56379');
  if (urlRaw) {
    let parsed: URL;
    try {
      parsed = new URL(urlRaw);
    } catch {
      throw new Error('REDIS_URL must be a valid URL when set');
    }
    host = parsed.hostname;
    port = Number(parsed.port || '6379');
    if (!/^(127\.0\.0\.1|localhost)$/i.test(host)) {
      throw new Error(`REDIS_URL must target loopback (got host ${host})`);
    }
  }
  if (!/^(127\.0\.0\.1|localhost)$/i.test(host)) {
    throw new Error(`REDIS_HOST must be loopback (got ${host})`);
  }
  return { host, port };
}

(run ? describe : describe.skip)('USR-P3A.3C full AppModule boot (PostgreSQL)', () => {
  jest.setTimeout(420_000);
  const envBackup = { ...process.env };
  const backendRoot = join(__dirname, '../../..');

  beforeAll(() => {
    assertDisposableDatabaseUrl();
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'usr-p3a3-full-appmodule-boot-secret';
    if (!process.env.REDIS_URL && !process.env.REDIS_HOST) {
      process.env.REDIS_HOST = process.env.USR_P3A3_REDIS_HOST ?? '127.0.0.1';
      process.env.REDIS_PORT = process.env.USR_P3A3_REDIS_PORT ?? '56379';
    }
    assertLoopbackRedisEnv();
    Object.assign(process.env, {
      IAM_MFA_MASTER_ADMIN_ENABLED: 'true',
      IAM_MFA_STEP_UP_ENFORCED: 'true',
    });
  });

  afterAll(() => {
    process.env = { ...envBackup };
  });

  it('SYNQDRIVE_BOOT_CHECK resolves full AppModule graph', () => {
    execFileSync('npm', ['run', 'build'], {
      cwd: backendRoot,
      stdio: 'pipe',
      env: { ...process.env, NODE_ENV: 'test' },
    });
    execFileSync(
      'node',
      ['dist/src/main.js'],
      {
        cwd: backendRoot,
        env: { ...process.env, SYNQDRIVE_BOOT_CHECK: '1' },
        stdio: 'pipe',
        timeout: 180_000,
      },
    );
  });

  it('Nest AppModule serves GET /api/v1/health and resolves MasterGlobalIdentityService', async () => {
    const { host, port } = assertLoopbackRedisEnv();
    const redis = createClient({
      socket: { host, port, connectTimeout: 5_000 },
    });
    await redis.connect();
    await redis.ping();
    await redis.quit();

    const appModule = await AppModule.forRootAsync();
    const app = await NestFactory.create(appModule, { logger: ['error'] });
    try {
      app.setGlobalPrefix('api/v1', {
        exclude: ['master', 'master/(.*)', 'rental', 'rental/(.*)'],
      });
      await app.init();
      const identity = app.get(MasterGlobalIdentityService);
      expect(identity).toBeInstanceOf(MasterGlobalIdentityService);
      await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    } finally {
      await app.close();
    }
  });
});