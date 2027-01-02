import { OrdersPage } from '../pages/OrdersPage';
import { SellersPage } from '../pages/SellersPage';
import { StatisticsPage } from '../pages/StatisticsPage';
import { ReceivablesPage } from '../pages/ReceivablesPage';
import { SuppliersPage } from '../pages/SuppliersPage';
import { TreasuryPage } from '../pages/TreasuryPage';
import { ExpensesPage } from '../pages/ExpensesPage';
import { DocumentsPage } from '../pages/DocumentsPage';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ProtectedRoute, RoleGuard } from '../components/layout/RouteGuards';
import { DashboardPage } from '../pages/DashboardPage';
import { ClientsArticlesPage } from '../pages/ClientsArticlesPage';
import { LoginPage } from '../pages/LoginPage';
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
                <DocumentsPage key="commerciale" kind="commerciale" />
              </RoleGuard>
            }
          />
          <Route
            path="devis"
            element={
              <RoleGuard moduleKey="quotes">
                <DocumentsPage key="devis" kind="devis" />
              </RoleGuard>
            }
          />
          <Route
            path="bons-de-livraison"
            element={
              <RoleGuard moduleKey="deliveryNotes">
                <DocumentsPage key="bl" kind="bl" />
              </RoleGuard>
            }
          />
          <Route
            path="fournisseurs"
            element={<RoleGuard moduleKey="suppliers"><SuppliersPage /></RoleGuard>}
          />
          <Route
            path="creances"
            element={<RoleGuard moduleKey="receivables"><ReceivablesPage /></RoleGuard>}
          />
          <Route
            path="tresorerie"
            element={<RoleGuard moduleKey="treasury"><TreasuryPage /></RoleGuard>}
          />
          <Route
            path="depenses"
            element={<RoleGuard moduleKey="expenses"><ExpensesPage /></RoleGuard>}
          />
          <Route
            path="avoirs"
            element={
              <RoleGuard moduleKey="creditNotes">
                <DocumentsPage key="avoir" kind="avoir" />
              </RoleGuard>
            }
          />
          <Route path="demandes" element={<RoleGuard moduleKey="orders"><OrdersPage /></RoleGuard>} />
          <Route
            path="vendeurs"
            element={
              <RoleGuard moduleKey="vendors">
                <SellersPage />
              </RoleGuard>
            }
          />
          <Route
            path="statistiques"
            element={
              <RoleGuard moduleKey="statistics">
                <StatisticsPage />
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
