import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../ui/primitives';

/**
 * Safe PWA update banner.
 * Uses `registerType: 'prompt'` so updates never interrupt an active session unexpectedly.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) {
    return null;
  }

  return (
    <div
      style={{
        position: 'fixed',
        left: 20,
        bottom: 20,
        zIndex: 'var(--z-toast)',
        maxWidth: 380,
        width: 'calc(100vw - 40px)',
      }}
    >
      <div
        className="fp-card"
        style={{
          padding: '14px 16px',
          boxShadow: 'var(--shadow-md)',
          borderColor: 'var(--color-teal-200)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
        role="status"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <p style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--color-navy-900)' }}>
              Mise à jour disponible
            </p>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', marginTop: 2 }}>
              Une nouvelle version de FacturationPro est prête à être appliquée.
            </p>
          </div>
          <button
            type="button"
            className="fp-icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={() => setNeedRefresh(false)}
            aria-label="Fermer la notification de mise à jour"
          >
            <X size={15} />
          </button>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="secondary" size="sm" onClick={() => setNeedRefresh(false)}>
            Plus tard
          </Button>
          <Button variant="teal" size="sm" onClick={() => updateServiceWorker(true)}>
            <RefreshCw size={14} />
            Mettre à jour
          </Button>
        </div>
      </div>
    </div>
  );
}
