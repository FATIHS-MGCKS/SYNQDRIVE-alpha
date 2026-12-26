import { NestFactory } from '@nestjs/core';
import { RawBodyRequest } from '@nestjs/common/interfaces';
import { NestExpressApplication } from '@nestjs/platform-express';
import type { Request } from 'express';
import { ValidationPipe, Logger, LogLevel, BadRequestException } from '@nestjs/common';
import { buildValidationFailedResponse } from '@shared/validation/validation-error.util';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import * as compression from 'compression';
import { join } from 'path';
import { AppModule } from './app.module';
import { SpaFallbackController } from './spa-fallback.controller';
import { RequestLoggingInterceptor } from '@shared/interceptors/request-logging.interceptor';

/**
 * Resolve active log levels.
 *
 * NestJS treats the levels array as an explicit allowlist (NOT a threshold), so
 * `['debug']` would suppress error/warn/log. To keep the intuitive meaning of a
 * single value (e.g. the common `LOG_LEVEL=debug`), we treat one token as a
 * *threshold* — that level and everything more severe.
 *
 * Precedence:
 *   1. `LOG_LEVEL` single token  -> threshold (e.g. debug => error,warn,log,debug).
 *   2. `LOG_LEVEL` comma list     -> explicit set (advanced, e.g. "error,warn").
 *   3. Unset -> NODE_ENV default — production: error/warn/log (no debug/verbose),
 *      otherwise the full set. Prevents prod from effectively running at debug.
 */
function resolveLogLevels(): LogLevel[] {
  // Ordered from least to most verbose. `fatal` always rides along with `error`.
  const order: LogLevel[] = ['error', 'warn', 'log', 'debug', 'verbose'];
  const raw = (process.env.LOG_LEVEL || '').trim().toLowerCase();

  if (raw) {
    const tokens = raw.split(',').map((s) => s.trim()).filter(Boolean);

    // Single token => threshold (that level and everything more severe).
    if (tokens.length === 1) {
      const idx = order.indexOf(tokens[0] as LogLevel);
      if (idx >= 0) return ['fatal', ...order.slice(0, idx + 1)];
    }

    // Multiple tokens => explicit set.
    const explicit = tokens.filter((s): s is LogLevel =>
      (order as string[]).includes(s) || s === 'fatal',
    );
    if (explicit.length) {
      return explicit.includes('error') && !explicit.includes('fatal')
        ? ['fatal', ...explicit]
        : explicit;
    }
  }

  const isProd = (process.env.NODE_ENV || 'development') === 'production';
  return isProd
    ? ['fatal', 'error', 'warn', 'log']
    : ['fatal', 'error', 'warn', 'log', 'debug', 'verbose'];
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const logLevels = resolveLogLevels();
  const appModule = await AppModule.forRootAsync();

  // Enable raw body for reliable webhook HMAC signature verification
  const app = await NestFactory.create<NestExpressApplication>(appModule, {
    rawBody: true,
    logger: logLevels,
  });
  // Deploy gate: prove the module graph and every provider resolve before a
  // release is promoted. Exits without binding a port so it can run alongside
  // the live instance.
  if (process.env.SYNQDRIVE_BOOT_CHECK === '1') {
    logger.log('Boot check OK — module graph and providers resolved');
    await app.close();
    // Deploy gate must terminate the process: Bull/Redis/Prisma handles keep the
    // event loop alive after app.close(), which would make `timeout 120` fail (124).
    process.exit(0);
  }

  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('app.port', 3000);
  const apiPrefix = configService.get<string>('app.apiPrefix', 'api');
  const apiVersion = configService.get<string>('app.apiVersion', 'v1');

  app.setGlobalPrefix(`${apiPrefix}/${apiVersion}`, {
    exclude: ['master', 'master/(.*)', 'rental', 'rental/(.*)'],
  });

  app.use(helmet());
  app.use(compression());

  // Explicit request body-size limits. Must accommodate the base64 image / signature
  // endpoints (vehicle damage & exterior images, handover signatures) while bounding
  // abuse. useBodyParser() keeps the rawBody capture used for webhook HMAC verification.
  const bodyLimit = process.env.HTTP_BODY_LIMIT || '12mb';
  const captureRawBody = (req: RawBodyRequest<Request>, _res: unknown, buf: Buffer) => {
    req.rawBody = buf;
  };
  app.useBodyParser('json', { limit: bodyLimit, verify: captureRawBody });
  app.useBodyParser('urlencoded', { limit: bodyLimit, extended: true, verify: captureRawBody });
  app.useBodyParser('text', {
    limit: bodyLimit,
    type: ['text/csv', 'text/plain'],
    verify: captureRawBody,
  });

  // CORS: explicit allowlist from config — no wildcard origin
  const allowedOrigins = configService.get<string[]>('app.corsOrigins', []);
  app.enableCors({
    origin: (origin, callback) => {
      // Allow server-to-server requests (no Origin header) and allowlisted origins
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        logger.warn(`CORS blocked request from: ${origin}`);
        callback(new Error(`Origin ${origin} not allowed by CORS policy`), false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-seed-token', 'x-hm-signature', 'x-dimo-signature', 'stripe-signature'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      exceptionFactory: (errors) =>
        new BadRequestException(buildValidationFailedResponse(errors)),
    }),
  );

  // GlobalExceptionFilter is registered via APP_FILTER in AppModule (DI + privileged failure audit).
  app.useGlobalInterceptors(new RequestLoggingInterceptor());

  const swaggerEnabled = configService.get<boolean>('app.swaggerEnabled', false);
  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('SynqDrive API')
      .setDescription('Multi-tenant SaaS platform for mobility and vehicle operations')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document);
    logger.log('Swagger docs available at /docs');
  } else {
    logger.log('Swagger docs disabled (production default; set SWAGGER_ENABLED=true to enable)');
  }

  await app.listen(port);
  logger.log(`SynqDrive backend running on port ${port}`);
  logger.log(`API prefix: ${apiPrefix}/${apiVersion}`);
  logger.log(`Active log levels: [${logLevels.join(', ')}]`);
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
