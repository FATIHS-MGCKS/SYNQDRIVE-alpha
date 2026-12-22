import { ProductSlug } from '@prisma/client';
import { ProductLicenseGuard } from '@modules/products/product-license.guard';
import {
  FLEET_PRODUCT_LICENSED_CONTROLLERS,
  FLEET_PRODUCT_LICENSE_GUARD,
  FLEET_PRODUCT_LICENSE_REQUIRED_SLUG,
} from './fleet-product-license.inventory';

describe('Fleet product license inventory (SUB-F-015)', () => {
  it('documents FLEET slug and shared ProductLicenseGuard contract', () => {
    expect(FLEET_PRODUCT_LICENSE_REQUIRED_SLUG).toBe(ProductSlug.FLEET);
    expect(FLEET_PRODUCT_LICENSE_GUARD).toBe(ProductLicenseGuard);
  });

  it('lists zero fleet HTTP controllers until dedicated Fleet module ships', () => {
    expect(FLEET_PRODUCT_LICENSED_CONTROLLERS).toEqual([]);
  });
});