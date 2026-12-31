import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/primitives';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('FacturationPro ErrorBoundary:', error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: 'var(--color-canvas)',
          }}
        >
          <div className="fp-card" style={{ maxWidth: 460, width: '100%' }}>
            <div className="fp-empty" style={{ padding: '40px 28px' }}>
              <div
                className="fp-empty-icon"
                style={{
                  background: 'var(--color-danger-50)',
                  borderColor: 'var(--color-danger-100)',
                  color: 'var(--color-danger-700)',
                }}
              >
                <AlertTriangle size={24} />
              </div>
              <h1 className="fp-empty-title">Une erreur inattendue est survenue</h1>
              <p className="fp-empty-desc">
                L’application a rencontré un problème lors de l’affichage de cette vue.
                Rechargez la page pour reprendre votre session en toute sécurité.
              </p>
              <Button variant="primary" onClick={() => window.location.reload()}>
                <RefreshCw size={16} />
                Recharger l’application
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
