import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import {
  PRS_RESEARCH_CSV_TEMPLATE_COLUMN_COUNT,
  PRS_RESEARCH_CSV_TEMPLATE_HEADERS_FIXTURE_RELATIVE,
} from './prospects-research-csv-template.constants';

function resolveFixturePath(): string {
  let dir = __dirname;
  for (let depth = 0; depth < 10; depth++) {
    const candidate = join(dir, PRS_RESEARCH_CSV_TEMPLATE_HEADERS_FIXTURE_RELATIVE);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new InternalServerErrorException('PRS_RESEARCH_CSV_TEMPLATE_UNAVAILABLE');
}

@Injectable()
export class ProspectsResearchCsvTemplateService {
  private cachedHeaderLine: string | null = null;

  getHeaderLine(): string {
    if (this.cachedHeaderLine) return this.cachedHeaderLine;
    const raw = readFileSync(resolveFixturePath(), 'utf8');
    const line = raw.replace(/^\uFEFF/, '').trimEnd();
    if (!line) {
      throw new InternalServerErrorException('PRS_RESEARCH_CSV_TEMPLATE_UNAVAILABLE');
    }
    const columns = line.split(',');
    if (columns.length !== PRS_RESEARCH_CSV_TEMPLATE_COLUMN_COUNT) {
      throw new InternalServerErrorException('PRS_RESEARCH_CSV_TEMPLATE_INVALID');
    }
    this.cachedHeaderLine = line;
    return line;
  }

  getHeaderRowUtf8Bytes(): Buffer {
    return Buffer.from(`${this.getHeaderLine()}\n`, 'utf8');
  }
}