import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ProtectedRoute, RoleGuard } from '../components/layout/RouteGuards';
import { DashboardPage } from '../pages/DashboardPage';
import { ClientsArticlesPage } from '../pages/ClientsArticlesPage';
import { LoginPage } from '../pages/LoginPage';
import { ModulePlaceholderPage } from '../pages/ModulePlaceholderPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { SettingsPage } from '../pages/SettingsPage';

export function AppRouter() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/connexion" element={<LoginPage />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />

          <Route
            path="clients"
            element={
              <RoleGuard moduleKey="clients">
                <ClientsArticlesPage key="clients" kind="clients" />
              </RoleGuard>
            }
          />
          <Route
            path="articles"
            element={
              <RoleGuard moduleKey="items">
                <ClientsArticlesPage key="articles" kind="articles" />
              </RoleGuard>
            }
          />
          <Route
            path="factures"
            element={
              <RoleGuard moduleKey="invoices">
                <ModulePlaceholderPage moduleKey="invoices" />
              </RoleGuard>
            }
          />
          <Route
            path="devis"
            element={
              <RoleGuard moduleKey="quotes">
                <ModulePlaceholderPage moduleKey="quotes" />
              </RoleGuard>
            }
          />
          <Route
            path="bons-de-livraison"
            element={
              <RoleGuard moduleKey="deliveryNotes">
                <ModulePlaceholderPage moduleKey="deliveryNotes" />
              </RoleGuard>
            }
          />
          <Route
            path="avoirs"
            element={
              <RoleGuard moduleKey="creditNotes">
                <ModulePlaceholderPage moduleKey="creditNotes" />
              </RoleGuard>
            }
          />
          <Route
            path="vendeurs"
            element={
              <RoleGuard moduleKey="vendors">
                <ModulePlaceholderPage moduleKey="vendors" />
              </RoleGuard>
            }
          />
          <Route
            path="statistiques"
            element={
              <RoleGuard moduleKey="statistics">
                <ModulePlaceholderPage moduleKey="statistics" />
              </RoleGuard>
            }
          />
          <Route
            path="parametres"
            element={
              <RoleGuard moduleKey="settings">
                <SettingsPage />
              </RoleGuard>
            }
          />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
