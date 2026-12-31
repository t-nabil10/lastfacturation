import { Menu } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { MOBILE_PRIMARY_KEYS, getNavigationItem } from '../../config/navigation';
import { canAccessModule } from '../../config/roles';

export function MobileBottomNav({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { session } = useAuth();
  const role = session?.role ?? 'vendor';

  const items = MOBILE_PRIMARY_KEYS.filter((key) => canAccessModule(role, key)).map((key) =>
    getNavigationItem(key)
  );

  return (
    <nav className="fp-mobile-bottom-nav" aria-label="Navigation mobile rapide">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.key}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `fp-bottom-nav-item${isActive ? ' is-active' : ''}`
            }
          >
            <Icon size={19} strokeWidth={1.85} aria-hidden="true" />
            <span>{item.key === 'dashboard' ? 'Accueil' : item.label}</span>
          </NavLink>
        );
      })}
      <button type="button" className="fp-bottom-nav-item" onClick={onOpenMenu}>
        <Menu size={19} strokeWidth={1.85} aria-hidden="true" />
        <span>Plus</span>
      </button>
    </nav>
  );
}
