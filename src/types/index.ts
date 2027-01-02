export type UserRole = 'admin' | 'manager' | 'vendor';

export type ModuleKey =
  | 'dashboard'
  | 'clients'
  | 'items'
  | 'invoices'
  | 'quotes'
  | 'deliveryNotes'
  | 'creditNotes'
  | 'expenses'
  | 'suppliers'
  | 'treasury'
  | 'receivables'
  | 'vendors'
  | 'orders'
  | 'statistics'
  | 'settings';

export type Permission = 'view' | 'manage_settings' | 'manage_vendors' | 'view_statistics';

export interface AuthSession {
  id: string;
  displayName: string;
  role: UserRole;
  workspaceName: string;
  mode: 'demo' | 'authorized';
  authenticatedAt: string;
}

export interface CompanyProfile {
  companyName: string;
  legalForm: string;
  ice: string;
  identifiantFiscal: string;
  rc: string;
  patente: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  website: string;
}

export interface GeneralPreferences {
  dateFormat: 'DD/MM/YYYY' | 'YYYY-MM-DD';
  numberFormat: 'fr-MA' | 'space-dot';
  compactSidebarDefault: boolean;
  showDemoBanner: boolean;
  localBackupReminder: boolean;
}

export interface CurrencySettings {
  code: 'MAD';
  symbol: 'DH';
  label: string;
  position: 'suffix' | 'prefix';
  decimals: 2 | 0;
}

export interface AppSettings {
  company: CompanyProfile;
  preferences: GeneralPreferences;
  currency: CurrencySettings;
  language: 'fr';
}

export interface DemoMetric {
  id: string;
  label: string;
  value: number;
  format: 'currency' | 'number';
  deltaLabel: string;
  trend: 'up' | 'down' | 'neutral';
  tone: 'navy' | 'teal' | 'warning' | 'info';
}

export interface DemoMonthlyRevenue {
  month: string;
  revenue: number;
  highlight?: boolean;
}

export interface DemoActivityItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  tone: 'navy' | 'teal' | 'warning';
}

export type DemoDocumentStatus = 'Payée' | 'En attente' | 'En retard' | 'Brouillon' | 'Validé';

export interface DemoDocument {
  id: string;
  number: string;
  type: 'Facture' | 'Devis' | 'Bon de livraison' | 'Avoir';
  clientName: string;
  date: string;
  amount: number;
  status: DemoDocumentStatus;
}
