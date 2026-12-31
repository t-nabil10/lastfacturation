import { ChevronLeft, ChevronRight, ShieldCheck, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { NAVIGATION_GROUPS, NAVIGATION_ITEMS } from '../../config/navigation';
import { canAccessModule } from '../../config/roles';
import { BrandLogo } from '../ui/BrandLogo';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function SidebarNavContent({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { session } = useAuth();
  const role = session?.role ?? 'vendor';

  return (
    <nav className="fp-sidebar-nav" aria-label="Navigation principale">
      {NAVIGATION_GROUPS.map((group) => {
        const visibleItems = NAVIGATION_ITEMS.filter(
          (item) => item.group === group.id && canAccessModule(role, item.key)
        );
        if (visibleItems.length === 0) return null;

        return (
          <div key={group.id} className="fp-nav-group">
            <span className="fp-nav-group-label">{group.label}</span>
            {visibleItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.key}
                  to={item.path}
                  end={item.path === '/'}
                  title={collapsed ? item.label : undefined}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `fp-nav-link${isActive ? ' is-active' : ''}`
                  }
                >
                  <Icon className="fp-nav-icon" strokeWidth={1.85} aria-hidden="true" />
                  <span className="fp-nav-label">{item.label}</span>
                  {item.status === 'planned' && item.phaseLabel && (
                    <span className="fp-nav-badge">{item.phaseLabel}</span>
                  )}
                </NavLink>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside className={`fp-sidebar${collapsed ? ' is-collapsed' : ''}`}>
        <div className="fp-sidebar-header">
          <BrandLogo compact={collapsed} tone="light" showTagline />
        </div>

        <SidebarNavContent collapsed={collapsed} />

        <div className="fp-sidebar-footer">
          <div className="fp-privacy-chip">
            <ShieldCheck size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>Données sous votre contrôle (local-first)</span>
          </div>
          <button
            type="button"
            className="fp-collapse-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Déplier la barre latérale' : 'Réduire la barre latérale'}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            <span className="fp-collapse-label">Réduire le menu</span>
          </button>
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fp-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fp-drawer${mobileOpen ? ' is-open' : ''}`}
        aria-label="Menu mobile"
        aria-hidden={!mobileOpen}
      >
        <div className="fp-sidebar-header">
          <BrandLogo tone="light" showTagline />
          <button
            type="button"
            className="fp-icon-btn"
            style={{ color: '#cbd5e1' }}
            onClick={onCloseMobile}
            aria-label="Fermer le menu"
          >
            <X size={19} />
          </button>
        </div>

        <SidebarNavContent collapsed={false} onNavigate={onCloseMobile} />

        <div className="fp-sidebar-footer">
          <div className="fp-privacy-chip">
            <ShieldCheck size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>Architecture local-first · Maroc</span>
          </div>
        </div>
      </aside>
    </>
  );
}
