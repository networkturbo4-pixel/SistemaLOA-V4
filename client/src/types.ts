export type Role = 'ADMIN' | 'MANAGER' | 'MEMBER';
export type ThemeMode = 'light' | 'dark' | 'system';

export type NavPage = 'dashboard' | 'clients' | 'services' | 'installations' | 'inventory' | 'backpack' | 'network' | 'maps' | 'messages' | 'automation' | 'settings';

export type ButtonStyleId = 'solid' | 'soft' | 'outline' | 'ghost' | 'pill' | 'elevated';
export type ModalStyleId = 'minimal' | 'glass' | 'bordered' | 'centered-icon' | 'split' | 'dark-card';
export type ModalPositionId = 'center' | 'top' | 'bottom';
export type ToastStyleId = 'minimal' | 'pill' | 'glass' | 'accent-bar' | 'dark-solid' | 'soft-card';
export type ToastPositionId =
  | 'top-right'
  | 'top-left'
  | 'top-center'
  | 'bottom-right'
  | 'bottom-left'
  | 'bottom-center';
export type TableStyleId = 'sleek' | 'striped' | 'bordered' | 'floating' | 'compact' | 'cards';
export type CalendarStyleId =
  | 'minimal'
  | 'pill'
  | 'grid-border'
  | 'dark-header'
  | 'soft-accent'
  | 'compact';
export type SidebarStyleId =
  | 'floating'
  | 'classic'
  | 'compact'
  | 'bordered'
  | 'tinted'
  | 'minimal';

export type CardBorderStyleId = 'solid' | 'dashed' | 'dotted' | 'none';
export type ThemeSwitcherStyleId = 'segmented' | 'icons' | 'toggle' | 'dropdown';
export type ChatStyleId =
  | 'ios'
  | 'whatsapp'
  | 'modern-saas'
  | 'telegram'
  | 'messenger'
  | 'workspace';
export type SelectStyleId = 'sleek' | 'filled' | 'pill' | 'minimal';
export type BorderRadiusId = 'sharp' | 'soft' | 'rounded' | 'pill';
export type InputStyleId = 'sleek' | 'filled' | 'underline' | 'pill';
export type BadgeStyleId = 'soft' | 'solid' | 'outline' | 'dot';
export type TabStyleId = 'pill' | 'underline' | 'bordered' | 'minimal';
export type DensityId = 'compact' | 'standard' | 'spacious';
export type AvatarShapeId = 'circle' | 'squircle' | 'square';
export type MotionPresetId = 'spring' | 'fast' | 'none';
export type CheckboxStyleId = 'check' | 'round' | 'switch' | 'soft';
export type CardStyleId = 'default' | 'flat' | 'elevated' | 'glass';

export interface ThemePalette {
  buttonColor: string;
  buttonTextColor: string;
  textColor: string;
  bgColor: string;
  cardBg: string;
  cardBorderColor: string;
  cardBorderStyle: CardBorderStyleId;
  accentColor: string;
}

export interface DesignConfig {
  light: ThemePalette;
  dark: ThemePalette;
  fontFamily: string;
  fontSize: number; // 13 | 14 | 15 | 16
  buttonStyle: ButtonStyleId;
  modalStyle: ModalStyleId;
  modalPosition: ModalPositionId;
  toastStyle: ToastStyleId;
  toastPosition: ToastPositionId;
  tableStyle: TableStyleId;
  calendarStyle: CalendarStyleId;
  sidebarStyle: SidebarStyleId;
  themeSwitcherStyle: ThemeSwitcherStyleId;
  chatStyle: ChatStyleId;
  selectStyle: SelectStyleId;
  borderRadius: BorderRadiusId;
  inputStyle: InputStyleId;
  badgeStyle: BadgeStyleId;
  tabStyle: TabStyleId;
  density: DensityId;
  avatarShape: AvatarShapeId;
  motionPreset: MotionPresetId;
  checkboxStyle: CheckboxStyleId;
  cardStyle: CardStyleId;
  cardColsDesktop: number; // 2 | 3 | 4
  cardColsTablet: number;  // 1 | 2 | 3
  cardColsMobile: number;  // 1 | 2
}

export const DEFAULT_LIGHT_PALETTE: ThemePalette = {
  buttonColor: '#111318',
  buttonTextColor: '#FFFFFF',
  textColor: '',
  bgColor: '',
  cardBg: '',
  cardBorderColor: '',
  cardBorderStyle: 'solid',
  accentColor: '#2563EB',
};

export const DEFAULT_DARK_PALETTE: ThemePalette = {
  buttonColor: '#FFFFFF',
  buttonTextColor: '#111318',
  textColor: '',
  bgColor: '',
  cardBg: '',
  cardBorderColor: '',
  cardBorderStyle: 'solid',
  accentColor: '#3B82F6',
};

export const DEFAULT_DESIGN_CONFIG: DesignConfig = {
  light: DEFAULT_LIGHT_PALETTE,
  dark: DEFAULT_DARK_PALETTE,
  fontFamily: 'Inter',
  fontSize: 14,
  buttonStyle: 'solid',
  modalStyle: 'minimal',
  modalPosition: 'center',
  toastStyle: 'minimal',
  toastPosition: 'bottom-right',
  tableStyle: 'sleek',
  calendarStyle: 'minimal',
  sidebarStyle: 'floating',
  themeSwitcherStyle: 'segmented',
  chatStyle: 'whatsapp',
  selectStyle: 'sleek',
  borderRadius: 'rounded',
  inputStyle: 'sleek',
  badgeStyle: 'soft',
  tabStyle: 'pill',
  density: 'standard',
  avatarShape: 'circle',
  motionPreset: 'spring',
  checkboxStyle: 'check',
  cardStyle: 'default',
  cardColsDesktop: 3,
  cardColsTablet: 2,
  cardColsMobile: 1,
};

export interface TenantInfo {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
  faviconUrl?: string | null;
  ruc?: string;
  address?: string;
  phone?: string;
  whatsapp?: string;
  currency?: string;
  planName: string;
}

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
  _count?: { users: number };
}

export interface PermissionItem {
  key: string;
  module: string;
  label: string;
}

export interface User {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: Role;
  roleId?: string | null;
  roleDef?: { id: string; name: string } | null;
  title: string;
  isAway: boolean;
  isActive?: boolean;
  avatarUrl?: string | null;
  documentId?: string;
  branch?: string;
  phone?: string;
  emergencyContact?: string;
  baseSalary?: number;
  monthlyBonus?: number;
  bonusReason?: string;
  workMode?: string;
  checkInTime?: string;
  checkOutTime?: string;
  shiftLabel?: string;
  workDays?: string[];
  contractType?: string;
  hireDate?: string | null;
  contractEndDate?: string | null;
  pensionRegime?: string;
  vacationDays?: number;
  accountStatus?: string;
  permissions?: string[];
  tenant?: TenantInfo;
  createdAt?: string;
}

export interface ApiConnection {
  id: string;
  name: string;
  provider: string;
  baseUrl: string;
  apiKey: string;
  hasKey?: boolean;
  webhookSecret?: string;
  hasWebhookSecret?: boolean;
  isActive: boolean;
  lastCheckAt: string | null;
  lastStatus: string;
}

export interface BackupLog {
  id: string;
  filename: string;
  type: 'EXPORT' | 'RESTORE';
  sizeBytes: number;
  createdBy: string;
  createdAt: string;
}

export interface WorkspaceSettings {
  id: string;
  tenantId: string;
  name: string;
  tagline: string;
  planName: string;
  theme: ThemeMode;
  accentColor: string;
  designConfig?: Partial<DesignConfig>;
  receiptConfig?: Partial<ReceiptConfig>;
  contractConfig?: Partial<ContractConfig>;
  pauseNotifications: boolean;
}

export type ReceiptStyleId = 'minimal' | 'corporate' | 'modern' | 'thermal' | 'grid' | 'accent';
export type ContractStyleId = 'minimal' | 'corporate' | 'modern' | 'classic' | 'split' | 'compact';

export interface PaymentMethod {
  id: string;
  label?: string;
  accountNumber: string;
  holderName: string;
  imageUrl?: string | null;
}

export interface ReceiptConfig {
  style: ReceiptStyleId;
  title: string;
  showLogo: boolean;
  showCompanyRuc: boolean;
  showClientDoc: boolean;
  showSpeeds: boolean;
  showBillingCycle: boolean;
  showQr: boolean;
  showPaymentMethods: boolean;
  paymentMethodsText: string;
  paymentMethods?: PaymentMethod[];
  footerNote: string;
  accentColor: string;
}

export interface ContractConfig {
  style: ContractStyleId;
  title: string;
  subtitle: string;
  showLogo: boolean;
  showCompanyData: boolean;
  showSpeeds: boolean;
  showInstallAddress: boolean;
  showAutoReceipt: boolean;
  showSignatures: boolean;
  clauses: string[];
  footerNote: string;
  accentColor: string;
}

export const DEFAULT_RECEIPT_CONFIG: ReceiptConfig = {
  style: 'minimal',
  title: 'RECIBO DE SERVICIO',
  showLogo: true,
  showCompanyRuc: true,
  showClientDoc: true,
  showSpeeds: true,
  showBillingCycle: true,
  showQr: true,
  showPaymentMethods: true,
  paymentMethodsText: 'Yape / Plin / Transferencia BCP · Interbank · BBVA',
  paymentMethods: [],
  footerNote: 'Gracias por su preferencia. Conserve este comprobante.',
  accentColor: '#2563EB',
};

export const DEFAULT_CONTRACT_CONFIG: ContractConfig = {
  style: 'minimal',
  title: 'CONTRATO DE PRESTACIÓN DE SERVICIOS',
  subtitle: 'Servicio de Telecomunicaciones / Internet Fibra Óptica',
  showLogo: true,
  showCompanyData: true,
  showSpeeds: true,
  showInstallAddress: true,
  showAutoReceipt: true,
  showSignatures: true,
  clauses: [
    'PRIMERA: EL PROVEEDOR se compromete a suministrar el servicio contratado con las velocidades y características descritas en el presente contrato.',
    'SEGUNDA: EL CLIENTE se compromete a realizar el pago puntual del servicio según la fecha de emisión y plazo establecido.',
    'TERCERA: Los equipos entregados en comodato (ONT / Router) son propiedad de EL PROVEEDOR y deberán ser devueltos en buen estado al finalizar el contrato.',
    'CUARTA: El soporte técnico y mantenimiento serán atendidos a través de los canales oficiales de atención al cliente.',
  ],
  footerNote: 'Documento emitido electrónicamente bajo los términos y condiciones vigentes.',
  accentColor: '#2563EB',
};

export interface ServiceItem {
  id: string;
  tenantId: string;
  category: string;
  status: 'Activo' | 'Inactivo' | 'Pausado';
  name: string;
  internalCode: string;
  description: string;
  price: number;
  currency: 'PEN' | 'USD' | 'EUR';
  billingCycle: 'Mensual' | 'Trimestral' | 'Semestral' | 'Anual' | 'Único';
  downloadSpeed: number;
  uploadSpeed: number;
  features: string[];
  isFeatured: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClientItem {
  id: string;
  tenantId: string;
  clientType: 'Persona Natural' | 'Empresa';
  status: 'Activo' | 'Prospecto' | 'Suspendido' | 'Inactivo';
  name: string;
  docType: 'DNI' | 'RUC' | 'CE' | 'Pasaporte';
  docNumber: string;
  email: string;
  phonePrimary: string;
  phoneSecondary: string;
  city: string;
  neighborhood: string;
  address: string;
  reference: string;
  serviceId?: string | null;
  service?: ServiceItem | null;
  autoReceiptEnabled: boolean;
  autoReceiptIssueDate?: string | null;
  autoReceiptDueDays: number;
  contractStyle: ContractStyleId;
  contractData?: Record<string, any>;
  receiptStyle: ReceiptStyleId;
  _count?: { installationActs: number };
  createdAt?: string;
  updatedAt?: string;
}

export interface ReceiptItem {
  id: string;
  code: string;
  period: string;
  serviceName: string;
  amount: number;
  currency: string;
  billingCycle: string;
  issueDate: string;
  dueDate?: string | null;
  status: 'Emitido' | 'Pagado' | 'Vencido' | 'Anulado' | string;
  notes?: string;
  createdAt?: string;
}

export interface EquipmentEntry {
  id: string;
  productId?: string;
  code?: string;
  type: string;
  brand: string;
  model: string;
  serial: string;
  mac: string;
  action: 'Instalado' | 'Retirado';
}

export interface MaterialEntry {
  id: string;
  productId?: string;
  code?: string;
  name: string;
  qty: number;
  unit: string;
}

export interface EvidenceEntry {
  id: string;
  tag: string;
  label: string;
  dataUrl: string;
}

export interface InstallationActItem {
  id: string;
  tenantId?: string;
  code?: string;
  clientId?: string | null;
  assignedTechId?: string | null;
  responsibleTechId?: string | null;
  serviceId?: string | null;
  client?: { id: string; name: string; docNumber: string } | null;
  service?: { id: string; name: string; downloadSpeed: number; uploadSpeed: number } | null;
  assignedTech?: { id: string; name: string } | null;
  responsibleTech?: { id: string; name: string } | null;

  // 01
  clientName: string;
  clientDoc: string;
  qrLabel: string;
  installAddress: string;
  district: string;
  reference: string;
  whatsappPrimary: string;
  phoneAlt: string;
  gpsCoords: string;
  saveAsNewClient?: boolean;

  // 02
  nodeCluster: string;
  napBox: string;
  port: string;
  powerDbm: string;
  spliceAttenuation: string;
  dropMeters: string;
  sealLabel: string;

  // 03
  installDate: string;
  startTime: string;
  endTime: string;
  actType: string;
  finalStatus: string;
  wifiSsid: string;
  wifiPassword: string;
  speedDl: string;
  speedUl: string;
  tvCount: number;
  splitters: string;
  signalLow: string;
  vlanPppoe: string;

  // 04 & 05
  equipments: EquipmentEntry[];
  materials: MaterialEntry[];

  // 06
  evidences: EvidenceEntry[];
  notes: string;

  // 07
  clientSignature: string;
  clientSignerName: string;
  techSignature: string;

  createdAt?: string;
}

export interface FacturaloLookupResult {
  ok: boolean;
  docType: 'DNI' | 'RUC';
  clientType: 'Persona Natural' | 'Empresa';
  docNumber: string;
  name: string;
  address: string;
  fullAddress: string;
  city: string;
  neighborhood: string;
  department: string;
  province: string;
  district: string;
  ubigeo?: string;
  status?: string;
  condition?: string;
}

export interface DashboardSummary {
  tenant: TenantInfo & { createdAt: string };
  kpis: {
    activeUsers: number;
    uptime: string;
    isolation: string;
    database: string;
  };
  chartSeries: { label: string; valor: number }[];
}

export type InventoryProductType = 'SIMPLE' | 'BULK' | 'EPP';

export interface InventoryVariantItem {
  id: string;
  name: string;
  sku: string;
  qty: number;
  cost?: number | null;
}

export interface InventoryBulkConfig {
  unitSku?: string;
  allowDecimals?: boolean;
  barcodes?: string[];
}

export interface BackpackAlert {
  severity: 'danger' | 'warning';
  label: string;
}

export interface BackpackEntry {
  key: string;
  productId: string;
  code: string;
  barcode: string;
  name: string;
  productType: 'SIMPLE' | 'BULK' | 'EPP';
  category: string;
  unit: string;
  currency: string;
  unitCost: number;
  variantName: string;
  serialMac: string;
  quantity: number;
  totalValue: number;
  photo: string | null;
  assignedAt: string;
  alerts: BackpackAlert[];
}

export interface BackpackUserSummary {
  userId: string;
  name: string;
  email: string;
  role: string;
  title: string;
  avatarUrl: string | null;
  isActive: boolean;
  totalItems: number;
  totalUnits: number;
  totalValue: number;
  alertsCount: number;
  dangerAlertsCount: number;
  countsByType: {
    SIMPLE: number;
    BULK: number;
    EPP: number;
  };
  items: BackpackEntry[];
}

export interface BackpackResponse {
  canViewAll: boolean;
  canAssign: boolean;
  backpacks: BackpackUserSummary[];
}

export interface InventoryExpiryConfig {
  mode?: 'expiry' | 'lifespan' | 'both';
  expiryDate?: string;
  lifespanValue?: number;
  lifespanUnit?: string;
  inspectionDays?: number;
  requiresInspection?: boolean;
  discardCriteria?: string;
}

export interface InventoryProductItem {
  id: string;
  tenantId: string;
  productType: InventoryProductType;
  code: string;
  skuInfinite?: boolean;
  barcode: string;
  name: string;
  aliases?: string[];
  category: string;
  brand: string;
  model: string;
  unit: string;
  stock: number;
  minStock: number;
  criticalStock?: number;
  purchasePrice: number;
  salePrice: number;
  currency: 'PEN' | 'USD' | 'EUR';
  location: string;
  isFixedAsset: boolean;
  status: 'Activo' | 'Bajo stock' | 'Agotado' | 'Inactivo';
  description: string;
  bulkConfig?: InventoryBulkConfig;
  variants?: InventoryVariantItem[];
  distinctVariantCost?: boolean;
  expiryControlEnabled?: boolean;
  expiryConfig?: InventoryExpiryConfig;
  photos?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface InventoryProductListResponse {
  items: InventoryProductItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface InventoryCategoryItem {
  id: string;
  tenantId?: string;
  name: string;
  description: string;
  color: string;
  createdAt?: string;
  updatedAt?: string;
}

export type InventoryMovementKind =
  | 'PURCHASE'
  | 'INSTALLATION'
  | 'ASSIGNMENT'
  | 'RETURN'
  | 'ADJUSTMENT'
  | 'DAMAGED'
  | 'OBSERVATION';

export interface InventoryMovementItem {
  id: string;
  tenantId: string;
  productId: string;
  kind: InventoryMovementKind;
  quantity: number;
  unitCost: number;
  totalCost: number;
  status: 'COMPLETADO' | 'EN_CUSTODIA' | 'DEVUELTO' | string;
  supplier: string;
  invoiceNo: string;
  clientName: string;
  contractCode: string;
  address: string;
  serialMac: string;
  staffName: string;
  variantName: string;
  notes: string;
  occurredAt: string;
  createdAt: string;
}

export interface InventoryHistoryKpis {
  totalRegistered: number;
  availableQty: number;
  installedQty: number;
  damagedQty: number;
  observationQty: number;
  assignedActiveQty: number;
}

export interface InventoryHistoryResponse {
  product: InventoryProductItem | null;
  kpis: InventoryHistoryKpis | null;
  movements: InventoryMovementItem[];
  purchases: InventoryMovementItem[];
  installations: InventoryMovementItem[];
  assignments: InventoryMovementItem[];
}
