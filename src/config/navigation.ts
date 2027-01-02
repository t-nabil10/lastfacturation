import { Wallet, 
  BarChart3,
  FileCheck2,
  FileMinus2,
  FileText,
  LayoutDashboard,
  Package,
  Settings,
  Truck,
  UserCog,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ModuleKey } from '../types';

export interface NavigationItem {
  key: ModuleKey;
  label: string;
  path: string;
  icon: LucideIcon;
  group: 'main' | 'commercial' | 'management';
  status: 'ready' | 'planned';
  phaseLabel?: string;
  description: string;
  plannedFeatures?: Array<{ title: string; detail: string }>;
}

export const NAVIGATION_GROUPS: Array<{ id: NavigationItem['group']; label: string }> = [
  { id: 'main', label: 'Principal' },
  { id: 'commercial', label: 'Commercial' },
  { id: 'management', label: 'Pilotage & système' },
];

export const NAVIGATION_ITEMS: NavigationItem[] = [
  {
    key: 'dashboard',
    label: 'Tableau de bord',
    path: '/',
    icon: LayoutDashboard,
    group: 'main',
    status: 'ready',
    description: 'Vue synthétique de votre activité commerciale (données de démonstration en Phase 1).',
  },
  {
    key: 'clients',
    label: 'Clients',
    path: '/clients',
    icon: Users,
    group: 'commercial',
    status: 'ready',
    phaseLabel: 'Disponible',
    description: 'Répertoire de vos clients, coordonnées fiscales marocaines (ICE, IF, RC) et contacts.',
    plannedFeatures: [
      { title: 'Fiches clients complètes', detail: 'ICE, IF, RC, adresse, conditions de règlement et contacts multiples.' },
      { title: 'Stockage sous contrôle', detail: 'Conservation locale prioritaire afin de protéger la confidentialité commerciale.' },
      { title: 'Historique centralisé', detail: 'Accès rapide aux factures, devis, bons de livraison et soldes en attente.' },
    ],
  },
  {
    key: 'items',
    label: 'Articles',
    path: '/articles',
    icon: Package,
    group: 'commercial',
    status: 'ready',
    phaseLabel: 'Disponible',
    description: 'Catalogue de produits et prestations avec prix HT en dirham marocain (DH) et taux de TVA.',
    plannedFeatures: [
      { title: 'Produits & services', detail: 'Gestion des références, unités de mesure, familles et prix unitaires.' },
      { title: 'TVA marocaine configurable', detail: 'Prise en charge des taux usuels (0%, 7%, 10%, 14%, 20%).' },
      { title: 'Recherche instantanée', detail: 'Sélection rapide lors de la rédaction des devis et factures.' },
    ],
  },
  {
    key: 'invoices',
    label: 'Factures',
    path: '/factures',
    icon: FileText,
    group: 'commercial',
    status: 'ready',
    phaseLabel: 'Phase 3',
    description: 'Création, numérotation conforme, suivi des paiements et génération PDF professionnelle de vos factures.',
    plannedFeatures: [
      { title: 'Numérotation séquentielle', detail: 'Format personnalisable par exercice fiscal sans rupture de série.' },
      { title: 'Suivi des encaissements', detail: 'Statuts brouillon, émise, partiellement payée, payée et en retard.' },
      { title: 'Export PDF soigné', detail: 'Mise en page adaptée aux obligations de facturation au Maroc.' },
    ],
  },
  {
    key: 'quotes',
    label: 'Devis',
    path: '/devis',
    icon: FileCheck2,
    group: 'commercial',
    status: 'ready',
    phaseLabel: 'Phase 3',
    description: 'Émission rapide de propositions commerciales et conversion directe en facture ou bon de livraison.',
    plannedFeatures: [
      { title: 'Rédaction assistée', detail: 'Lignes dynamiques, remises unitaires et durée de validité configurable.' },
      { title: 'Suivi des statuts', detail: 'Brouillon, envoyé, accepté, refusé ou expiré.' },
      { title: 'Conversion en un clic', detail: 'Transformation sans ressaisie vers une facture définitive.' },
    ],
  },
  {
    key: 'deliveryNotes',
    label: 'Bons de livraison',
    path: '/bons-de-livraison',
    icon: Truck,
    group: 'commercial',
    status: 'ready',
    phaseLabel: 'Phase 4',
    description: 'Préparation et suivi des livraisons marchandises avec regroupement ultérieur en factures.',
    plannedFeatures: [
      { title: 'Bordereaux détaillés', detail: 'Quantités livrées, références et emplacement de signature client.' },
      { title: 'Liaison documentaire', detail: 'Rattachement transparent aux devis et factures associées.' },
      { title: 'Format imprimable', detail: 'Gabarit épuré prêt pour l’impression A4 et le terrain.' },
    ],
  },
  {
    key: 'creditNotes',
    label: 'Avoirs',
    path: '/avoirs',
    icon: FileMinus2,
    group: 'commercial',
    status: 'ready',
    phaseLabel: 'Phase 4',
    description: 'Émission de notes de crédit et d’avoirs liés aux factures existantes pour rectification ou retour.',
    plannedFeatures: [
      { title: 'Référence facture', detail: 'Traçabilité précise vers la facture d’origine.' },
      { title: 'Ajustement de solde', detail: 'Impact clair sur les montants dus et le chiffre d’affaires net.' },
      { title: 'Archivage ordonné', detail: 'Conservation structurée dans le journal local.' },
    ],
  },
  {
    key: 'suppliers',
    label: 'Fournisseurs',
    path: '/fournisseurs',
    icon: Wallet,
    group: 'management',
    status: 'ready',
    phaseLabel: 'Phase 4',
    description: 'Fournisseurs.',
    plannedFeatures: [],
  },
  {
    key: 'receivables',
    label: 'Créances clients',
    path: '/creances',
    icon: Wallet,
    group: 'management',
    status: 'ready',
    phaseLabel: 'Phase 4',
    description: 'Trésorerie.',
    plannedFeatures: [],
  },
  {
    key: 'treasury',
    label: 'Trésorerie',
    path: '/tresorerie',
    icon: Wallet,
    group: 'management',
    status: 'ready',
    phaseLabel: 'Phase 4',
    description: 'Trésorerie.',
    plannedFeatures: [],
  },
  {
    key: 'expenses',
    label: 'Dépenses',
    path: '/depenses',
    icon: Wallet,
    group: 'management',
    status: 'ready',
    phaseLabel: 'Phase 4',
    description: 'Suivi des dépenses.',
    plannedFeatures: [],
  },
  {
    key: 'orders',
    label: 'Demandes vendeurs',
    path: '/demandes',
    icon: UserCog,
    group: 'management',
    status: 'ready',
    phaseLabel: 'Phase 5',
    description: 'Validation des demandes des vendeurs.',
    plannedFeatures: [],
  },
  {
    key: 'vendors',
    label: 'Gestion des vendeurs',
    path: '/vendeurs',
    icon: UserCog,
    group: 'management',
    status: 'ready',
    phaseLabel: 'Phase 5',
    description: 'Organisation des commerciaux et suivi des autorisations de rôle au sein de l’espace de travail.',
    plannedFeatures: [
      { title: 'Profils & rôles', detail: 'Attribution claire des droits Administrateur, Gestionnaire ou Vendeur.' },
      { title: 'Suivi d’activité', detail: 'Association optionnelle des documents émis à un commercial.' },
      { title: 'Validation autorisée', detail: 'Compatible avec les futures fonctions backend autorisées.' },
    ],
  },
  {
    key: 'statistics',
    label: 'Statistiques',
    path: '/statistiques',
    icon: BarChart3,
    group: 'management',
    status: 'ready',
    phaseLabel: 'Phase 5',
    description: 'Analyses détaillées de votre chiffre d’affaires, de vos encaissements et de vos meilleurs clients.',
    plannedFeatures: [
      { title: 'Évolution mensuelle', detail: 'Comparaison trimestrielle et annuelle en dirhams (DH).' },
      { title: 'Balance âgée', detail: 'Visualisation des factures échues et délais moyens de règlement.' },
      { title: 'Synthèses exportables', detail: 'Préparation de rapports exploitables localement.' },
    ],
  },
  {
    key: 'settings',
    label: 'Paramètres',
    path: '/parametres',
    icon: Settings,
    group: 'management',
    status: 'ready',
    description: 'Identité de l’entreprise, préférences d’affichage, devise (DH) et langue de l’application.',
  },
];

export const MOBILE_PRIMARY_KEYS: ModuleKey[] = ['dashboard', 'invoices', 'clients', 'settings'];

export function getNavigationItem(key: ModuleKey): NavigationItem {
  const found = NAVIGATION_ITEMS.find((item) => item.key === key);
  if (!found) {
    throw new Error(`Navigation item not found for key: ${key}`);
  }
  return found;
}
