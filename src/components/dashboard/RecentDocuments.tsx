import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSettings } from '../../app/providers/SettingsProvider';
import { DEMO_RECENT_DOCUMENTS } from '../../data/demo/dashboardDemo';
import type { DemoDocumentStatus } from '../../types';
import { formatCurrency, formatDate } from '../../utils/format';
import { Badge, Button, Card, CardBody, CardHeader } from '../ui/primitives';

const STATUS_TONE_MAP: Record<
  DemoDocumentStatus,
  'success' | 'warning' | 'danger' | 'neutral' | 'teal'
> = {
  Payée: 'success',
  'En attente': 'warning',
  'En retard': 'danger',
  Brouillon: 'neutral',
  Validé: 'teal',
};

export function RecentDocuments() {
  const { settings } = useSettings();

  return (
    <Card>
      <CardHeader
        title="Documents récents"
        description="Exemples de factures, devis et bons de livraison (aucune donnée réelle)"
        action={
          <Link to="/factures">
            <Button variant="secondary" size="sm">
              Voir Factures
              <ArrowUpRight size={14} />
            </Button>
          </Link>
        }
      />
      <CardBody density="flush">
        <div className="fp-table-wrap">
          <table className="fp-table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Type</th>
                <th>Client (exemple)</th>
                <th>Date</th>
                <th>Statut</th>
                <th style={{ textAlign: 'right' }}>Montant</th>
              </tr>
            </thead>
            <tbody>
              {DEMO_RECENT_DOCUMENTS.map((doc) => (
                <tr key={doc.id}>
                  <td className="fp-table-primary tabular-nums">{doc.number}</td>
                  <td>{doc.type}</td>
                  <td>{doc.clientName}</td>
                  <td className="tabular-nums">
                    {formatDate(doc.date, settings.preferences.dateFormat)}
                  </td>
                  <td>
                    <Badge tone={STATUS_TONE_MAP[doc.status]}>{doc.status}</Badge>
                  </td>
                  <td className="fp-table-num">
                    {formatCurrency(
                      doc.amount,
                      settings.currency,
                      settings.preferences.numberFormat
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardBody>
    </Card>
  );
}
