import {
  escapeResearchCsvCell,
  researchCsvCellNeedsFormulaInjectionEscape,
  serializeResearchCsvUtf8,
} from './prospects-research-csv-serialize.util';

describe('prospects-research-csv-serialize.util', () => {
  it('does not escape E.164 phone values starting with +', () => {
    expect(researchCsvCellNeedsFormulaInjectionEscape('+4930123456789', 'phone')).toBe(false);
    expect(escapeResearchCsvCell('+4930123456789', 'phone')).toBe('+4930123456789');
  });

  it('escapes formula-like cells with tab prefix', () => {
    expect(escapeResearchCsvCell('=SUM(A1:A2)', 'research_notes')).toBe('\t=SUM(A1:A2)');
    expect(escapeResearchCsvCell('-bad', 'company_name')).toBe('\t-bad');
    expect(escapeResearchCsvCell('+notphone', 'company_name')).toBe('\t+notphone');
    expect(escapeResearchCsvCell('@cmd', 'research_notes')).toBe('\t@cmd');
  });

  it('RFC4180 quotes fields containing commas', () => {
    expect(escapeResearchCsvCell('Acme, GmbH', 'company_name')).toBe('"Acme, GmbH"');
  });

  it('serializes header + rows with newline terminator', () => {
    const csv = serializeResearchCsvUtf8('a,b', [{ a: '1', b: '=2' }]);
    expect(csv).toBe('a,b\n1,\t=2\n');
  });
});