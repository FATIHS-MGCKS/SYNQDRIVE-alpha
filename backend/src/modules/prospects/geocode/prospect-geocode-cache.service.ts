import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import prospectGeocodeConfig from '@config/prospect-geocode.config';
import { RedisService } from '@shared/redis/redis.service';
import { PROSPECT_GEOCODE_CACHE_KEY_PREFIX } from './prospect-geocode.constants';
import type { ProspectForwardGeocodeResult } from './prospect-forward-geocode.util';

@Injectable()
export class ProspectGeocodeCacheService {
  private readonly logger = new Logger(ProspectGeocodeCacheService.name);

  constructor(
    private readonly redis: RedisService,
    @Inject(prospectGeocodeConfig.KEY)
    private readonly config: ConfigType<typeof prospectGeocodeConfig>,
  ) {}

  isCacheEnabled(): boolean {
    return (
      this.config.pipelineEnabled &&
      this.config.cacheEnabled &&
      this.config.cacheTtlSeconds > 0
    );
  }

  cacheTtlSeconds(): number {
    return this.config.cacheTtlSeconds;
  }

  private redisKey(addressRevision: string): string {
    return `${PROSPECT_GEOCODE_CACHE_KEY_PREFIX}${addressRevision}`;
  }

  async get(addressRevision: string): Promise<ProspectForwardGeocodeResult | null> {
    if (!this.isCacheEnabled()) return null;
    try {
      const raw = await this.redis.get(this.redisKey(addressRevision));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ProspectForwardGeocodeResult;
      if (
        typeof parsed.latitude !== 'number' ||
        typeof parsed.longitude !== 'number' ||
        !Number.isFinite(parsed.latitude) ||
        !Number.isFinite(parsed.longitude)
      ) {
        return null;
      }
      return parsed;
    } catch (err) {
      this.logger.warn(`Geocode cache read failed: ${(err as Error).message}`);
      return null;
    }
  }

  async set(addressRevision: string, value: ProspectForwardGeocodeResult): Promise<void> {
    if (!this.isCacheEnabled()) return;
    try {
      await this.redis.setex(
        this.redisKey(addressRevision),
        this.config.cacheTtlSeconds,
        JSON.stringify(value),
      );
    } catch (err) {
      this.logger.warn(`Geocode cache write failed: ${(err as Error).message}`);
    }
  }
}