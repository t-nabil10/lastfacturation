import type { ModuleKey, UserRole } from '../types';

export interface RoleDefinition {
  id: UserRole;
  label: string;
  shortLabel: string;
  description: string;
  allowedModules: ModuleKey[];
  badgeTone: 'navy' | 'teal' | 'info';
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  admin: {
    id: 'admin',
    label: 'Administrateur',
    shortLabel: 'Admin',
    description: 'Accès complet à la gestion, aux vendeurs et aux paramètres.',
    allowedModules: [
      'dashboard',
      'clients',
      'items',
      'invoices',
      'quotes',
      'deliveryNotes',
      'creditNotes',
      'expenses',
      'suppliers',
      'treasury',
      'receivables',
      'vendors',
      'statistics',
      'settings',
    ],
    badgeTone: 'navy',
  },
  manager: {
    id: 'manager',
    label: 'Gestionnaire',
    shortLabel: 'Gestionnaire',
    description: 'Accès aux documents commerciaux, clients, articles et statistiques.',
    allowedModules: [
      'dashboard',
      'clients',
      'items',
      'invoices',
      'quotes',
      'deliveryNotes',
      'creditNotes',
      'statistics',
    ],
    badgeTone: 'teal',
  },
  vendor: {
    id: 'vendor',
    label: 'Vendeur',
    shortLabel: 'Vendeur',
    description: 'Accès terrain aux clients, articles, factures, devis et livraisons.',
    allowedModules: ['dashboard','clients','items','invoices','quotes','deliveryNotes','creditNotes'],
    badgeTone: 'info',
  },
};

export const ROLE_LIST: RoleDefinition[] = [
  ROLE_DEFINITIONS.admin,
  ROLE_DEFINITIONS.manager,
  ROLE_DEFINITIONS.vendor,
];

export function canAccessModule(role: UserRole, moduleKey: ModuleKey): boolean {
  return ROLE_DEFINITIONS[role].allowedModules.includes(moduleKey);
}
