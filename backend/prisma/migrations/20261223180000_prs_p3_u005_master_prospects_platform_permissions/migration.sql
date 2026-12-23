-- PRS-U-P3-005: Master Admin prospects delegated platform permissions (P3 API surface).

ALTER TYPE "PlatformPermissionKey" ADD VALUE IF NOT EXISTS 'master-prospects-read';
ALTER TYPE "PlatformPermissionKey" ADD VALUE IF NOT EXISTS 'master-prospects-write';
ALTER TYPE "PlatformPermissionKey" ADD VALUE IF NOT EXISTS 'master-prospects-import';
ALTER TYPE "PlatformPermissionKey" ADD VALUE IF NOT EXISTS 'master-prospects-convert';
ALTER TYPE "PlatformPermissionKey" ADD VALUE IF NOT EXISTS 'master-prospects-retention-admin';