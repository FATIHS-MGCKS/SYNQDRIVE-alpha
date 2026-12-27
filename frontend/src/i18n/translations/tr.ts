import type { PartialTranslationDictionary } from '../dictionary-types';
import { masterVehicleIdentityTr } from './master.vehicleIdentity.tr';
import { masterOneAutoTr } from './master.oneAuto.tr';
import { masterOrganizationsTr } from './master.organizations.tr';
import { masterProductCommercialTr } from './master.productCommercial.tr';
import { masterProductCatalogTr } from './master.productCatalog.tr';
import { masterCreditManagementTr } from './master.creditManagement.tr';
import { masterBillingInvoicesTr } from './master.billing.invoices.tr';
import { masterBillingPricingTr } from './master.billing.pricing.tr';
import { masterCvHubP6Tr } from './master.cv.hub.p6.i18n';
import { masterCvTechnicalSpecsTr } from './master.cv.technicalSpecs.tr';
import { masterCvDimoPrivilegeTr } from './master.cv.dimoPrivilege.tr';
import { masterCvOemSpecsTr } from './master.cv.oemSpecs.tr';
import { masterSecurityAccessV1Tr } from './master.security-access.v1.tr';
import { masterIntelligenceTr } from './master.intelligence.tr';
import { masterSidebarV1Tr } from './master.sidebar.v1.tr';
import { tireWearV3Tr } from './tire.wearV3.tr';
import { serviceIntelligenceTr } from './service-intelligence.tr';
import { rentalMisuseStressStressGateTr } from './rental.misuseStress.stressGate.i18n';
import { operatorTodayTr } from './operator.today.tr';
import { tenantBillingShellTr } from './tenant-billing.shell.tr';
import { masterDashboardTr } from './master-dashboard.tr';
import { masterPhysicalDeviceInventoryTr } from './master.physicalDeviceInventory.tr';
import { masterProspectsTr } from './master.prospects.tr';

/**
 * Turkish product-copy dictionary (partial).
 * Sparse native coverage — runtime uses explicit English fallback for missing keys.
 */
export const tr = {
  ...masterPhysicalDeviceInventoryTr,
  ...masterProspectsTr,
  ...masterVehicleIdentityTr,
  ...masterOneAutoTr,
  ...masterOrganizationsTr,
  ...masterProductCommercialTr,
  ...masterProductCatalogTr,
  ...masterCreditManagementTr,
  ...masterBillingInvoicesTr,
  ...masterBillingPricingTr,
  ...masterCvHubP6Tr,
  ...masterCvTechnicalSpecsTr,
  ...masterCvDimoPrivilegeTr,
  ...masterCvOemSpecsTr,
  ...masterSecurityAccessV1Tr,
  ...masterIntelligenceTr,
  ...masterSidebarV1Tr,
  'master.cv.addVehicle.manualRetired':
    'Manuel araç kaydı artık kullanılamıyor. Yeni araçları yalnızca DIMO veya High Mobility ile kaydedin.',
  'master.registration.lvBatteryConstructionType.label': 'LV yapı tipi',
  'master.registration.lvBatteryConstructionType.leadAcid': 'Kurşun-asit (açık)',
  'master.registration.lvBatteryChemistryHint.label': 'Kimya (yalnızca AI ipucu)',
  'master.registration.lvBatteryChemistryHint.placeholder': 'Kaydedilmez — LV yapı tipini kullanın',
  'master.registration.lvBatteryChemistryHint.title':
    'Malzeme kimyası kalıcı değildir; Battery Health LV yapı tipini kullanır.',
  'master.registration.lvBatteryType.legacyLabel': 'Kayıtlı legacy değer (güncellemek için tip seçin)',
  'master.registration.lvBatteryType.lvBatteryTypeRequiredForNumbers':
    'Kapasite veya voltaj girmeden önce desteklenen bir LV yapı tipi seçin.',
  'master.registration.lvBatteryType.lvBatteryTypeInvalid':
    'Desteklenmeyen LV yapı tipi. AGM, EFB, kurşun-asit veya lityum seçin.',
  'trips.drivingImpact.quality.partial': 'Sınırlı veri kapsamı — değerlendirme eksik olabilir.',
  'trips.drivingImpact.quality.stale': 'Değerlendirme güncel olmayabilir (yolculuk verileri değişti).',
  'trips.drivingImpact.quality.pending': 'Driving Impact değerlendirmesi devam ediyor.',
  'trips.drivingImpact.quality.failed': 'Driving Impact değerlendirmesi başarısız — gösterilen skor güncel hattı yansıtmayabilir.',
  'trips.drivingImpact.quality.unsupported': 'Bu yolculuk için Driving Impact değerlendirmesi desteklenmiyor — gösterilen skor başka bir kaynaktan olabilir.',
  'trips.drivingImpact.quality.legacyCompat': 'Eski yolculuk skoru yansımasından legacy değerlendirme — güncel Driving Impact hattı değil.',
  'trips.drivingImpact.quality.unavailable': 'Güvenilir araç yükü değerlendirmesi yok.',
  'trips.drivingImpact.quality.r1Contained': 'Araç yükü geçici olarak kullanılamıyor (R1 zaman sınırı).',
  'health.aiTireSpec.applyFailed': 'AI lastik spesifikasyonu uygulanamadı.',
  'health.aiTireSpec.applySuccess': 'AI lastik spesifikasyonu uygulandı.',
  'health.aiTireSpec.seasonMismatchWarning':
    'AI spesifikasyonu kaydedildi. Kurulum mevsimi değiştirilmedi ve AI önerisinden farklı.',
  'health.aiTireSpec.staleBinding':
    'AI çekiminden sonra lastik kurulumu değişti. Uygulamadan önce AI spesifikasyonunu yeniden alın.',
  'health.aiTireSpec.missingGenerationBinding':
    'Uygulama için üretim bağlantısı eksik. AI lastik spesifikasyonunu yeniden alın.',
  'health.aiTireSpec.missingActiveSetup': 'Aktif lastik kurulumu bulunamadı.',
  'health.aiTireSpec.identityMismatch':
    'AI spesifikasyon kimliği kurulum veya istek ile eşleşmiyor.',
  ...tireWearV3Tr,
  ...serviceIntelligenceTr,
  ...rentalMisuseStressStressGateTr,
  'bookings.planner.emptyDatasetDescription':
    'Planlayıcıyı doldurmak için ilk rezervasyonu oluşturun.',
  'bookings.planner.loadError': 'Rezervasyonlar yüklenemedi.',
  'bookings.planner.openBookingAria': 'Rezervasyonu aç {{ref}}',
  'common.back': 'Geri',
  ...operatorTodayTr,
  ...tenantBillingShellTr,
  ...masterDashboardTr,
} satisfies PartialTranslationDictionary;
