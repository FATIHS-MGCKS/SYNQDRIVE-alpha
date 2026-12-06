/**
 * PNG screenshot evidence validation (structure + canonical viewport dimensions).
 */
import fs from 'node:fs';
import path from 'node:path';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const IEND_CHUNK = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);

export const VIEWPORT_DIMENSIONS = {
  'desktop-light-1440x900': { width: 1440, height: 900 },
  'desktop-dark-1440x900': { width: 1440, height: 900 },
  'mobile-light-390x844': { width: 390, height: 844 },
  'mobile-dark-390x844': { width: 390, height: 844 },
};

export function readPngIhdrDimensions(buf) {
  if (buf.length < 24) return null;
  if (!buf.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  const chunkType = buf.subarray(12, 16).toString('ascii');
  if (chunkType !== 'IHDR') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

export function hasValidPngIend(buf) {
  if (buf.length < 12) return false;
  return buf.subarray(buf.length - 12).equals(IEND_CHUNK);
}

export function expectedDimensionsForScreenshotFile(fileName) {
  const match = String(fileName).match(/^[A-Z0-9]+-(.+)\.png$/);
  if (!match) return null;
  return VIEWPORT_DIMENSIONS[match[1]] ?? null;
}

export function validatePngScreenshotFile(filePath, fileName = null) {
  const base = fileName ?? path.basename(filePath);
  const buf = fs.readFileSync(filePath);
  if (buf.length < 64) {
    return { ok: false, reason: 'png_too_small' };
  }
  if (!buf.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
    return { ok: false, reason: 'png_bad_signature' };
  }
  const dims = readPngIhdrDimensions(buf);
  if (!dims) {
    return { ok: false, reason: 'png_missing_ihdr' };
  }
  if (!hasValidPngIend(buf)) {
    return { ok: false, reason: 'png_missing_iend' };
  }
  const expected = expectedDimensionsForScreenshotFile(base);
  if (!expected) {
    return { ok: false, reason: `png_unknown_viewport:${base}` };
  }
  if (dims.width !== expected.width || dims.height !== expected.height) {
    return {
      ok: false,
      reason: `png_dimension_mismatch:${base}:${dims.width}x${dims.height}!=${expected.width}x${expected.height}`,
    };
  }
  return { ok: true, width: dims.width, height: dims.height };
}