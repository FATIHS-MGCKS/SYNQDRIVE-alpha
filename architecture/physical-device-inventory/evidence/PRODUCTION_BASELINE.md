# PDI — Production baseline

| Field | Value |
|-------|-------|
| **Status** | **NOT_STARTED** |
| **Reason** | PDI-P0 explicitly prohibited Production access. No read-only VPS inventory of `physical_devices` tables or feature flags was performed. |
| **Required follow-up** | Owner-authorized read-only Production audit before `AUTHORITY_ACTIVE` promotion per [`MODULE_AUTHORITY_STANDARD.md`](../../MODULE_AUTHORITY_STANDARD.md). |

Unverified (do not treat as confirmed): production values of `PHYSICAL_DEVICE_INVENTORY_P1B1_WRITES_ENABLED`, `PHYSICAL_DEVICE_INVENTORY_P1B2_WRITES_ENABLED`, `PHYSICAL_DEVICE_INVENTORY_P1B2_PILOT_SAFE_UNINSTALL`.