import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useSettings } from '../../app/providers/SettingsProvider';
import { env } from '../../config/env';
import { MobileBottomNav } from './MobileBottomNav';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell() {
  const { settings } = useSettings();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState<boolean>(
    () => settings.preferences.compactSidebarDefault
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return (
    <div className="fp-shell">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className={`fp-main${collapsed ? ' is-collapsed' : ''}`}>
        <Topbar onOpenMobileMenu={() => setMobileOpen(true)} />

        <main className="fp-content">
          <Outlet />
        </main>

        <footer className="fp-footer">
          <span>
            <strong>FacturationPro</strong> · Version {env.appVersion}
          </span>
          <span>
            Maroc · Devise {settings.currency.code} ({settings.currency.symbol}) · Architecture
            local-first
          </span>
        </footer>
      </div>

      <MobileBottomNav onOpenMenu={() => setMobileOpen(true)} />
    </div>
  );
}
