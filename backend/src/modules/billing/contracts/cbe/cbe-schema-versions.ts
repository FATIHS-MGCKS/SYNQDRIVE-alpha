/** Frozen CBE shared contract schema version identifiers (SUB-P2-PR-001). */
export const CBE_LIFECYCLE_COMMAND_V1 = 'cbe.lifecycle-command.v1' as const;
export const CBE_LIFECYCLE_COMMAND_RESULT_V1 = 'cbe.lifecycle-command-result.v1' as const;
export const CBE_OUTBOX_SUBSCRIPTION_CHANGED_V1 = 'cbe.outbox.subscription-changed.v1' as const;
export const CBE_DISCOUNT_PROJECTION_V1 = 'cbe.discount-projection.v1' as const;

export const CBE_SEALED_SCHEMA_VERSIONS = [
  CBE_LIFECYCLE_COMMAND_V1,
  CBE_LIFECYCLE_COMMAND_RESULT_V1,
  CBE_OUTBOX_SUBSCRIPTION_CHANGED_V1,
  CBE_DISCOUNT_PROJECTION_V1,
] as const;

export type CbeSealedSchemaVersion = (typeof CBE_SEALED_SCHEMA_VERSIONS)[number];