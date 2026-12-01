import { api } from "@/services/api";
import type {
  Admission,
  Bed,
  BillingRecord,
  ClearanceTask,
  DashboardMetrics,
  Department,
  DischargeCase,
  Hospital,
  NotificationItem,
  NursingRecord,
  PaginatedResponse,
  Patient,
  PharmacyRecord,
  PredictionRecord,
  Role,
  TransportRequest,
  User,
  Ward,
} from "@/types";

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ access: string; refresh: string; user: User }>("/auth/login/", { email, password }).then((r) => r.data),
  signupOptions: () =>
    api
      .get<{
        roles: Array<{ id: string; name: string; display_name: string; description: string }>;
        hospitals: Array<{ id: string; name: string; code: string; city: string }>;
        departments: Array<{ id: string; hospital_id: string; name: string; department_type: string }>;
      }>("/auth/signup-options/")
      .then((r) => r.data),
  register: (data: {
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    phone?: string;
    employee_id?: string;
    role: string;
    hospital: string;
    department?: string | null;
  }) => api.post<{ access: string; refresh: string; user: User }>("/auth/register/", data).then((r) => r.data),
  logout: (refresh: string | null) => api.post("/auth/logout/", { refresh }).then((r) => r.data),
  me: () => api.get<User>("/auth/me/").then((r) => r.data),
  updateMe: (data: Partial<User>) => api.patch<User>("/auth/me/", data).then((r) => r.data),
  changePassword: (old_password: string, new_password: string) =>
    api.post("/auth/change-password/", { old_password, new_password }).then((r) => r.data),
  roles: () => api.get<Role[]>("/auth/roles/").then((r) => r.data),
  users: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<User>>("/auth/users/", { params }).then((r) => r.data),
  createUser: (data: Record<string, unknown>) => api.post<User>("/auth/users/", data).then((r) => r.data),
  updateUser: (id: string, data: Record<string, unknown>) => api.patch<User>(`/auth/users/${id}/`, data).then((r) => r.data),
  deleteUser: (id: string) => api.delete(`/auth/users/${id}/`),
  staff: (params?: Record<string, string>) => api.get<User[]>("/auth/staff/", { params }).then((r) => r.data),
};

export const hospitalApi = {
  hospitals: () => api.get<PaginatedResponse<Hospital>>("/hospitals/").then((r) => r.data),
  createHospital: (data: Partial<Hospital>) => api.post<Hospital>("/hospitals/", data).then((r) => r.data),
  wards: (params?: Record<string, string>) => api.get<PaginatedResponse<Ward>>("/hospitals/wards/", { params }).then((r) => r.data),
  createWard: (data: Partial<Ward>) => api.post<Ward>("/hospitals/wards/", data).then((r) => r.data),
  departments: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<Department>>("/departments/", { params }).then((r) => r.data),
  updateDepartment: (id: string, data: Partial<Department>) =>
    api.patch<Department>(`/departments/${id}/`, data).then((r) => r.data),
};

export const patientApi = {
  list: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<Patient>>("/patients/", { params }).then((r) => r.data),
  get: (id: string) => api.get<Patient>(`/patients/${id}/`).then((r) => r.data),
  history: (id: string) =>
    api.get<{ patient: Patient; admissions: Array<Record<string, unknown>> }>(`/patients/${id}/history/`).then((r) => r.data),
  create: (data: Record<string, unknown>) => api.post<Patient>("/patients/", data).then((r) => r.data),
  update: (id: string, data: Record<string, unknown>) => api.patch<Patient>(`/patients/${id}/`, data).then((r) => r.data),
};

export const bedApi = {
  list: (params?: Record<string, string>) => api.get<PaginatedResponse<Bed>>("/beds/", { params }).then((r) => r.data),
  summary: () => api.get<Record<string, number>>("/beds/summary/").then((r) => r.data),
  create: (data: Record<string, unknown>) => api.post<Bed>("/beds/", data).then((r) => r.data),
  transitionStatus: (id: string, status: string) =>
    api.post<Bed>(`/beds/${id}/transition-status/`, { status }).then((r) => r.data),
};

export const admissionApi = {
  list: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<Admission>>("/admissions/", { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) => api.post<Admission>("/admissions/", data).then((r) => r.data),
  transferBed: (id: string, bed_id: string) =>
    api.post<Admission>(`/admissions/${id}/transfer-bed/`, { bed_id }).then((r) => r.data),
};

export const dischargeApi = {
  list: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<DischargeCase>>("/discharges/", { params }).then((r) => r.data),
  get: (id: string) => api.get<DischargeCase>(`/discharges/${id}/`).then((r) => r.data),
  initiate: (data: { admission_id: string; discharge_destination: string; discharge_summary_notes: string }) =>
    api.post<DischargeCase>("/discharges/initiate/", data).then((r) => r.data),
  placeHold: (id: string, reason: string) =>
    api.post<DischargeCase>(`/discharges/${id}/place-hold/`, { reason }).then((r) => r.data),
  releaseHold: (id: string, notes: string) =>
    api.post<DischargeCase>(`/discharges/${id}/release-hold/`, { notes }).then((r) => r.data),
  confirmDeparture: (id: string) =>
    api.post<DischargeCase>(`/discharges/${id}/confirm-departure/`).then((r) => r.data),
  releaseBed: (id: string, target_bed_status = "CLEANING") =>
    api.post<DischargeCase>(`/discharges/${id}/release-bed/`, { target_bed_status }).then((r) => r.data),
  timeline: (id: string) =>
    api
      .get<{
        case_number: string;
        events: Array<{
          id: string;
          timestamp: string;
          category: string;
          title: string;
          detail: string;
          actor: string;
          severity: string;
        }>;
      }>(`/discharges/${id}/timeline/`)
      .then((r) => r.data),
};

export const clearanceApi = {
  list: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<ClearanceTask>>("/clearances/", { params }).then((r) => r.data),
  updateStatus: (id: string, data: Record<string, unknown>) =>
    api.post<ClearanceTask>(`/clearances/${id}/update-status/`, data).then((r) => r.data),
  claim: (id: string) => api.post<ClearanceTask>(`/clearances/${id}/claim/`).then((r) => r.data),
  checkOverdue: () => api.post<{ flagged_overdue: number }>("/clearances/check-overdue/").then((r) => r.data),
  bulkEscalate: () => api.post<{ escalated_count: number; timestamp: string }>("/clearances/bulk-escalate/").then((r) => r.data),
  billingList: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<BillingRecord>>("/billing/", { params }).then((r) => r.data),
  updateBilling: (id: string, data: Record<string, unknown>) =>
    api.patch<BillingRecord>(`/billing/${id}/`, data).then((r) => r.data),
  clearBilling: (id: string, data?: Record<string, unknown>) =>
    api.post<BillingRecord>(`/billing/${id}/clear/`, data || {}).then((r) => r.data),
  pharmacyList: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<PharmacyRecord>>("/pharmacy/", { params }).then((r) => r.data),
  updatePharmacy: (id: string, data: Record<string, unknown>) =>
    api.patch<PharmacyRecord>(`/pharmacy/${id}/`, data).then((r) => r.data),
  clearPharmacy: (id: string, data?: Record<string, unknown>) =>
    api.post<PharmacyRecord>(`/pharmacy/${id}/clear/`, data || {}).then((r) => r.data),
  nursingList: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<NursingRecord>>("/nursing/", { params }).then((r) => r.data),
  updateNursing: (id: string, data: Record<string, unknown>) =>
    api.patch<NursingRecord>(`/nursing/${id}/`, data).then((r) => r.data),
  clearNursing: (id: string, data?: Record<string, unknown>) =>
    api.post<NursingRecord>(`/nursing/${id}/clear/`, data || {}).then((r) => r.data),
  transportList: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<TransportRequest>>("/transport/", { params }).then((r) => r.data),
  updateTransport: (id: string, data: Record<string, unknown>) =>
    api.patch<TransportRequest>(`/transport/${id}/`, data).then((r) => r.data),
  completeTransport: (id: string, data?: Record<string, unknown>) =>
    api.post<TransportRequest>(`/transport/${id}/complete/`, data || {}).then((r) => r.data),
};

export const analyticsApi = {
  dashboard: () => api.get<DashboardMetrics>("/analytics/dashboard/").then((r) => r.data),
  shiftHandoff: () => api.get<Record<string, any>>("/analytics/shift-handoff/").then((r) => r.data),
  leaderboard: () => api.get<Record<string, any>>("/analytics/leaderboard/").then((r) => r.data),
  aiOverview: () => api.get<Record<string, any>>("/ai/overview/").then((r) => r.data),
  bottlenecks: () => api.get<Record<string, any>>("/ai/bottlenecks/").then((r) => r.data),
  estimatedCompletion: (discharge_case_id?: string) =>
    api
      .get<Record<string, any>>("/ai/estimated-completion/", {
        params: discharge_case_id ? { discharge_case_id } : undefined,
      })
      .then((r) => r.data),
  recommendations: (discharge_case_id?: string) =>
    api
      .get<{ recommendations: Array<Record<string, any>>; disclaimer: string }>("/ai/recommendations/", {
        params: discharge_case_id ? { discharge_case_id } : undefined,
      })
      .then((r) => r.data),
  modelPerformance: () => api.get<Record<string, any>>("/ai/model-performance/").then((r) => r.data),
  predictDelay: (discharge_case_id: string) =>
    api.post<PredictionRecord>("/ai/predict-delay/", { discharge_case_id }).then((r) => r.data),
  predictCase: (discharge_case_id: string) =>
    api.post<PredictionRecord>("/ai/predict-delay/", { discharge_case_id }).then((r) => r.data),
  predictions: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<PredictionRecord>>("/ai/predictions/", { params }).then((r) => r.data),
  simulate: (params: {
    extra_transport_escorts: number;
    billing_speedup_pct: number;
    pharmacy_speedup_pct: number;
    surge_load_pct: number;
  }) => api.post<Record<string, any>>("/ai/simulate/", params).then((r) => r.data),
  batchTriage: () => api.post<Record<string, any>>("/ai/batch-triage/").then((r) => r.data),
  trainModels: () => api.post("/ai/model-performance/").then((r) => r.data),
};

export const notificationApi = {
  list: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<NotificationItem>>("/notifications/", { params }).then((r) => r.data),
  unreadCount: () => api.get<{ unread_count: number }>("/notifications/unread-count/").then((r) => r.data),
  markRead: (id: string) => api.post(`/notifications/${id}/mark-read/`).then((r) => r.data),
  markAllRead: () => api.post("/notifications/mark-all-read/").then((r) => r.data),
};

export const auditAndSettingsApi = {
  auditLogs: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<Record<string, any>>>("/audit/", { params }).then((r) => r.data),
  settings: () => api.get<PaginatedResponse<Record<string, any>>>("/settings/").then((r) => r.data),
  createSetting: (data: Record<string, unknown>) => api.post("/settings/", data).then((r) => r.data),
  updateSetting: (id: string, data: Record<string, unknown>) => api.patch(`/settings/${id}/`, data).then((r) => r.data),
  reportLogs: () => api.get<PaginatedResponse<Record<string, any>>>("/reports/logs/").then((r) => r.data),
  downloadCsv: () => api.get("/reports/export/discharges.csv", { responseType: "blob" }).then((r) => r.data),
  downloadPdf: () => api.get("/reports/export/executive.pdf", { responseType: "blob" }).then((r) => r.data),
};
