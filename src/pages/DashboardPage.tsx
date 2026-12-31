import { SellerHome } from '../components/SellerHome';
import { Reminders } from '../components/Reminders';
import { Settings2, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/providers/AuthProvider';
import { useSettings } from '../app/providers/SettingsProvider';
import { RecentActivity } from '../components/dashboard/RecentActivity';
import { RecentDocuments } from '../components/dashboard/RecentDocuments';
import { RevenueChartPlaceholder } from '../components/dashboard/RevenueChartPlaceholder';
import { StatCard } from '../components/dashboard/StatCard';
import { DemoBanner } from '../components/ui/DemoBanner';
import { Badge, Button, PageHeader } from '../components/ui/primitives';
import { ROLE_DEFINITIONS } from '../config/roles';
import { DEMO_METRICS } from '../data/demo/dashboardDemo';

function AdminDashboard() {
  const { session } = useAuth();
  const { settings } = useSettings();
  const roleInfo = session ? ROLE_DEFINITIONS[session.role] : ROLE_DEFINITIONS.admin;

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <Reminders />
      <PageHeader
        title="Tableau de bord"
        subtitle={`Bienvenue dans ${settings.company.companyName || 'votre espace FacturationPro'} · Profil ${roleInfo.label}`}
        actions={
          <>
            <Badge tone="teal">
              <ShieldCheck size={12} aria-hidden="true" />
              Local-first
            </Badge>
            {session?.role === 'admin' && (
              <Link to="/parametres">
                <Button variant="secondary" size="sm">
                  <Settings2 size={15} />
                  Paramètres
                </Button>
              </Link>
            )}
          </>
        }
      />

      {settings.preferences.showDemoBanner && <DemoBanner />}

      <section className="fp-kpi-grid" aria-label="Indicateurs clés de démonstration">
        {DEMO_METRICS.map((metric) => (
          <StatCard key={metric.id} metric={metric} />
        ))}
      </section>

      <section className="fp-dashboard-grid">
        <RevenueChartPlaceholder />
        <RecentActivity />
      </section>

      <section>
        <RecentDocuments />
      </section>
    </div>
  );
}

export function DashboardPage() {
  const { session } = useAuth();
  if (session?.role === 'vendor' && session.mode === 'authorized') return <><PageHeader title="Mon espace" subtitle={session.displayName}/><SellerHome/></>;
  return <AdminDashboard />;
}
