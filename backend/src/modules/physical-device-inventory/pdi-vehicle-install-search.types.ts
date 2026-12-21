export type PdiVehicleInstallSearchRowDto = {
  vehicleId: string;
  displayLabel: string;
  organizationId: string;
  organizationName: string | null;
};

export type PdiVehicleInstallSearchResponseDto = {
  data: PdiVehicleInstallSearchRowDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};