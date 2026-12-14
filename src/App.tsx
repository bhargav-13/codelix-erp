import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { BlackModeProvider, useBlackMode } from './contexts/BlackModeContext';
import { SettingsProvider } from './app/settings';
import { BrandLoader } from './app/brand';
import { Intro } from './app/Intro';
import AppShell from './app/AppShell';
import StoreGate from './app/StoreGate';
import Login from './app/pages/Login';
import Settings from './app/pages/Settings';
import Dashboard from './app/pages/Dashboard';
import Parties from './app/pages/Parties';
import Users from './app/pages/Users';
import Orders from './app/pages/sales/Orders';
import Invoices from './app/pages/sales/Invoices';
import Payments from './app/pages/sales/Payments';
import Stock from './app/pages/inventory/Stock';
import RawMaterials from './app/pages/inventory/RawMaterials';
import { Categories, Products } from './app/pages/inventory/NameList';
import Purchase from './app/pages/inventory/Purchase';
import Rejection from './app/pages/inventory/Rejection';
import Subcontracting from './app/pages/production/Subcontracting';
import Subcontractors from './app/pages/production/Subcontractors';
import JobRejection from './app/pages/production/JobRejection';
import Chrome from './app/pages/production/Chrome';
import Casting from './app/pages/production/Casting';
import Forging from './app/pages/production/Forging';
import Scrap from './app/pages/production/Scrap';
import Cashflow from './app/pages/accounts/Cashflow';
import CRM from './app/pages/CRM';
import Gres from './app/pages/ishita/Gres';
import Plating from './app/pages/ishita/Plating';
import Packing from './app/pages/ishita/Packing';
import ClientPortal from './app/pages/ishita/ClientPortal';
import Bills from './app/pages/ishita/Bills';
import ExportInvoices from './app/pages/ishita/ExportInvoices';
import ClientPricing from './app/pages/ishita/ClientPricing';
import ItemMaster from './app/pages/ishita/ItemMaster';
import Employees from './app/pages/hr/Employees';
import AttendancePage from './app/pages/hr/Attendance';
import Kiosk from './app/pages/hr/Kiosk';
import Units from './app/pages/hr/Units';
import PunchApp from './app/punch/PunchApp';
import { isAttendanceOnly } from './lib/auth';
import Leave from './app/pages/hr/Leave';
import Payroll from './app/pages/hr/Payroll';
import './styles/dark-theme.css';
import ProductCatalogPage from './pages/ProductCatalogPage';
import './App.css';

const PrivateRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const { isBlackMode } = useBlackMode();

  if (isLoading) {
    return (
      <div className="app-root grid h-screen place-items-center">
        <BrandLoader size={72} />
      </div>
    );
  }

  if (!isAuthenticated && !isBlackMode) return <Navigate to="/login" replace />;
  // The attendance login opens the attendance app and nothing else.
  if (isAttendanceOnly()) return <Navigate to="/punch" replace />;
  return children;
};

function App() {
  return (
    <SettingsProvider>
    <BlackModeProvider>
    <AuthProvider>
      <Intro />
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/catalog" element={<ProductCatalogPage />} />
          {/* The gate device's attendance-only app: its own sign-in, never the ERP's screens. */}
          <Route path="/punch" element={<PunchApp />} />

          <Route
            path="/"
            element={
              <PrivateRoute>
                <StoreGate>
                  <AppShell />
                </StoreGate>
              </PrivateRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="parties" element={<Parties />} />
            <Route path="hr/employees" element={<Employees />} />
            <Route path="hr/attendance" element={<AttendancePage />} />
            <Route path="hr/kiosk" element={<Kiosk />} />
            <Route path="hr/units" element={<Units />} />
            <Route path="hr/leave" element={<Leave />} />
            <Route path="hr/payroll" element={<Payroll />} />
            <Route path="crm" element={<CRM />} />
            <Route path="job-work" element={<Navigate to="/subcontracting" replace />} />
            <Route path="gres" element={<Gres />} />
            <Route path="plating" element={<Navigate to="/outside-job-work" replace />} />
            <Route path="in-house-plating" element={<Plating key="in" scope="INHOUSE" />} />
            <Route path="outside-job-work" element={<Plating key="out" scope="OUTSIDE" />} />
            <Route path="outside-gres" element={<Plating key="gres" scope="GRES" />} />
            <Route path="bills/purchase" element={<Bills kind="PURCHASE" />} />
            <Route path="bills/sales" element={<Bills kind="SALES" />} />
            <Route path="export-invoices" element={<ExportInvoices />} />
            <Route path="client-management" element={<ClientPricing />} />
            <Route path="item-master" element={<ItemMaster />} />
            <Route path="packing" element={<Packing />} />
            <Route path="client-portal" element={<ClientPortal />} />
            <Route path="stock" element={<Stock />} />
            <Route path="inventory/ground-floor" element={<Navigate to="/stock?unit=1" replace />} />
            <Route path="inventory/first-floor" element={<Navigate to="/stock?unit=2" replace />} />
            <Route path="raw-materials" element={<RawMaterials />} />
            <Route path="inventory/raw-materials" element={<Navigate to="/raw-materials" replace />} />
            <Route path="products" element={<Products />} />
            <Route path="item-master/products" element={<Navigate to="/products" replace />} />
            <Route path="categories" element={<Categories />} />
            <Route path="item-master/categories" element={<Navigate to="/categories" replace />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/ground-floor" element={<Navigate to="/orders?unit=1" replace />} />
            <Route path="orders/first-floor" element={<Navigate to="/orders?unit=2" replace />} />
            <Route path="subcontracting" element={<Subcontracting />} />
            <Route path="subcontractor" element={<Subcontractors />} />
            <Route path="subcontracting/rejection" element={<JobRejection />} />
            <Route path="crome" element={<Chrome />} />
            <Route path="invoices" element={<Invoices />} />
            <Route path="invoices/ground-floor" element={<Navigate to="/invoices?unit=1" replace />} />
            <Route path="invoices/first-floor" element={<Navigate to="/invoices?unit=2" replace />} />
            <Route path="payments" element={<Payments />} />
            <Route path="payment-reminder/ground-floor" element={<Navigate to="/payments?unit=1" replace />} />
            <Route path="payment-reminder/first-floor" element={<Navigate to="/payments?unit=2" replace />} />
            <Route path="scrap" element={<Scrap />} />
            <Route path="scrap/kevin" element={<Navigate to="/scrap" replace />} />
            <Route path="scrap/jayesh" element={<Navigate to="/scrap" replace />} />
            <Route path="party-master" element={<Navigate to="/parties" replace />} />
            <Route path="casting" element={<Casting />} />
            <Route path="forging" element={<Forging />} />
            <Route path="purchase" element={<Purchase />} />
            <Route path="rejection" element={<Rejection />} />
            <Route path="cashflow" element={<Cashflow />} />
            <Route path="users" element={<Users />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
    </BlackModeProvider>
    </SettingsProvider>
  );
}

export default App;
