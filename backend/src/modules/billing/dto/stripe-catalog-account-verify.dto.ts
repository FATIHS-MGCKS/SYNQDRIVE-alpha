import { IsOptional, IsString, Matches } from 'class-validator';

export class VerifyStripeCatalogAccountDto {
  @IsOptional()
  @IsString()
  @Matches(/^acct_[A-Za-z0-9_]+$/, {
    message: 'expectedAccountId must be a Stripe account id (acct_*)',
  })
  expectedAccountId?: string;
}