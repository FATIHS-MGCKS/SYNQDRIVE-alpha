/** RFC 4180 CSV serialization + formula-injection escape (research export). */

const FORMULA_PREFIX = /^(=|[@]|\t)/;
const E164_PHONE = /^\+[1-9]\d{6,14}$/;

export function researchCsvCellNeedsFormulaInjectionEscape(
  rawValue: string,
  columnName: string,
): boolean {
  if (!rawValue) return false;
  if (FORMULA_PREFIX.test(rawValue)) return true;
  if (rawValue.startsWith('-')) return true;
  if (rawValue.startsWith('+')) {
    if (columnName === 'phone') {
      const compact = rawValue.replace(/\s+/g, '');
      if (E164_PHONE.test(compact)) return false;
    }
    return true;
  }
  return false;
}

export function escapeResearchCsvCell(rawValue: string, columnName: string): string {
  let cell = rawValue;
  if (researchCsvCellNeedsFormulaInjectionEscape(cell, columnName)) {
    cell = `\t${cell}`;
  }
  if (/[",\n\r]/.test(cell)) {
    return `"${cell.replace(/"/g, '""')}"`;
  }
  return cell;
}

export function serializeResearchCsvRow(
  headers: readonly string[],
  row: Record<string, string | number | null | undefined>,
): string {
  return headers
    .map((header) => {
      const value = row[header];
      if (value === null || value === undefined) return '';
      const asString = typeof value === 'number' ? String(value) : String(value);
      return escapeResearchCsvCell(asString, header);
    })
    .join(',');
}

export function serializeResearchCsvUtf8(
  headerLine: string,
  dataRows: Array<Record<string, string | number | null | undefined>>,
): string {
  const headers = headerLine.split(',');
  const lines = [headerLine, ...dataRows.map((row) => serializeResearchCsvRow(headers, row))];
  return `${lines.join('\n')}\n`;
}