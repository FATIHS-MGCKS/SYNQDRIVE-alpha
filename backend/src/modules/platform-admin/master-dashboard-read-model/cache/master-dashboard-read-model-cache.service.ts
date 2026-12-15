import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '@shared/redis/redis.service';
import type { MasterDashboardV2SectionSlot } from '../master-dashboard-read-model.types';
import {
  buildMasterDashboardCacheKey,
  buildMasterDashboardFingerprintKeyPattern,
  buildMasterDashboardGenerationKey,
  buildMasterDashboardParamHash,
} from './master-dashboard-cache-key';
import { masterDashboardSectionCacheTtlSeconds } from './master-dashboard-section-ttl';
import type {
  MasterDashboardCacheIdentity,
  MasterDashboardCacheParamInput,
  MasterDashboardCacheableSectionKey,
  MasterDashboardCachedSectionRecord,
} from './master-dashboard-cache.types';

export function assertCacheGenerationFresh(
  payloadGeneration: number | undefined,
  currentGeneration: number,
): boolean {
  const gen = payloadGeneration ?? 0;
  return gen >= currentGeneration;
}

@Injectable()
export class MasterDashboardReadModelCacheService {
  private readonly logger = new Logger(MasterDashboardReadModelCacheService.name);

  /** Fail-closed bypass when invalidation publish fails (CACHE_SECURITY §4). */
  private readonly bypassSections = new Set<MasterDashboardCacheableSectionKey>();

  constructor(private readonly redis: RedisService) {}

  shouldBypass(section: MasterDashboardCacheableSectionKey): boolean {
    return this.bypassSections.has(section);
  }

  clearBypassForTests(section: MasterDashboardCacheableSectionKey): void {
    this.bypassSections.delete(section);
  }

  async getCurrentGeneration(section: MasterDashboardCacheableSectionKey): Promise<number> {
    const raw = await this.redis.get(buildMasterDashboardGenerationKey(section));
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }

  async readSectionSlot(
    section: MasterDashboardCacheableSectionKey,
    identity: MasterDashboardCacheIdentity,
    params?: MasterDashboardCacheParamInput,
  ): Promise<MasterDashboardV2SectionSlot | null> {
    if (this.shouldBypass(section)) {
      return null;
    }
    const paramHash = buildMasterDashboardParamHash(params);
    const key = buildMasterDashboardCacheKey(section, identity, paramHash);
    const [currentGen, raw] = await Promise.all([
      this.getCurrentGeneration(section),
      this.redis.get(key),
    ]);
    if (!raw) return null;
    let record: MasterDashboardCachedSectionRecord;
    try {
      record = JSON.parse(raw) as MasterDashboardCachedSectionRecord;
    } catch {
      return null;
    }
    if (!assertCacheGenerationFresh(record.slot.cacheGeneration, currentGen)) {
      return null;
    }
    return record.slot;
  }

  async writeSectionSlot(
    section: MasterDashboardCacheableSectionKey,
    identity: MasterDashboardCacheIdentity,
    slot: MasterDashboardV2SectionSlot,
    params?: MasterDashboardCacheParamInput,
  ): Promise<void> {
    if (this.shouldBypass(section)) {
      return;
    }
    const currentGen = await this.getCurrentGeneration(section);
    const stamped: MasterDashboardV2SectionSlot = {
      ...slot,
      cacheGeneration: Math.max(slot.cacheGeneration ?? 0, currentGen),
    };
    const paramHash = buildMasterDashboardParamHash(params);
    const key = buildMasterDashboardCacheKey(section, identity, paramHash);
    const record: MasterDashboardCachedSectionRecord = {
      slot: stamped,
      storedAtMs: Date.now(),
    };
    const ttlSeconds = masterDashboardSectionCacheTtlSeconds(section);
    await this.redis.set(key, JSON.stringify(record), 'EX', ttlSeconds);
  }

  /** Increments generation fence; on failure marks section bypass (fail-closed). */
  async invalidateSection(section: MasterDashboardCacheableSectionKey): Promise<boolean> {
    try {
      await this.redis.incr(buildMasterDashboardGenerationKey(section));
      this.bypassSections.delete(section);
      return true;
    } catch (err: unknown) {
      this.logger.warn(
        `Master Dashboard cache invalidation failed for ${section}: ${(err as Error).message ?? err}`,
      );
      this.bypassSections.add(section);
      return false;
    }
  }

  async deleteKeysForIdentity(
    section: MasterDashboardCacheableSectionKey,
    identity: MasterDashboardCacheIdentity,
  ): Promise<void> {
    const pattern = buildMasterDashboardFingerprintKeyPattern(section, identity);
    let cursor = '0';
    do {
      const [next, keys] = await this.redis.scan(cursor, 'MATCH', pattern, 'COUNT', 64);
      cursor = next;
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    } while (cursor !== '0');
  }

  async invalidatePrincipal(
    identity: MasterDashboardCacheIdentity,
    sections: readonly MasterDashboardCacheableSectionKey[] = [
      'technical',
      'operational',
      'executive',
      'organizations',
      'identities',
      'fleet',
      'billing_snapshot',
      'action_center',
      'processing',
      'resilience',
    ],
  ): Promise<void> {
    for (const section of sections) {
      await this.deleteKeysForIdentity(section, identity);
      await this.invalidateSection(section);
    }
  }
}