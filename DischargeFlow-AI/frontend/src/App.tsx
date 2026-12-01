import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "@/store/authStore";
import { AppLayout } from "@/layouts/AppLayout";
import { LoginPage } from "@/pages/LoginPage";
import { LandingShowcasePage } from "@/pages/LandingShowcasePage";
import { DashboardPage } from "@/pages/DashboardPage";
import { PatientsPage } from "@/pages/PatientsPage";
import { PatientRegisterPage } from "@/pages/PatientRegisterPage";
import { PatientProfilePage } from "@/pages/PatientProfilePage";
import { AdmissionsPage } from "@/pages/AdmissionsPage";
import { DischargesPage } from "@/pages/DischargesPage";
import { DischargeTrackerPage } from "@/pages/DischargeTrackerPage";
import { DepartmentsPage } from "@/pages/DepartmentsPage";
import { BillingClearancePage } from "@/pages/BillingClearancePage";
import { PharmacyClearancePage } from "@/pages/PharmacyClearancePage";
import { NursingClearancePage } from "@/pages/NursingClearancePage";
import { TransportPage } from "@/pages/TransportPage";
import { BedsPage } from "@/pages/BedsPage";
import { AIAnalyticsPage } from "@/pages/AIAnalyticsPage";
import { NotificationsPage } from "@/pages/NotificationsPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { AuditLogsPage } from "@/pages/AuditLogsPage";
import { UsersRolesPage } from "@/pages/UsersRolesPage";
import { SettingsPage } from "@/pages/SettingsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10000,
      retry: 1,
    },
  },
});

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  if (!accessToken) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/welcome" element={<LandingShowcasePage />} />
          <Route path="/login" element={<LoginPage initialMode="login" />} />
          <Route path="/register" element={<LoginPage initialMode="register" />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="patients" element={<PatientsPage />} />
            <Route path="patients/register" element={<PatientRegisterPage />} />
            <Route path="patients/:id" element={<PatientProfilePage />} />
            <Route path="admissions" element={<AdmissionsPage />} />
            <Route path="discharges" element={<DischargesPage />} />
            <Route path="discharges/:id" element={<DischargeTrackerPage />} />
            <Route path="departments" element={<DepartmentsPage />} />
            <Route path="clearances/billing" element={<BillingClearancePage />} />
            <Route path="clearances/pharmacy" element={<PharmacyClearancePage />} />
            <Route path="clearances/nursing" element={<NursingClearancePage />} />
            <Route path="clearances/transport" element={<TransportPage />} />
            <Route path="beds" element={<BedsPage />} />
            <Route path="ai-analytics" element={<AIAnalyticsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="audit-logs" element={<AuditLogsPage />} />
            <Route path="users" element={<UsersRolesPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
