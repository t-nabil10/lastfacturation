import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { canAccessModule } from '../../config/roles';
import type { ModuleKey } from '../../types';
import { UnauthorizedPage } from '../../pages/UnauthorizedPage';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/connexion" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

export function RoleGuard({
  moduleKey,
  children,
}: {
  moduleKey: ModuleKey;
  children: ReactNode;
}) {
  const { session } = useAuth();

  if (!session || !canAccessModule(session.role, moduleKey)) {
    return <UnauthorizedPage moduleKey={moduleKey} />;
  }

  return <>{children}</>;
}
