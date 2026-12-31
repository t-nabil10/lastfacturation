import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'teal' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const classes = [
    'fp-btn',
    `fp-btn-${variant}`,
    size === 'sm' ? 'fp-btn-sm' : '',
    size === 'lg' ? 'fp-btn-lg' : '',
    fullWidth ? 'fp-btn-block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}

type BadgeTone = 'neutral' | 'navy' | 'teal' | 'success' | 'warning' | 'danger' | 'info';

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: BadgeTone;
  children: ReactNode;
}) {
  return <span className={`fp-badge fp-badge-${tone}`}>{children}</span>;
}

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`fp-card ${className}`.trim()}>{children}</section>;
}

export function CardHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="fp-card-header">
      <div>
        <h2 className="fp-card-title">{title}</h2>
        {description && <p className="fp-card-description">{description}</p>}
      </div>
      {action && <div>{action}</div>}
    </header>
  );
}

export function CardBody({
  children,
  density = 'normal',
}: {
  children: ReactNode;
  density?: 'normal' | 'compact' | 'flush';
}) {
  const extra =
    density === 'compact' ? ' is-compact' : density === 'flush' ? ' is-flush' : '';
  return <div className={`fp-card-body${extra}`}>{children}</div>;
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="fp-page-header">
      <div>
        <h1 className="fp-page-title">{title}</h1>
        {subtitle && <p className="fp-page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="fp-page-actions">{actions}</div>}
    </div>
  );
}

export function Skeleton({
  width = '100%',
  height = 16,
}: {
  width?: string | number;
  height?: number;
}) {
  return (
    <div
      className="fp-skeleton"
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}
