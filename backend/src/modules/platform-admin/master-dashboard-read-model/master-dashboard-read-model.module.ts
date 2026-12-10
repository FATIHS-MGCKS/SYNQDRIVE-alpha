import { Module } from '@nestjs/common';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model.composer';

@Module({
  providers: [MasterDashboardReadModelComposer],
  exports: [MasterDashboardReadModelComposer],
})
export class MasterDashboardReadModelModule {}