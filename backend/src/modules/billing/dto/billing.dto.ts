import {
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
  ValidateIf,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreatePriceBookDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsString()
  @MinLength(1)
  productKey!: string;

  @IsOptional()
  @IsIn(['EUR'])
  currency?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class CreatePriceVersionDto {
  @IsOptional()
  @IsString()
  versionLabel?: string;
}

export class PriceTierDto {
  @IsInt()
  @Min(1)
  minVehicles!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxVehicles?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  unitPriceCents?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class ReplaceTiersDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  lockVersion?: number;

  @ValidateNested({ each: true })
  @Type(() => PriceTierDto)
  @ArrayMinSize(1)
  tiers!: PriceTierDto[];
}

export class PatchPriceVersionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  lockVersion?: number;

  @IsOptional()
  @IsString()
  versionLabel?: string;

  @IsOptional()
  @IsISO8601()
  effectiveFrom?: string | null;

  @IsOptional()
  @IsIn(['VOLUME', 'GRADUATED'])
  tierMode?: 'VOLUME' | 'GRADUATED';
}

export class SaveDraftPriceVersionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  lockVersion?: number;

  @IsString()
  versionLabel!: string;

  @IsDefined()
  @ValidateIf((_object, value) => value !== null)
  @IsISO8601()
  effectiveFrom!: string | null;

  @IsIn(['VOLUME', 'GRADUATED'])
  tierMode!: 'VOLUME' | 'GRADUATED';

  @ValidateNested({ each: true })
  @Type(() => PriceTierDto)
  @ArrayMinSize(1)
  tiers!: PriceTierDto[];
}

export class SimulatePriceVersionDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  vehicleCount!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  discountPercentBps?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  discountCents?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  taxRateBps?: number;
}

export class PublishPriceVersionDto {
  @IsOptional()
  @IsISO8601()
  effectiveFrom?: string;

  @IsOptional()
  @IsBoolean()
  allowUnpriced?: boolean;
}

export class CreateSubscriptionDto {
  @IsString()
  @MinLength(1)
  orgId!: string;

  @IsString()
  @MinLength(1)
  stripeCustomerId!: string;

  @IsString()
  @MinLength(1)
  stripeSubscriptionId!: string;
}

export class CreateSetupIntentDto {
  @IsOptional()
  @IsIn(['card', 'sepa_debit'])
  paymentMethodType?: 'card' | 'sepa_debit';
}

export class StripeCustomerPortalDto {
  @IsOptional()
  @IsString()
  returnUrl?: string;
}

export class AdminInvoiceQueryDto {
  @IsOptional()
  @IsString()
  organizationId?: string;

  @IsOptional()
  @IsIn(['DRAFT', 'OPEN', 'PAID', 'VOID', 'UNCOLLECTIBLE'])
  status?: string;

  @IsOptional()
  @IsIn([
    'DRAFT',
    'PENDING',
    'OPEN',
    'PAID',
    'OVERDUE',
    'VOID',
    'UNCOLLECTIBLE',
    'FAILED',
    'REFUNDED',
    'PARTIALLY_REFUNDED',
  ])
  displayStatus?: string;

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;
}

export class AdminBillingListQueryDto {
  @IsOptional()
  @IsString()
  organizationId?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;
}

export class RecordManualPaymentDto {
  @IsString()
  @MinLength(1)
  orgId!: string;

  @IsInt()
  @Min(1)
  amountCents!: number;

  @IsOptional()
  @IsIn(['EUR', 'eur'])
  currency?: string;

  @IsIn(['BANK_TRANSFER', 'CASH', 'CHECK', 'OTHER'])
  paymentType!: 'BANK_TRANSFER' | 'CASH' | 'CHECK' | 'OTHER';

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsString()
  receiptNote?: string;
}

export class BillingOutboxPrimaryReplayDto {
  @IsString()
  reason!: string;
}

export class PushOrganizationStripeDto {
  @IsOptional()
  @IsString()
  subscriptionId?: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class RunBillingReconciliationDto {
  @IsOptional()
  @IsString()
  organizationId?: string;

  @IsOptional()
  @IsString()
  runId?: string;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  batchSize?: number;

  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}

export class AuditLogQueryDto {
  @IsOptional()
  @IsString()
  organizationId?: string;

  @IsOptional()
  @IsString()
  entityType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;
}
