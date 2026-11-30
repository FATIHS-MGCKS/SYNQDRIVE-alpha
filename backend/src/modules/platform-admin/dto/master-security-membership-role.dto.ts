import { OrganizationRoleAssignmentMode } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class MasterSecurityMembershipRoleChangeDto {
  @IsString()
  @MinLength(8)
  idempotencyKey!: string;

  @IsUUID()
  organizationRoleId!: string;

  @IsOptional()
  @IsEnum(OrganizationRoleAssignmentMode)
  assignmentMode?: OrganizationRoleAssignmentMode;

  @IsOptional()
  @IsUUID()
  pinnedRoleVersionId?: string;

  @IsOptional()
  @IsString()
  reason?: string;
}