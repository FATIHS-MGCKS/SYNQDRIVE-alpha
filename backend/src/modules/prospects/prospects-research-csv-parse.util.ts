/** RFC 4180-style CSV record parsing (comma or semicolon delimiter). */

export type ProspectsResearchCsvDelimiter = ',' | ';';

export function detectCsvDelimiter(headerLine: string): ProspectsResearchCsvDelimiter {
  const commas = (headerLine.match(/,/g) ?? []).length;
  const semicolons = (headerLine.match(/;/g) ?? []).length;
  return semicolons > commas ? ';' : ',';
}

export function parseCsvRecords(content: string, delimiter: ProspectsResearchCsvDelimiter): string[][] {
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i]!;

    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      if (row.some((cell) => cell.length > 0) || records.length > 0) {
        records.push(row);
      }
      row = [];
    } else if (ch === '\r') {
      if (content[i + 1] === '\n') {
        continue;
      }
      row.push(field);
      field = '';
      if (row.some((cell) => cell.length > 0) || records.length > 0) {
        records.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new Error('PRS_CSV_UNTERMINATED_QUOTE');
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    records.push(row);
  }

  while (records.length > 0 && records[records.length - 1]!.every((c) => c === '')) {
    records.pop();
  }

  return records;
}

export function stripUtf8Bom(text: string): string {
  return text.replace(/^\uFEFF/, '');
}