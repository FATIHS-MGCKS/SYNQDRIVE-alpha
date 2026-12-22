import type {
  BusinessType,
  Prospect,
  ProspectCompanyIdentity,
  ProspectContact,
  ProspectDigitalPresence,
  ProspectFleetProfile,
  ProspectLocation,
  ProspectPriority,
  ProspectResearchSnapshot,
  ProspectStatus,
} from '@prisma/client';

/** List row — stable admin list contract (PRS-U-P3-003). */
export class ProspectListItemDto {
  id!: string;
  companyName!: string;
  businessType!: BusinessType;
  status!: ProspectStatus;
  priority!: ProspectPriority;
  city?: string | null;
  country?: string | null;
  email?: string | null;
  phone?: string | null;
  assignedToUserId?: string | null;
  lastContactedAt?: Date | null;
  createdAt!: Date;
  updatedAt!: Date;

  static fromProspect(row: Prospect): ProspectListItemDto {
    return {
      id: row.id,
      companyName: row.companyName,
      businessType: row.businessType,
      status: row.status,
      priority: row.priority,
      city: row.city,
      country: row.country,
      email: row.email,
      phone: row.phone,
      assignedToUserId: row.assignedToUserId,
      lastContactedAt: row.lastContactedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}

export class ProspectCompanyIdentityDto {
  brandName?: string | null;
  businessCategory?: string | null;
  legalNameNormalized?: string | null;
  domainNormalized?: string | null;
  phoneNormalized?: string | null;
  emailNormalized?: string | null;
  vatIdNormalized?: string | null;

  static fromEntity(row: ProspectCompanyIdentity): ProspectCompanyIdentityDto {
    return {
      brandName: row.brandName,
      businessCategory: row.businessCategory,
      legalNameNormalized: row.legalNameNormalized,
      domainNormalized: row.domainNormalized,
      phoneNormalized: row.phoneNormalized,
      emailNormalized: row.emailNormalized,
      vatIdNormalized: row.vatIdNormalized,
    };
  }
}

export class ProspectLocationDto {
  id!: string;
  isPrimary!: boolean;
  street?: string | null;
  postalCode?: string | null;
  city?: string | null;
  stateRegion?: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;

  static fromEntity(row: ProspectLocation): ProspectLocationDto {
    return {
      id: row.id,
      isPrimary: row.isPrimary,
      street: row.street,
      postalCode: row.postalCode,
      city: row.city,
      stateRegion: row.stateRegion,
      country: row.country,
      latitude: row.latitude,
      longitude: row.longitude,
    };
  }
}

export class ProspectContactDto {
  id!: string;
  isPrimary!: boolean;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  roleLabel?: string | null;

  static fromEntity(row: ProspectContact): ProspectContactDto {
    return {
      id: row.id,
      isPrimary: row.isPrimary,
      contactName: row.contactName,
      email: row.email,
      phone: row.phone,
      roleLabel: row.roleLabel,
    };
  }
}

export class ProspectAdmittedSnapshotSummaryDto {
  id!: string;
  sequenceNumber!: number;
  contractVersion!: string;
  admissionSource!: ProspectResearchSnapshot['admissionSource'];
  status!: ProspectResearchSnapshot['status'];
  admittedAt?: Date | null;
  contentSha256?: string | null;

  static fromEntity(row: ProspectResearchSnapshot): ProspectAdmittedSnapshotSummaryDto {
    return {
      id: row.id,
      sequenceNumber: row.sequenceNumber,
      contractVersion: row.contractVersion,
      admissionSource: row.admissionSource,
      status: row.status,
      admittedAt: row.admittedAt,
      contentSha256: row.contentSha256,
    };
  }
}

/** Detail aggregate — CRM root + optional canonical projections (read model). */
export class ProspectDetailDto extends ProspectListItemDto {
  website?: string | null;
  contactName?: string | null;
  fleetSizeEstimate?: number | null;
  notes?: string | null;
  internalAcquisitionNotes?: string | null;
  lockVersion!: number;
  exportRecordRef?: string | null;
  externalResearchNamespace?: string | null;
  externalResearchId?: string | null;
  convertedOrgId?: string | null;
  currentAdmittedSnapshotId?: string | null;
  legacyCanonicalBackfilledAt?: Date | null;
  companyIdentity?: ProspectCompanyIdentityDto | null;
  locations?: ProspectLocationDto[];
  contacts?: ProspectContactDto[];
  digitalPresence?: ProspectDigitalPresence | null;
  fleetProfile?: ProspectFleetProfile | null;
  currentAdmittedSnapshot?: ProspectAdmittedSnapshotSummaryDto | null;

  static fromAggregate(row: Prospect & {
    companyIdentity?: ProspectCompanyIdentity | null;
    locations?: ProspectLocation[];
    contacts?: ProspectContact[];
    digitalPresence?: ProspectDigitalPresence | null;
    fleetProfile?: ProspectFleetProfile | null;
    currentAdmittedSnapshot?: ProspectResearchSnapshot | null;
  }): ProspectDetailDto {
    const base = ProspectListItemDto.fromProspect(row);
    return {
      ...base,
      website: row.website,
      contactName: row.contactName,
      fleetSizeEstimate: row.fleetSizeEstimate,
      notes: row.notes,
      internalAcquisitionNotes: row.internalAcquisitionNotes,
      lockVersion: row.lockVersion,
      exportRecordRef: row.exportRecordRef,
      externalResearchNamespace: row.externalResearchNamespace,
      externalResearchId: row.externalResearchId,
      convertedOrgId: row.convertedOrgId,
      currentAdmittedSnapshotId: row.currentAdmittedSnapshotId,
      legacyCanonicalBackfilledAt: row.legacyCanonicalBackfilledAt,
      companyIdentity: row.companyIdentity
        ? ProspectCompanyIdentityDto.fromEntity(row.companyIdentity)
        : null,
      locations: row.locations?.map((l) => ProspectLocationDto.fromEntity(l)),
      contacts: row.contacts?.map((c) => ProspectContactDto.fromEntity(c)),
      digitalPresence: row.digitalPresence ?? null,
      fleetProfile: row.fleetProfile ?? null,
      currentAdmittedSnapshot: row.currentAdmittedSnapshot
        ? ProspectAdmittedSnapshotSummaryDto.fromEntity(row.currentAdmittedSnapshot)
        : null,
    };
  }
}