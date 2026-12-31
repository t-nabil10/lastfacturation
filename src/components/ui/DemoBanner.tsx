import { Info } from 'lucide-react';
import { Badge } from './primitives';

interface DemoBannerProps {
  title?: string;
  message?: string;
}

export function DemoBanner({
  title = 'Données de démonstration',
  message = 'Les chiffres, graphiques et documents affichés ci-dessous illustrent uniquement la Phase 1 (Fondation) et ne correspondent à aucune donnée réelle.',
}: DemoBannerProps) {
  return (
    <div className="fp-banner" role="note">
      <div className="fp-banner-left">
        <Info size={18} className="fp-banner-icon" aria-hidden="true" />
        <span>
          <strong>{title} :</strong> {message}
        </span>
      </div>
      <Badge tone="teal">Phase 1 · Fondation</Badge>
    </div>
  );
}
