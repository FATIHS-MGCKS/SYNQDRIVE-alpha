import { BillingModule } from '../billing.module';
import { FreeLicenseModule } from './free-license.module';

describe('FreeLicenseModule — BillingModule registration (IR-022-B1)', () => {
  it('imports FreeLicenseModule on BillingModule', () => {
    const imports: unknown[] = Reflect.getMetadata('imports', BillingModule) ?? [];
    expect(imports).toContain(FreeLicenseModule);
  });
});