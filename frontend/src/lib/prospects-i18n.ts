import type { TranslationKey } from '../i18n/LanguageContext';
import type {
  ApiBusinessType,
  ApiProspectPriority,
  ApiProspectStatus,
} from './prospects.types';

export function prospectStatusTranslationKey(status: ApiProspectStatus): TranslationKey {
  const map: Record<ApiProspectStatus, TranslationKey> = {
    NEW: 'master.prospects.enum.status.new',
    CONTACTED: 'master.prospects.enum.status.contacted',
    QUALIFIED: 'master.prospects.enum.status.qualified',
    NEGOTIATION: 'master.prospects.enum.status.negotiation',
    CONVERTED: 'master.prospects.enum.status.converted',
    LOST: 'master.prospects.enum.status.lost',
  };
  return map[status];
}

export function prospectPriorityTranslationKey(priority: ApiProspectPriority): TranslationKey {
  const map: Record<ApiProspectPriority, TranslationKey> = {
    LOW: 'master.prospects.enum.priority.low',
    MEDIUM: 'master.prospects.enum.priority.medium',
    HIGH: 'master.prospects.enum.priority.high',
    URGENT: 'master.prospects.enum.priority.urgent',
  };
  return map[priority];
}

export function prospectBusinessTypeTranslationKey(type: ApiBusinessType): TranslationKey {
  const map: Record<ApiBusinessType, TranslationKey> = {
    RENTAL: 'master.prospects.enum.businessType.rental',
    FLEET: 'master.prospects.enum.businessType.fleet',
    TAXI: 'master.prospects.enum.businessType.taxi',
    LOGISTICS: 'master.prospects.enum.businessType.logistics',
    OTHER: 'master.prospects.enum.businessType.other',
  };
  return map[type];
}

const UI_STATUS_LABEL_KEYS: Record<string, TranslationKey> = {
  New: 'master.prospects.enum.status.new',
  Enriched: 'master.prospects.enum.clientStatus.enriched',
  'Ready to Contact': 'master.prospects.enum.clientStatus.readyToContact',
  Contacted: 'master.prospects.enum.status.contacted',
  Replied: 'master.prospects.enum.clientStatus.replied',
  Qualified: 'master.prospects.enum.status.qualified',
  'Not Interested': 'master.prospects.enum.clientStatus.notInterested',
  Negotiation: 'master.prospects.enum.status.negotiation',
  Lost: 'master.prospects.enum.status.lost',
  Converted: 'master.prospects.enum.status.converted',
};

const UI_PRIORITY_LABEL_KEYS: Record<string, TranslationKey> = {
  Low: 'master.prospects.enum.priority.low',
  Medium: 'master.prospects.enum.priority.medium',
  High: 'master.prospects.enum.priority.high',
  Urgent: 'master.prospects.enum.priority.urgent',
};

const UI_BUSINESS_TYPE_LABEL_KEYS: Record<string, TranslationKey> = {
  Rental: 'master.prospects.enum.businessType.rental',
  Fleet: 'master.prospects.enum.businessType.fleet',
  Taxi: 'master.prospects.enum.businessType.taxi',
  Logistics: 'master.prospects.enum.businessType.logistics',
  Other: 'master.prospects.enum.businessType.other',
  'Taxi Company': 'master.prospects.add.option.taxiCompany',
  'Rental Company': 'master.prospects.add.option.rentalCompany',
  'Fleet Operator': 'master.prospects.add.option.fleetOperator',
  'Logistics Company': 'master.prospects.add.option.logisticsCompany',
  'Courier Service': 'master.prospects.add.option.courierService',
  'Shuttle Service': 'master.prospects.add.option.shuttleService',
  'Medical Transport': 'master.prospects.add.option.medicalTransport',
  'Driving School': 'master.prospects.add.option.drivingSchool',
  'Car Sharing': 'master.prospects.add.option.carSharing',
  'Workshop Partner': 'master.prospects.add.option.workshopPartner',
};

export function prospectUiStatusLabelKey(label: string): TranslationKey | undefined {
  return UI_STATUS_LABEL_KEYS[label];
}

export function prospectUiPriorityLabelKey(label: string): TranslationKey | undefined {
  return UI_PRIORITY_LABEL_KEYS[label];
}

export function prospectUiBusinessTypeLabelKey(label: string): TranslationKey | undefined {
  return UI_BUSINESS_TYPE_LABEL_KEYS[label];
}

export function translateProspectUiStatusLabel(
  label: string,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
): string {
  const key = prospectUiStatusLabelKey(label);
  return key ? t(key) : label;
}

export function translateProspectUiPriorityLabel(
  label: string,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
): string {
  const key = prospectUiPriorityLabelKey(label);
  return key ? t(key) : label;
}

export function translateProspectUiBusinessTypeLabel(
  label: string,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
): string {
  const key = prospectUiBusinessTypeLabelKey(label);
  return key ? t(key) : label;
}