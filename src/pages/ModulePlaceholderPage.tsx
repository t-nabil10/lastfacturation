import { ArrowLeft, CalendarClock, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, PageHeader } from '../components/ui/primitives';
import { getNavigationItem } from '../config/navigation';
import type { ModuleKey } from '../types';

export function ModulePlaceholderPage({ moduleKey }: { moduleKey: ModuleKey }) {
  const item = getNavigationItem(moduleKey);
  const Icon = item.icon;

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <PageHeader
        title={item.label}
        subtitle={item.description}
        actions={
          <Badge tone="teal">
            <CalendarClock size={12} aria-hidden="true" />
            {item.phaseLabel ?? 'Phase future'}
          </Badge>
        }
      />

      <Card>
        <div className="fp-empty">
          <div className="fp-empty-icon" aria-hidden="true">
            <Icon size={26} strokeWidth={1.8} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
            <h2 className="fp-empty-title">Module en cours de planification</h2>
            <p className="fp-empty-desc">
              Le module <strong>{item.label}</strong> n’est pas encore activé dans cette
              Phase 1 (Fondation). Aucun workflow factice n’a été introduit afin de
              maintenir une base de code saine, rapide et prête pour les prochaines étapes.
            </p>
          </div>

          {item.plannedFeatures && item.plannedFeatures.length > 0 && (
            <div className="fp-roadmap-grid">
              {item.plannedFeatures.map((feature) => (
                <div key={feature.title} className="fp-roadmap-item">
                  <span className="fp-roadmap-title">{feature.title}</span>
                  <span className="fp-roadmap-text">{feature.detail}</span>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 'var(--text-xs)',
              color: 'var(--color-text-muted)',
              marginTop: 4,
            }}
          >
            <ShieldCheck size={14} color="var(--color-teal-600)" aria-hidden="true" />
            <span>
              Architecture préparée pour un stockage local-first respectueux de la confidentialité.
            </span>
          </div>

          <Link to="/">
            <Button variant="secondary">
              <ArrowLeft size={15} />
              Retour au tableau de bord
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
