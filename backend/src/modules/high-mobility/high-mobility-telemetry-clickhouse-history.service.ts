import { Injectable, Logger, Optional } from '@nestjs/common';
import { ClickHouseService } from '@modules/clickhouse/clickhouse.service';
import { ClickHouseMirrorRetryProducer } from '@modules/clickhouse/clickhouse-mirror-retry.producer';
import type { HmNormalizedTelemetryDto } from './dto/high-mobility.dto';
import {
  buildHmTelemetryClickhouseObservationRow,
  type HmTelemetryClickhouseObservationRow,
} from './high-mobility-telemetry-clickhouse-history.logic';

const HM_OBSERVATIONS_TABLE = 'hm_telemetry_observations';

export type HmTelemetryClickhouseMirrorInput = {
  organizationId: string;
  vehicleId: string;
  vehicleDataSourceLinkId: string;
  hmVehicleId: string;
  vin: string;
  messageId: string;
  eventAt: Date;
  schemaVersion?: string | null;
  normalized: HmNormalizedTelemetryDto;
};

@Injectable()
export class HighMobilityTelemetryClickhouseHistoryService {
  private readonly logger = new Logger(HighMobilityTelemetryClickhouseHistoryService.name);

  constructor(
    private readonly ch: ClickHouseService,
    @Optional() private readonly mirrorRetry?: ClickHouseMirrorRetryProducer,
  ) {}

  /**
   * Best-effort historical mirror after PG current-state commit (TE-05).
   * Never throws to ingestion callers.
   */
  async mirrorAfterCurrentStateCommit(input: HmTelemetryClickhouseMirrorInput): Promise<void> {
    if (!this.ch.isAvailable) {
      this.logger.debug('[HM CH history] ClickHouse unavailable — skip mirror');
      return;
    }

    const row = buildHmTelemetryClickhouseObservationRow({
      organizationId: input.organizationId,
      vehicleId: input.vehicleId,
      vehicleDataSourceLinkId: input.vehicleDataSourceLinkId,
      hmVehicleId: input.hmVehicleId,
      vin: input.vin,
      messageId: input.messageId,
      eventAt: input.eventAt,
      schemaVersion: input.schemaVersion,
      capabilityGroups: Object.keys(input.normalized.rawSignals ?? {}),
    });

    try {
      if (await this.hasObservation(row)) {
        return;
      }
      await this.insertRow(row);
    } catch (err: unknown) {
      const msg = (err as Error).message ?? String(err);
      this.logger.warn(`[HM CH history] Insert failed (${input.messageId}): ${msg}`);
      await this.mirrorRetry?.enqueue('hm_telemetry_observation', row as unknown as Record<string, unknown>, 'hm-telemetry-app');
    }
  }

  /** BullMQ retry — may throw for worker backoff. */
  async retryInsertFromQueue(payload: Record<string, unknown>): Promise<void> {
    const row = payload as unknown as HmTelemetryClickhouseObservationRow;
    if (await this.hasObservation(row)) {
      return;
    }
    await this.insertRow(row);
  }

  private async hasObservation(row: HmTelemetryClickhouseObservationRow): Promise<boolean> {
    const client = this.ch.getClient();
    const result = await client.query({
      query: `
        SELECT 1
        FROM ${HM_OBSERVATIONS_TABLE}
        WHERE org_id = {orgId:String}
          AND vehicle_data_source_link_id = {linkId:String}
          AND message_id = {messageId:String}
        LIMIT 1
      `,
      query_params: {
        orgId: row.org_id,
        linkId: row.vehicle_data_source_link_id,
        messageId: row.message_id,
      },
      format: 'JSONEachRow',
    });
    const rows = await result.json<{ '1': number }>();
    return rows.length > 0;
  }

  private async insertRow(row: HmTelemetryClickhouseObservationRow): Promise<void> {
    await this.ch.getClient().insert({
      table: HM_OBSERVATIONS_TABLE,
      values: [row],
      format: 'JSONEachRow',
    });
  }

  /**
   * Org-scoped erasure for authorized tenant delete (P4-D / TE-07).
   * Does not mutate rows for other organizations.
   */
  async deleteObservationsForTenantLink(organizationId: string, vehicleDataSourceLinkId: string): Promise<void> {
    if (!this.ch.isAvailable) {
      this.logger.debug('[HM CH history] ClickHouse unavailable — skip tenant delete');
      return;
    }
    if (!organizationId?.trim() || !vehicleDataSourceLinkId?.trim()) {
      throw new Error('HM_CH_DELETE: organizationId and vehicleDataSourceLinkId are required');
    }
    await this.ch.getClient().command({
      query: `
        ALTER TABLE ${HM_OBSERVATIONS_TABLE}
        DELETE WHERE org_id = {orgId:String}
          AND vehicle_data_source_link_id = {linkId:String}
      `,
      query_params: {
        orgId: organizationId,
        linkId: vehicleDataSourceLinkId,
      },
      clickhouse_settings: {
        mutations_sync: '1',
      },
    });
  }
}