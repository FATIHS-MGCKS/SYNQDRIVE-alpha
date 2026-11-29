import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { MembershipRole } from '@prisma/client';

const ROLES = [
  MembershipRole.ORG_ADMIN,
  MembershipRole.SUB_ADMIN,
  MembershipRole.WORKER,
  MembershipRole.DRIVER,
] as const;

export class MasterSecurityMembershipIdempotencyDto {
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  idempotencyKey!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class MasterSecurityMembershipAssignDto extends MasterSecurityMembershipIdempotencyDto {
  @IsUUID()
  organizationId!: string;

  @IsIn(ROLES)
  membershipRole!: (typeof ROLES)[number];

  @IsOptional()
  @IsUUID()
  organizationRoleId?: string;
}

export class MasterSecurityMembershipInviteDto extends MasterSecurityMembershipIdempotencyDto {
  @IsUUID()
  organizationId!: string;

  @IsOptional()
  @IsIn(ROLES)
  membershipRole?: (typeof ROLES)[number];

  @IsOptional()
  @IsUUID()
  organizationRoleId?: string;
}

export class MasterSecurityMembershipScopedDto extends MasterSecurityMembershipIdempotencyDto {}