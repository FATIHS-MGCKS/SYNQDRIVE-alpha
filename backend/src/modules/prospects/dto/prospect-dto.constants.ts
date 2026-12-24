import type { ValidationPipeOptions } from '@nestjs/common';

/** Shared limits for prospect list/detail/write DTOs (PRS-U-P3-003). */
export const PROSPECT_DTO_LIMITS = {
  companyNameMax: 300,
  contactNameMax: 200,
  emailMax: 254,
  phoneMax: 40,
  websiteMax: 500,
  cityMax: 120,
  countryMax: 120,
  notesMax: 8000,
  internalAcquisitionNotesMax: 8000,
  externalResearchNamespaceMax: 128,
  externalResearchIdMax: 128,
  exportRecordRefMax: 128,
  listLimitMax: 100,
  listLimitDefault: 20,
  importBatchMaxRows: 500,
  streetMax: 300,
  postalCodeMax: 32,
  stateRegionMax: 120,
  roleLabelMax: 120,
  geocodeAccuracyMax: 64,
  unlocatedReasonMax: 500,
} as const;

/**
 * Nest ValidationPipe options for prospect admin routes (wired in PRS-U-P3-004).
 * Matches platform pattern: strip unknown keys, reject extras, coerce types.
 */
export const PROSPECTS_VALIDATION_PIPE_OPTIONS: ValidationPipeOptions = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: false },
};