import { AlertCircle, ArrowRight, KeyRound, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../app/providers/AuthProvider';
import { useToast } from '../app/providers/ToastProvider';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Badge, Button } from '../components/ui/primitives';
import { env } from '../config/env';
import { ROLE_LIST } from '../config/roles';
import type { UserRole } from '../types';

export function LoginPage() {
  const { isAuthenticated, isSubmitting, signInAuthorized, signInDemo } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [workspaceId, setWorkspaceId] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('admin');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const redirectTo =
    (location.state as { from?: string } | null)?.from &&
    (location.state as { from?: string }).from !== '/connexion'
      ? (location.state as { from: string }).from
      : '/';

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  async function handleAuthorizedSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);

    const result = await signInAuthorized({ workspaceId, accessCode });
    if (!result.ok) {
      setErrorMessage(result.error ?? 'Impossible de valider cet accès pour le moment.');
      return;
    }

    notify('Connexion réussie.', 'success');
    navigate(redirectTo, { replace: true });
  }

  function handleDemoAccess() {
    signInDemo(selectedRole);
    const roleLabel = ROLE_LIST.find((r) => r.id === selectedRole)?.label ?? selectedRole;
    notify(`Session de démonstration ouverte (${roleLabel}).`, 'info');
    navigate(redirectTo, { replace: true });
  }

  return (
    <div className="fp-auth-page">
      {/* Left Brand Showcase */}
      <section className="fp-auth-showcase" aria-label="Présentation FacturationPro">
        <BrandLogo tone="light" showTagline />

        <div className="fp-auth-showcase-body">
          <h1 className="fp-auth-headline">
            La gestion commerciale moderne, pensée pour le Maroc.
          </h1>
          <p className="fp-auth-subcopy">
            FacturationPro accompagne les petites entreprises, auto-entrepreneurs et
            vendeurs avec une interface claire, rapide et respectueuse de la confidentialité
            de vos données.
          </p>

          <div className="fp-auth-pillars">
            <div className="fp-auth-pillar">
              <span className="fp-auth-pillar-icon" aria-hidden="true">
                <ShieldCheck size={18} />
              </span>
              <div>
                <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: '#fff' }}>
                  Confidentialité & maîtrise locale
                </p>
                <p style={{ fontSize: 'var(--text-xs)', color: '#94a3b8', marginTop: 2 }}>
                  Données personnelles organisées dans votre espace de gestion.
                </p>
              </div>
            </div>

            <div className="fp-auth-pillar">
              <span className="fp-auth-pillar-icon" aria-hidden="true">
                <Smartphone size={18} />
              </span>
              <div>
                <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: '#fff' }}>
                  Application PWA installable
                </p>
                <p style={{ fontSize: 'var(--text-xs)', color: '#94a3b8', marginTop: 2 }}>
                  Expérience fluide sur ordinateur, tablette et mobile avec secours hors-ligne.
                </p>
              </div>
            </div>

            <div className="fp-auth-pillar">
              <span className="fp-auth-pillar-icon" aria-hidden="true">
                <Lock size={18} />
              </span>
              <div>
                <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: '#fff' }}>
                  Architecture modulaire sécurisée
                </p>
                <p style={{ fontSize: 'var(--text-xs)', color: '#94a3b8', marginTop: 2 }}>
                  Prête pour l’ajout progressif des modules et des opérations backend autorisées.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p style={{ position: 'relative', zIndex: 1, fontSize: 'var(--text-xs)', color: '#94a3b8' }}>
          FacturationPro · {env.appVersion} · Dirham marocain (DH)
        </p>
      </section>

      {/* Right Authentication Panel */}
      <main className="fp-auth-panel">
        <div className="fp-auth-card animate-fade-in">
          <div className="fp-auth-mobile-brand">
            <BrandLogo tone="dark" showTagline />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <h2 style={{ fontSize: 'var(--text-2xl)', fontWeight: 700, color: 'var(--color-navy-900)' }}>
                Accéder à votre espace
              </h2>
              <Badge tone="teal">Phase 2</Badge>
            </div>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
              Explorez l’interface en mode démonstration. La connexion Supabase sera activée après configuration du projet.
            </p>
          </div>

          <form onSubmit={handleAuthorizedSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="fp-field">
              <label htmlFor="workspace-id" className="fp-label">
                Identifiant d’espace
              </label>
              <div className="fp-input-wrap">
                <span className="fp-input-prefix" aria-hidden="true">
                  <ShieldCheck size={16} />
                </span>
                <input
                  id="workspace-id"
                  name="workspaceId"
                  type="text"
                  autoComplete="organization"
                  placeholder="Ex. FP-CASA-001"
                  className="fp-input has-prefix"
                  value={workspaceId}
                  onChange={(e) => setWorkspaceId(e.target.value)}
                />
              </div>
            </div>

            <div className="fp-field">
              <label htmlFor="access-code" className="fp-label">
                Code d’accès appareil
              </label>
              <div className="fp-input-wrap">
                <span className="fp-input-prefix" aria-hidden="true">
                  <KeyRound size={16} />
                </span>
                <input
                  id="access-code"
                  name="accessCode"
                  type="password"
                  autoComplete="off"
                  placeholder="Saisissez votre code autorisé"
                  className="fp-input has-prefix"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                />
              </div>
              <span className="fp-hint">
                La connexion réelle sera configurée avec votre compte administrateur Supabase.
              </span>
            </div>

            {errorMessage && (
              <div
                className="fp-banner is-warning"
                role="alert"
                style={{ fontSize: 'var(--text-xs)', lineHeight: 1.5 }}
              >
                <div className="fp-banner-left" style={{ alignItems: 'flex-start' }}>
                  <AlertCircle size={16} className="fp-banner-icon" style={{ marginTop: 1 }} />
                  <span>{errorMessage}</span>
                </div>
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth disabled={isSubmitting}>
              {isSubmitting ? 'Vérification en cours…' : 'Valider l’accès autorisé'}
            </Button>
          </form>

          <div className="fp-divider-text">Mode démonstration</div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span className="fp-label" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
              Choisissez un rôle pour tester la navigation :
            </span>
            <div className="fp-role-options" role="radiogroup" aria-label="Rôle de démonstration">
              {ROLE_LIST.map((role) => {
                const selected = selectedRole === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`fp-role-option${selected ? ' is-selected' : ''}`}
                    onClick={() => setSelectedRole(role.id)}
                  >
                    <span>{role.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <Button variant="teal" size="lg" fullWidth onClick={handleDemoAccess}>
              Explorer en mode démonstration
              <ArrowRight size={16} />
            </Button>

            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', textAlign: 'center', lineHeight: 1.45 }}>
              Configuration backend :{' '}
              <strong>
                {env.isSupabaseConfigured ? 'Supabase configuré (clé publique)' : 'Local uniquement (non configuré)'}
              </strong>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
