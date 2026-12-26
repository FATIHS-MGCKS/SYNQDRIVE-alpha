-- PRS-U-P4-006: research CSV export delegate permission slug wiring (additive enum value).
ALTER TYPE "PlatformPermissionKey" ADD VALUE IF NOT EXISTS 'master-prospects-export-research';