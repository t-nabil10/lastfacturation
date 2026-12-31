import { Clock3, FileText, TrendingUp, Users, Wallet } from 'lucide-react';
import { useSettings } from '../../app/providers/SettingsProvider';
import type { DemoMetric } from '../../types';
import { formatCurrency, formatNumber } from '../../utils/format';

const ICON_MAP = {
  revenue: Wallet,
  invoices: FileText,
  outstanding: Clock3,
  customers: Users,
};

export function StatCard({ metric }: { metric: DemoMetric }) {
  const { settings } = useSettings();
  const Icon = ICON_MAP[metric.id as keyof typeof ICON_MAP] ?? FileText;

  const formattedValue =
    metric.format === 'currency'
      ? formatCurrency(metric.value, settings.currency, settings.preferences.numberFormat)
      : formatNumber(metric.value);

  const iconClass = metric.tone === 'navy' ? '' : ` is-${metric.tone}`;

  return (
    <article className="fp-stat-card">
      <div className="fp-stat-top">
        <span className="fp-stat-label">{metric.label}</span>
        <span className={`fp-stat-icon${iconClass}`} aria-hidden="true">
          <Icon size={18} strokeWidth={1.9} />
        </span>
      </div>
      <div>
        <div className="fp-stat-value tabular-nums">{formattedValue}</div>
        <div className="fp-stat-meta">
          {metric.trend === 'up' && (
            <TrendingUp size={13} color="var(--color-teal-600)" aria-hidden="true" />
          )}
          <span>{metric.deltaLabel}</span>
        </div>
      </div>
    </article>
  );
}
