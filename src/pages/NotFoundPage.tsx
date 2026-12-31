import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card } from '../components/ui/primitives';

export function NotFoundPage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        background: 'var(--color-canvas)',
      }}
    >
      <Card>
        <div className="fp-empty" style={{ maxWidth: 460 }}>
          <div className="fp-empty-icon" aria-hidden="true">
            <Compass size={26} />
          </div>
          <h1 className="fp-empty-title">Page introuvable</h1>
          <p className="fp-empty-desc">
            L’adresse demandée n’existe pas ou a été déplacée. Revenez au tableau de bord
            pour poursuivre votre navigation.
          </p>
          <Link to="/">
            <Button variant="primary">
              <ArrowLeft size={15} />
              Aller au tableau de bord
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
