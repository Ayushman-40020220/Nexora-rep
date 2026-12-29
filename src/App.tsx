import { StoreProvider, useStore } from './context/StoreContext';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CrmPage } from './pages/CrmPage';
import { SalesPage } from './pages/SalesPage';
import { InventoryPage } from './pages/InventoryPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { TeamPage } from './pages/TeamPage';
import { SettingsPage } from './pages/SettingsPage';

function WorkspaceRouter() {
  const { activeSection } = useStore();

  switch (activeSection) {
    case 'dashboard':
      return <DashboardPage />;
    case 'analytics':
      return <AnalyticsPage />;
    case 'crm':
      return <CrmPage />;
    case 'sales':
      return <SalesPage />;
    case 'inventory':
      return <InventoryPage />;
    case 'invoices':
      return <InvoicesPage />;
    case 'team':
      return <TeamPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <DashboardPage />;
  }
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell>
        <WorkspaceRouter />
      </AppShell>
    </StoreProvider>
  );
}
