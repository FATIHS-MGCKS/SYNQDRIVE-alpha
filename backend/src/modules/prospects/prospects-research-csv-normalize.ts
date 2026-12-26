import { PRS_RESEARCH_CSV_CLEAR_CELL_TOKEN } from './prospects-research-csv-template.constants';

const BUSINESS_TYPE_ENUM = new Set([
  'RENTAL',
  'FLEET',
  'TAXI',
  'LOGISTICS',
  'OTHER',
]);

const GERMAN_BUSINESS_LABEL_TO_ENUM: Record<string, string> = {
  autovermietung: 'RENTAL',
  'stationärer autovermieter': 'RENTAL',
  mietwagen: 'RENTAL',
  fuhrpark: 'FLEET',
  flotte: 'FLEET',
  taxi: 'TAXI',
  taxiflotte: 'TAXI',
  logistik: 'LOGISTICS',
  spedition: 'LOGISTICS',
};

const GERMAN_POTENTIAL_PHRASE_TO_BAND: Record<string, string> = {
  'sehr hoch': 'VERY_HIGH',
  hoch: 'HIGH',
  'mittel bis hoch': 'MEDIUM_HIGH',
  'mittel-hoch': 'MEDIUM_HIGH',
  'mittel hoch': 'MEDIUM_HIGH',
  mittel: 'MEDIUM',
  'mittel bis niedrig': 'MEDIUM_LOW',
  niedrig: 'LOW',
  'qualifizierung erforderlich': 'QUALIFICATION_REQUIRED',
};

const INTEGER_COLUMNS = new Set([
  'fleet_count_exact',
  'fleet_count_estimate',
  'fleet_count_lower_bound',
  'fleet_count_upper_bound',
  'vehicle_classes_count',
  'classified_ads_count',
  'advertised_vehicles_count',
]);

export function normalizeGermanBusinessType(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;
  const upper = trimmed.toUpperCase().replace(/\s+/g, '_');
  if (BUSINESS_TYPE_ENUM.has(upper)) return upper;
  const mapped = GERMAN_BUSINESS_LABEL_TO_ENUM[trimmed.toLowerCase()];
  if (mapped) return mapped;
  return trimmed;
}

export function normalizePotentialBandFromVerbatim(
  bandRaw: string,
  verbatimRaw: string,
): string {
  const band = bandRaw.trim();
  if (band) return band;
  const key = verbatimRaw.trim().toLowerCase();
  for (const [phrase, mapped] of Object.entries(GERMAN_POTENTIAL_PHRASE_TO_BAND)) {
    if (key.startsWith(phrase)) return mapped;
  }
  return band;
}

export function normalizeResearchPhone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const collapsed = trimmed.replace(/\s+/g, '');
  if (collapsed.startsWith('+')) {
    return `+${collapsed.slice(1).replace(/\s+/g, '')}`;
  }
  return collapsed;
}

export function normalizeCountryIso2(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase();
  return trimmed;
}

function cellToUnknownOmit(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed === PRS_RESEARCH_CSV_CLEAR_CELL_TOKEN) return trimmed;
  return trimmed;
}

/** Map one raw CSV row (header-aligned) to a JSON object for schema validation. */
export function normalizeResearchCsvRow(
  rawByColumn: Record<string, string>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  for (const [column, raw] of Object.entries(rawByColumn)) {
    const value = cellToUnknownOmit(raw);
    if (value === undefined) continue;

    if (column === 'business_type') {
      out[column] = normalizeGermanBusinessType(value);
      continue;
    }
    if (column === 'phone') {
      out[column] = normalizeResearchPhone(value);
      continue;
    }
    if (column === 'country') {
      const country = normalizeCountryIso2(value);
      if (country !== undefined) out[column] = country;
      continue;
    }
    if (INTEGER_COLUMNS.has(column)) {
      if (value === PRS_RESEARCH_CSV_CLEAR_CELL_TOKEN) {
        out[column] = value;
        continue;
      }
      const asInt = Number.parseInt(value, 10);
      if (Number.isNaN(asInt) || String(asInt) !== value.trim()) {
        out[column] = value;
      } else {
        out[column] = asInt;
      }
      continue;
    }
    out[column] = value;
  }

  const bandKey = 'synqdrive_potential_band';
  const verbatimKey = 'synqdrive_potential_verbatim';
  const currentBand =
    typeof out[bandKey] === 'string' ? (out[bandKey] as string) : '';
  const verbatim =
    typeof out[verbatimKey] === 'string' ? (out[verbatimKey] as string) : '';
  const normalizedBand = normalizePotentialBandFromVerbatim(currentBand, verbatim);
  if (normalizedBand) {
    out[bandKey] = normalizedBand;
  }

  return out;
}