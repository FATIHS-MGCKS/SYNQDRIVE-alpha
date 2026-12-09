import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/** Optional client-stable operation id for session revocation audit/replay (backward compatible). */
export class MasterSecuritySessionRevokeDto {
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  securityOperationId?: string;
}