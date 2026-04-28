import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AppLayout } from './components/shell/AppLayout';
import { ThemeProvider } from './components/shell/ThemeProvider';
import { LanguageProvider } from './components/shell/LanguageProvider';
import { Dashboard } from './pages/Dashboard';
import { Admissions } from './pages/Admissions';
import { Appointments } from './pages/Appointments';
import { Consultations } from './pages/Consultations';
import { Prescriptions } from './pages/Prescriptions';
import { Sales } from './pages/Sales';
import { Pharmacie } from './pages/Pharmacie';
import { Deliveries } from './pages/Deliveries';
import { Billing } from './pages/Billing';
import { Payments } from './pages/Payments';
import { Patients } from './pages/Patients';
import { Users } from './pages/Users';
import { Acts } from './pages/Acts';
import { Medicaments } from './pages/Medicaments';
import { Suppliers } from './pages/Suppliers';
import { Purchases } from './pages/Purchases';
import { Stock } from './pages/Stock';
import { Reports } from './pages/Reports';
import { Audit } from './pages/Audit';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <ThemeProvider>
          <Toaster position="bottom-right" richColors />
          <Router>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/admissions" element={<Admissions />} />
                <Route path="/appointments" element={<Appointments />} />
                <Route path="/consultations" element={<Consultations />} />
                <Route path="/prescriptions" element={<Prescriptions />} />
                <Route path="/sales" element={<Sales />} />
                <Route path="/pharmacie" element={<Pharmacie />} />
                <Route path="/deliveries" element={<Deliveries />} />
                <Route path="/billing" element={<Billing />} />
                <Route path="/payments" element={<Payments />} />
                <Route path="/patients" element={<Patients />} />
                <Route path="/users" element={<Users />} />
                <Route path="/acts" element={<Acts />} />
                <Route path="/medicaments" element={<Medicaments />} />
                <Route path="/suppliers" element={<Suppliers />} />
                <Route path="/purchases" element={<Purchases />} />
                <Route path="/stock" element={<Stock />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/audit" element={<Audit />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<div className="rounded-xl border border-brand-border bg-brand-secondary p-8 text-center text-text-secondary">Module introuvable.</div>} />
              </Route>
            </Routes>
          </Router>
        </ThemeProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
