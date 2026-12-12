import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  EVENTS_DIR,
  LEDGER_COLUMN_COUNT,
  LEDGER_PATH,
  MARKER_FROZEN_END,
  MARKER_GENERATED_BEGIN_PREFIX,
  MARKER_GENERATED_END,
  SCHEMA_V1,
} from './ledger-constants.mjs';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const WORKSTREAM_ID = /^[A-Z][A-Z0-9_-]{0,63}$/;
const YEAR_MONTH = /^\d{4}-\d{2}$/;

/**
 * @param {string} dir
 * @returns {string[]}
 */
export function listEventFiles(dir = EVENTS_DIR) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.json')) out.push(full);
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * @param {string} filePath
 * @returns {{ event: object, relPath: string }}
 */
export function loadEventFile(filePath, eventsDir = EVENTS_DIR) {
  const raw = fs.readFileSync(filePath, 'utf8');
  let event;
  try {
    event = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON ${filePath}: ${err.message}`);
  }
  const relPath = path.relative(eventsDir, filePath).replace(/\\/g, '/');
  return { event, relPath };
}

/**
 * @param {object} event
 * @param {string} relPath
 */
export function validateEventPathOwnership(event, relPath) {
  const parts = relPath.split('/');
  if (parts.length !== 3) {
    throw new Error(
      `Event path must be {workstream_id}/{yyyy-mm}/{event_id}.json; got ${relPath}`,
    );
  }
  const [ws, ym, fileName] = parts;
  const eventIdFromFile = fileName.replace(/\.json$/, '');
  if (!WORKSTREAM_ID.test(ws)) {
    throw new Error(`Invalid workstream_id in path: ${ws}`);
  }
  if (!YEAR_MONTH.test(ym)) {
    throw new Error(`Invalid year-month folder in path: ${ym}`);
  }
  if (event.workstream_id !== ws) {
    throw new Error(
      `Cross-workstream write: event.workstream_id=${event.workstream_id} path=${ws}`,
    );
  }
  if (event.event_id !== eventIdFromFile) {
    throw new Error(
      `event_id mismatch: JSON=${event.event_id} file=${eventIdFromFile}`,
    );
  }
}

/**
 * @param {object} event
 */
export function validateEventSchema(event) {
  if (event.schema !== SCHEMA_V1) {
    throw new Error(`Unsupported schema: ${event.schema}`);
  }
  if (!UUID_V4.test(event.event_id)) {
    throw new Error(`event_id must be UUID v4: ${event.event_id}`);
  }
  if (!WORKSTREAM_ID.test(event.workstream_id)) {
    throw new Error(`Invalid workstream_id: ${event.workstream_id}`);
  }
  if (typeof event.occurred_at !== 'string' || Number.isNaN(Date.parse(event.occurred_at))) {
    throw new Error(`occurred_at must be ISO-8601: ${event.occurred_at}`);
  }
  if (typeof event.type !== 'string' || !event.type.length) {
    throw new Error('type is required');
  }
  if (event.payload == null || typeof event.payload !== 'object') {
    throw new Error('payload must be an object');
  }
  if (event.type === 'MILESTONE') {
    const row = event.payload.row;
    if (!Array.isArray(row) || row.length !== LEDGER_COLUMN_COUNT) {
      throw new Error(
        `MILESTONE payload.row must be array of ${LEDGER_COLUMN_COUNT} cells`,
      );
    }
    for (const cell of row) {
      if (typeof cell !== 'string') {
        throw new Error('MILESTONE row cells must be strings');
      }
    }
  }
}

/**
 * @param {string} [eventsDir]
 * @returns {object[]}
 */
export function loadAndValidateAllEvents(eventsDir = EVENTS_DIR) {
  const files = listEventFiles(eventsDir);
  const events = [];
  const seenIds = new Set();
  for (const file of files) {
    const { event, relPath } = loadEventFile(file, eventsDir);
    validateEventSchema(event);
    validateEventPathOwnership(event, relPath);
    if (seenIds.has(event.event_id)) {
      throw new Error(`Duplicate event_id: ${event.event_id}`);
    }
    seenIds.add(event.event_id);
    events.push(event);
  }
  return events;
}

/**
 * Canonical ordering per EVENT_LEDGER_CONTRACT.md
 * @param {object[]} events
 */
export function sortEvents(events) {
  return [...events].sort((a, b) => {
    const ta = a.occurred_at.localeCompare(b.occurred_at);
    if (ta !== 0) return ta;
    const tw = a.workstream_id.localeCompare(b.workstream_id);
    if (tw !== 0) return tw;
    return a.event_id.localeCompare(b.event_id);
  });
}

/**
 * @param {object[]} sortedEvents
 * @returns {string}
 */
export function renderGeneratedRows(sortedEvents) {
  const lines = [];
  for (const ev of sortedEvents) {
    if (ev.type !== 'MILESTONE') continue;
    const cells = ev.payload.row.map((c) => c.trim());
    lines.push(`| ${cells.join(' | ')} |`);
  }
  return lines.join('\n');
}

/**
 * @param {string} body
 */
export function hashGeneratedBody(body) {
  const normalized = body.replace(/\r\n/g, '\n').trimEnd();
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

/**
 * @param {object[]} sortedEvents
 */
export function buildGeneratedSection(sortedEvents) {
  const rows = renderGeneratedRows(sortedEvents);
  const hash = hashGeneratedBody(rows);
  const begin = `${MARKER_GENERATED_BEGIN_PREFIX} sha256=${hash} fragment_count=${sortedEvents.length} -->`;
  if (!rows.length) {
    return `${begin}\n${MARKER_GENERATED_END}`;
  }
  return `${begin}\n${rows}\n${MARKER_GENERATED_END}`;
}

/**
 * @param {string} ledgerText
 */
export function parseLedgerSections(ledgerText) {
  const frozenEndIdx = ledgerText.indexOf(MARKER_FROZEN_END);
  if (frozenEndIdx === -1) {
    throw new Error(`Missing marker ${MARKER_FROZEN_END}`);
  }
  const beginLineStart = ledgerText.indexOf(MARKER_GENERATED_BEGIN_PREFIX, frozenEndIdx);
  if (beginLineStart === -1) {
    throw new Error('Missing generated begin marker');
  }
  const genEndIdx = ledgerText.indexOf(MARKER_GENERATED_END, beginLineStart);
  if (genEndIdx === -1) {
    throw new Error(`Missing marker ${MARKER_GENERATED_END}`);
  }
  const beginLineEnd = ledgerText.indexOf('-->', beginLineStart);
  const beginLine = ledgerText.slice(beginLineStart, beginLineEnd + 3);
  const generatedBody = ledgerText
    .slice(beginLineEnd + 3, genEndIdx)
    .replace(/^\n/, '')
    .replace(/\n$/, '');
  let suffix = ledgerText.slice(genEndIdx + MARKER_GENERATED_END.length);
  while (true) {
    const trimmed = suffix.replace(/^\s+/, '');
    if (!trimmed.startsWith(MARKER_GENERATED_END)) break;
    suffix = trimmed.slice(MARKER_GENERATED_END.length);
  }
  return {
    prefix: ledgerText.slice(0, frozenEndIdx + MARKER_FROZEN_END.length),
    beginLine,
    generatedBody,
    suffix,
  };
}

/**
 * @param {string} [ledgerPath]
 * @param {string} [eventsDir]
 */
export function renderLedgerFile(ledgerPath = LEDGER_PATH, eventsDir = EVENTS_DIR) {
  const ledgerText = fs.readFileSync(ledgerPath, 'utf8');
  const { prefix, suffix } = parseLedgerSections(ledgerText);
  const events = sortEvents(loadAndValidateAllEvents(eventsDir));
  const generated = buildGeneratedSection(events);
  const tail = suffix.replace(/^\s+/, '');
  const suffixBlock = tail.length ? `\n${tail}` : '';
  return `${prefix}\n\n${generated}${suffixBlock}`;
}

/**
 * @param {string} [ledgerPath]
 * @param {string} [eventsDir]
 */
export function validateLedgerAgainstFragments(
  ledgerPath = LEDGER_PATH,
  eventsDir = EVENTS_DIR,
) {
  const events = sortEvents(loadAndValidateAllEvents(eventsDir));
  const ledgerText = fs.readFileSync(ledgerPath, 'utf8');
  const { beginLine, generatedBody } = parseLedgerSections(ledgerText);

  const expectedBody = renderGeneratedRows(events);
  const expectedHash = hashGeneratedBody(expectedBody);
  const hashMatch = beginLine.match(/sha256=([a-f0-9]{64})/);
  if (!hashMatch || hashMatch[1] !== expectedHash) {
    throw new Error(
      `Generated hash mismatch: file=${hashMatch?.[1] ?? 'none'} expected=${expectedHash}`,
    );
  }
  if (generatedBody.replace(/\r\n/g, '\n').trimEnd() !== expectedBody.replace(/\r\n/g, '\n').trimEnd()) {
    throw new Error('Generated ledger body does not match fragment render');
  }
  return { fragmentCount: events.length, hash: expectedHash };
}