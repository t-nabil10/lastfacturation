import { useSettings } from '../../app/providers/SettingsProvider';
import { DEMO_MONTHLY_REVENUE } from '../../data/demo/dashboardDemo';
import { formatCurrency } from '../../utils/format';
import { Badge, Card, CardBody, CardHeader } from '../ui/primitives';

export function RevenueChartPlaceholder() {
  const { settings } = useSettings();
  const maxRevenue = Math.max(...DEMO_MONTHLY_REVENUE.map((item) => item.revenue));
  const annualTotal = DEMO_MONTHLY_REVENUE.reduce((sum, item) => sum + item.revenue, 0);

  return (
    <Card>
      <CardHeader
        title="Revenus mensuels"
        description={`Aperçu visuel de l’année · Total démonstration : ${formatCurrency(
          annualTotal,
          settings.currency,
          settings.preferences.numberFormat
        )}`}
        action={<Badge tone="neutral">Graphique démo</Badge>}
      />
      <CardBody>
        <div className="fp-chart-container">
          <div
            className="fp-chart-bars"
            role="img"
            aria-label="Graphique de démonstration des revenus mensuels sur 12 mois en dirhams marocains"
          >
            {DEMO_MONTHLY_REVENUE.map((item) => {
              const heightPercent = Math.max(12, Math.round((item.revenue / maxRevenue) * 100));
              return (
                <div key={item.month} className="fp-chart-col">
                  <div className="fp-chart-tooltip tabular-nums">
                    {formatCurrency(
                      item.revenue,
                      settings.currency,
                      settings.preferences.numberFormat
                    )}
                  </div>
                  <div className="fp-chart-bar-wrap">
                    <div
                      className={`fp-chart-bar${item.highlight ? ' is-highlight' : ''}`}
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>
                  <span className="fp-chart-month">{item.month}</span>
                </div>
              );
            })}
          </div>
          <div className="fp-chart-legend">
            <div className="fp-legend-items">
              <span className="fp-legend-dot">
                <span
                  className="fp-legend-swatch"
                  style={{ background: 'var(--color-navy-100)' }}
                />
                Mois standards (démo)
              </span>
              <span className="fp-legend-dot">
                <span
                  className="fp-legend-swatch"
                  style={{ background: 'var(--color-navy-900)' }}
                />
                Mois en cours (démo)
              </span>
            </div>
            <span>Connecté aux données réelles dès la Phase 5</span>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
