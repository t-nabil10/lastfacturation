import type {
  DemoActivityItem,
  DemoDocument,
  DemoMetric,
  DemoMonthlyRevenue,
} from '../../types';

/**
 * DONNÉES DE DÉMONSTRATION UNIQUEMENT (Phase 1 — Fondation)
 * Ces valeurs illustrent l’interface visuelle du tableau de bord.
 * Elles ne représentent aucun enregistrement commercial réel.
 */

export const DEMO_METRICS: DemoMetric[] = [
  {
    id: 'revenue',
    label: 'Chiffre d’affaires total',
    value: 184650,
    format: 'currency',
    deltaLabel: '+12,4 % vs mois précédent (démo)',
    trend: 'up',
    tone: 'teal',
  },
  {
    id: 'invoices',
    label: 'Total des factures',
    value: 42,
    format: 'number',
    deltaLabel: '6 émises ce mois (démo)',
    trend: 'up',
    tone: 'navy',
  },
  {
    id: 'outstanding',
    label: 'Paiements en attente',
    value: 28400,
    format: 'currency',
    deltaLabel: '4 factures à échéance (démo)',
    trend: 'neutral',
    tone: 'warning',
  },
  {
    id: 'customers',
    label: 'Total des clients',
    value: 28,
    format: 'number',
    deltaLabel: '3 nouveaux ce trimestre (démo)',
    trend: 'up',
    tone: 'info',
  },
];

export const DEMO_MONTHLY_REVENUE: DemoMonthlyRevenue[] = [
  { month: 'Jan', revenue: 11200 },
  { month: 'Fév', revenue: 13800 },
  { month: 'Mar', revenue: 15400 },
  { month: 'Avr', revenue: 12900 },
  { month: 'Mai', revenue: 16850 },
  { month: 'Juin', revenue: 19200 },
  { month: 'Juil', revenue: 14600 },
  { month: 'Août', revenue: 10900 },
  { month: 'Sep', revenue: 17300 },
  { month: 'Oct', revenue: 18900 },
  { month: 'Nov', revenue: 16100 },
  { month: 'Déc', revenue: 21500, highlight: true },
];

export const DEMO_ACTIVITIES: DemoActivityItem[] = [
  {
    id: 'act-1',
    title: 'Facture FA-2026-0042 réglée',
    description: 'Société Atlas Distribution (exemple) · 12 400,00 DH',
    timestamp: 'Il y a 2 heures',
    tone: 'teal',
  },
  {
    id: 'act-2',
    title: 'Devis DV-2026-0019 créé',
    description: 'Studio Marrakech Design (exemple) · 6 850,00 DH',
    timestamp: 'Hier à 16:40',
    tone: 'navy',
  },
  {
    id: 'act-3',
    title: 'Relance planifiée',
    description: 'Facture FA-2026-0038 · Échéance dépassée (exemple)',
    timestamp: 'Il y a 2 jours',
    tone: 'warning',
  },
  {
    id: 'act-4',
    title: 'Bon de livraison BL-2026-0014 validé',
    description: 'Cabinet Anfa Conseil (exemple)',
    timestamp: 'Il y a 4 jours',
    tone: 'navy',
  },
];

export const DEMO_RECENT_DOCUMENTS: DemoDocument[] = [
  {
    id: 'doc-1',
    number: 'FA-2026-0042',
    type: 'Facture',
    clientName: 'Atlas Distribution SARL (ex.)',
    date: '2026-12-28',
    amount: 12400,
    status: 'Payée',
  },
  {
    id: 'doc-2',
    number: 'FA-2026-0041',
    type: 'Facture',
    clientName: 'Souss Équipements (ex.)',
    date: '2026-12-24',
    amount: 15900,
    status: 'En attente',
  },
  {
    id: 'doc-3',
    number: 'DV-2026-0019',
    type: 'Devis',
    clientName: 'Studio Marrakech Design (ex.)',
    date: '2026-12-22',
    amount: 6850,
    status: 'Brouillon',
  },
  {
    id: 'doc-4',
    number: 'FA-2026-0038',
    type: 'Facture',
    clientName: 'Tanger Logistique (ex.)',
    date: '2026-12-10',
    amount: 12500,
    status: 'En retard',
  },
  {
    id: 'doc-5',
    number: 'BL-2026-0014',
    type: 'Bon de livraison',
    clientName: 'Cabinet Anfa Conseil (ex.)',
    date: '2026-12-18',
    amount: 4200,
    status: 'Validé',
  },
];
