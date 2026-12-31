import { ArrowLeft, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card } from '../components/ui/primitives';
import { getNavigationItem } from '../config/navigation';
import type { ModuleKey } from '../types';

export function UnauthorizedPage({ moduleKey }: { moduleKey: ModuleKey }) {
  const item = getNavigationItem(moduleKey);

  return (
    <Card>
      <div className="fp-empty">
        <div
          className="fp-empty-icon"
          style={{
            background: 'var(--color-warning-50)',
            borderColor: 'var(--color-warning-100)',
            color: 'var(--color-warning-700)',
          }}
          aria-hidden="true"
        >
          <Lock size={24} />
        </div>
        <h1 className="fp-empty-title">Accès restreint à ce module</h1>
        <p className="fp-empty-desc">
          Votre rôle actuel ne dispose pas des autorisations nécessaires pour consulter{' '}
          <strong>{item.label}</strong>. Vous pouvez changer de rôle depuis votre menu
          profil en mode démonstration.
        </p>
        <Link to="/">
          <Button variant="secondary">
            <ArrowLeft size={15} />
            Retour au tableau de bord
          </Button>
        </Link>
      </div>
    </Card>
  );
}
