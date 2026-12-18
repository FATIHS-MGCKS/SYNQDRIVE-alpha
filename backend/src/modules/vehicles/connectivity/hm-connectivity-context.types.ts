/** HM evidence loaded alongside connectivity runtime vehicle rows (P5). */
export interface HmConnectivityContext {
  hmVehicleId: string;
  clearanceStatus: string;
  eligibilityStatus: string;
  registrationState: string;
  lastEventAt: Date | null;
  lastReceivedAt: Date | null;
  latitude: number | null;
  longitude: number | null;
  speedKmh: number | null;
  odometerKm: number | null;
  fuelLevelPercent: number | null;
}