import { CheckCircle2, Clock3, FileText } from 'lucide-react';
import { DEMO_ACTIVITIES } from '../../data/demo/dashboardDemo';
import { Badge, Card, CardBody, CardHeader } from '../ui/primitives';

export function RecentActivity() {
  return (
    <Card>
      <CardHeader
        title="Activité récente"
        description="Chronologie illustrative de l’espace de travail"
        action={<Badge tone="neutral">Démo</Badge>}
      />
      <CardBody density="flush">
        <div className="fp-activity-list">
          {DEMO_ACTIVITIES.map((item) => {
            const Icon =
              item.tone === 'teal'
                ? CheckCircle2
                : item.tone === 'warning'
                ? Clock3
                : FileText;
            return (
              <div key={item.id} className="fp-activity-item">
                <span
                  className={`fp-activity-dot${item.tone === 'navy' ? '' : ` is-${item.tone}`}`}
                  aria-hidden="true"
                >
                  <Icon size={15} strokeWidth={2} />
                </span>
                <div className="fp-activity-content">
                  <p className="fp-activity-title">{item.title}</p>
                  <p className="fp-activity-meta">{item.description}</p>
                  <p className="fp-activity-meta" style={{ marginTop: 3 }}>
                    {item.timestamp}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </CardBody>
    </Card>
  );
}
