import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { ProspectGeocodeSource } from '@prisma/client';
import prospectGeocodeConfig from '@config/prospect-geocode.config';
import { PrismaService } from '@shared/database/prisma.service';
import { mapboxAccessToken } from '../../stations/station-geocode.util';
import { prospectGeocodeAddressRevision } from './prospect-geocode-address.util';
import { ProspectGeocodeCacheService } from './prospect-geocode-cache.service';
import {
  PROSPECT_UNLOCATED_GEOCODE_NO_ADDRESS,
  PROSPECT_UNLOCATED_GEOCODE_NO_RESULT,
  PROSPECT_UNLOCATED_GEOCODE_NO_TOKEN,
} from './prospect-geocode.constants';
import { forwardGeocodeProspectAddress } from './prospect-forward-geocode.util';
import type { ProspectGeocodeJobData } from './prospect-geocode-job.types';
import { isProspectGeocodableAddress } from './prospect-geocode-address.util';
import { shouldEnqueueProspectGeocode } from './prospect-geocode.policy';

@Injectable()
export class ProspectGeocodeService {
  private readonly logger = new Logger(ProspectGeocodeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: ProspectGeocodeCacheService,
    @Inject(prospectGeocodeConfig.KEY)
    private readonly config: ConfigType<typeof prospectGeocodeConfig>,
  ) {}

  async processJob(data: ProspectGeocodeJobData): Promise<void> {
    if (!this.config.pipelineEnabled) return;

    const location = await this.prisma.prospectLocation.findFirst({
      where: { id: data.locationId, prospectId: data.prospectId },
    });
    if (!location) {
      this.logger.warn(`Geocode job skipped — location missing ${data.locationId}`);
      return;
    }
    if (!shouldEnqueueProspectGeocode(location)) return;

    const liveRevision = prospectGeocodeAddressRevision(location);
    if (liveRevision !== data.addressRevision) {
      this.logger.log(
        `Geocode job stale revision locationId=${data.locationId} — skipping (idempotent noop)`,
      );
      return;
    }

    if (!isProspectGeocodableAddress(location)) {
      await this.markFailure(data.locationId, PROSPECT_UNLOCATED_GEOCODE_NO_ADDRESS);
      return;
    }

    if (!mapboxAccessToken()) {
      await this.markFailure(data.locationId, PROSPECT_UNLOCATED_GEOCODE_NO_TOKEN);
      return;
    }

    let result = await this.cache.get(liveRevision);
    if (!result) {
      result = await forwardGeocodeProspectAddress(location);
      if (result) {
        await this.cache.set(liveRevision, result);
      }
    }

    if (!result) {
      await this.markFailure(data.locationId, PROSPECT_UNLOCATED_GEOCODE_NO_RESULT);
      return;
    }

    const accuracy =
      result.relevance != null ? `mapbox_relevance_${result.relevance.toFixed(2)}` : null;

    await this.prisma.prospectLocation.update({
      where: { id: data.locationId },
      data: {
        latitude: result.latitude,
        longitude: result.longitude,
        geocodeSource: ProspectGeocodeSource.MAPBOX,
        geocodeAccuracy: accuracy,
        verifiedAt: new Date(),
        unlocatedReason: null,
      },
    });
  }

  private async markFailure(locationId: string, reason: string): Promise<void> {
    await this.prisma.prospectLocation.update({
      where: { id: locationId },
      data: {
        latitude: null,
        longitude: null,
        geocodeSource: null,
        geocodeAccuracy: null,
        verifiedAt: null,
        unlocatedReason: reason,
      },
    });
  }
}