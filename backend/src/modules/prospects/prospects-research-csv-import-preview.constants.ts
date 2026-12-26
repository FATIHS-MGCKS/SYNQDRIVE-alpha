/** Max upload size for research CSV preview (IMPORT_SYNCHRONIZATION_CONTRACT default). */
export const PRS_RESEARCH_CSV_PREVIEW_MAX_BYTES = 10 * 1024 * 1024;

/** Max data rows per preview batch (IMPORT_SYNCHRONIZATION_CONTRACT default). */
export const PRS_RESEARCH_CSV_PREVIEW_MAX_ROWS = 500;

/** In-memory preview TTL for confirm handoff (P4-005); no Prisma in P4-003. */
export const PRS_RESEARCH_CSV_PREVIEW_TTL_MS = 24 * 60 * 60 * 1000;