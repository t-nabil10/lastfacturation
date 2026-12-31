import { NotificationBadge } from '../NotificationBadge';
import { Bell, Check, ChevronDown, LogOut, Menu, Settings, Shield } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { NAVIGATION_ITEMS } from '../../config/navigation';
import { ROLE_DEFINITIONS, ROLE_LIST } from '../../config/roles';
import { getInitials } from '../../utils/format';
import { Badge } from '../ui/primitives';

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const { session, changeRole, signOut } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [openMenu, setOpenMenu] = useState<'notifications' | 'profile' | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (actionsRef.current && !actionsRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenMenu(null);
    }

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const currentItem = NAVIGATION_ITEMS.find((item) =>
    item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
  );
  const pageTitle = currentItem?.label ?? 'Espace FacturationPro';
  const roleInfo = session ? ROLE_DEFINITIONS[session.role] : ROLE_DEFINITIONS.admin;

  return (
    <header className="fp-topbar">
      <div className="fp-topbar-left">
        <button
          type="button"
          className="fp-mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Ouvrir le menu de navigation"
        >
          <Menu size={19} />
        </button>

        <div className="fp-breadcrumb" aria-label="Fil d’Ariane">
          <span className="fp-breadcrumb-prefix">FacturationPro</span>
          <span className="fp-breadcrumb-prefix" aria-hidden="true">/</span>
          <span className="fp-breadcrumb-current">{pageTitle}</span>
        </div>
      </div>

      <div className="fp-topbar-right" ref={actionsRef}>
        <Badge tone={roleInfo.badgeTone}>{roleInfo.shortLabel}</Badge>

        {/* Notifications Placeholder */}
        <div className="fp-dropdown-anchor">
          <button
            type="button"
            className={`fp-icon-btn${openMenu === 'notifications' ? ' is-active' : ''}`}
            onClick={() =>
              setOpenMenu((prev) => (prev === 'notifications' ? null : 'notifications'))
            }
            aria-label="Notifications"
            aria-expanded={openMenu === 'notifications'}
          >
            <Bell size={18} strokeWidth={1.9} />
            <span className="fp-notif-dot" aria-hidden="true" />
          </button>

          {openMenu === 'notifications' && (
            <div className="fp-dropdown-panel" style={{ width: 300 }}>
              <div className="fp-dropdown-header">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
                    Notifications
                  </span>
                  <Badge tone="neutral">À venir</Badge>
                </div>
              </div>
              <div style={{ padding: '14px 12px', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', lineHeight: 1.55 }}>
                Le centre de notifications (échéances de factures, rappels locaux et alertes
                de mise à jour) sera activé lors d’une phase ultérieure.
              </div>
            </div>
          )}
        </div>

        {session?.mode === 'authorized' && session.role === 'vendor' && <NotificationBadge />}
        <div className="fp-topbar-divider" aria-hidden="true" />

        {/* Profile Area */}
        <div className="fp-dropdown-anchor">
          <button
            type="button"
            className="fp-profile-trigger"
            onClick={() => setOpenMenu((prev) => (prev === 'profile' ? null : 'profile'))}
            aria-label="Menu utilisateur"
            aria-expanded={openMenu === 'profile'}
          >
            <span className="fp-avatar fp-avatar-sm" aria-hidden="true">
              {getInitials(session?.displayName ?? 'FacturationPro')}
            </span>
            <span className="fp-profile-meta">
              <span className="fp-profile-name">{session?.displayName ?? 'Utilisateur'}</span>
              <span className="fp-profile-role">
                {session?.workspaceName ?? 'Espace local'}
              </span>
            </span>
            <ChevronDown size={15} color="#64748b" aria-hidden="true" />
          </button>

          {openMenu === 'profile' && (
            <div className="fp-dropdown-panel" style={{ width: 268 }}>
              <div className="fp-dropdown-header">
                <p style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--color-navy-900)' }}>
                  {session?.displayName}
                </p>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: 2 }}>
                  Mode {session?.mode === 'demo' ? 'démonstration (local)' : 'autorisé'} · {roleInfo.label}
                </p>
              </div>

              <div style={{ padding: '4px 10px 6px', fontSize: '0.6875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)' }}>
                Tester un rôle (navigation)
              </div>
              {ROLE_LIST.map((roleOption) => {
                const selected = session?.role === roleOption.id;
                return (
                  <button
                    key={roleOption.id}
                    type="button"
                    className={`fp-dropdown-item${selected ? ' is-selected' : ''}`}
                    onClick={() => {
                      changeRole(roleOption.id);
                      setOpenMenu(null);
                      notify(`Vue basculée sur le rôle ${roleOption.label}.`, 'info');
                    }}
                  >
                    <Shield size={15} />
                    <span style={{ flex: 1 }}>{roleOption.label}</span>
                    {selected && <Check size={15} />}
                  </button>
                );
              })}

              <div className="fp-dropdown-sep" />

              {session?.role === 'admin' && (
                <button
                  type="button"
                  className="fp-dropdown-item"
                  onClick={() => {
                    setOpenMenu(null);
                    navigate('/parametres');
                  }}
                >
                  <Settings size={15} />
                  <span>Paramètres</span>
                </button>
              )}

              <button
                type="button"
                className="fp-dropdown-item is-danger"
                onClick={() => {
                  setOpenMenu(null);
                  signOut();
                  navigate('/connexion', { replace: true });
                }}
              >
                <LogOut size={15} />
                <span>Se déconnecter</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
