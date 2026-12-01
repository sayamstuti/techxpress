export type RoleName =
  | "SUPER_ADMIN"
  | "HOSPITAL_ADMIN"
  | "DOCTOR"
  | "BILLING_STAFF"
  | "PHARMACIST"
  | "NURSE"
  | "TRANSPORT_STAFF"
  | "AUDITOR";

export interface User {
  id: string;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  phone: string;
  employee_id: string;
  role: string | null;
  role_name: RoleName;
  role_display: string;
  hospital: string | null;
  hospital_name: string | null;
  department: string | null;
  department_name: string | null;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface Role {
  id: string;
  name: RoleName;
  display_name: string;
  description: string;
  permissions_matrix: Record<string, string[]>;
}

export interface Hospital {
  id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  email: string;
  timezone: string;
  is_active: boolean;
  ward_count?: number;
}

export interface Ward {
  id: string;
  hospital: string;
  hospital_name: string;
  name: string;
  code: string;
  floor: string;
  ward_type: string;
  capacity: number;
  is_active: boolean;
}

export interface Department {
  id: string;
  hospital: string;
  hospital_name: string;
  name: string;
  code: string;
  department_type: string;
  head: string | null;
  head_name: string | null;
  default_sla_minutes: number;
  is_active: boolean;
}

export interface Patient {
  id: string;
  hospital: string;
  hospital_name: string;
  mrn: string;
  first_name: string;
  last_name: string;
  full_name: string;
  date_of_birth: string;
  gender: "M" | "F" | "O";
  blood_group: string;
  phone: string;
  email: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  insurance_provider: string;
  insurance_policy_number: string;
  allergies: string;
  chronic_conditions: string;
  active_admission_id: string | null;
  created_at: string;
}

export interface Bed {
  id: string;
  hospital: string;
  ward: string;
  ward_name: string;
  ward_type: string;
  bed_number: string;
  bed_type: string;
  status: "AVAILABLE" | "OCCUPIED" | "RESERVED" | "CLEANING" | "MAINTENANCE";
  is_active: boolean;
  last_cleaned_at: string | null;
  current_patient: {
    admission_id: string;
    admission_number?: string;
    patient_id: string;
    name: string;
    mrn: string;
    admission_status: string;
    diagnosis?: string;
    acuity_level?: string;
    attending_doctor?: string | null;
    discharge_case_id?: string | null;
    discharge_status?: string | null;
    clinical_hold?: boolean;
    ai_risk_score?: number | null;
    ai_estimated_minutes?: number | null;
    completion_progress?: number;
    clearances?: Array<{ task_type: string; status: string }>;
  } | null;
}

export interface Admission {
  id: string;
  hospital: string;
  patient: string;
  patient_name: string;
  patient_mrn: string;
  ward: string;
  ward_name: string;
  bed: string | null;
  bed_number: string | null;
  attending_doctor: string;
  attending_doctor_name: string;
  admitting_department: string | null;
  department_name: string | null;
  admission_number: string;
  admission_type: string;
  diagnosis: string;
  clinical_notes: string;
  acuity_level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "ADMITTED" | "MEDICAL_READY" | "DISCHARGE_IN_PROGRESS" | "DISCHARGED" | "CANCELLED";
  admitted_at: string;
  expected_discharge_at: string | null;
  actual_discharge_at: string | null;
  discharge_case_id: string | null;
}

export interface ClearanceTask {
  id: string;
  hospital: string;
  discharge_case: string;
  case_number?: string;
  patient_name?: string;
  patient_mrn?: string;
  ward_name?: string;
  bed_number?: string;
  clinical_hold?: boolean;
  department: string;
  department_name: string;
  task_type: "BILLING" | "PHARMACY" | "NURSING" | "TRANSPORT";
  assigned_to: string | null;
  assigned_to_name: string | null;
  status: "PENDING" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "OVERDUE" | "CANCELLED";
  is_mandatory: boolean;
  sla_minutes: number;
  due_at: string;
  started_at: string | null;
  completed_at: string | null;
  delay_reason: string;
  notes: string;
  escalation_level: number;
  is_overdue: boolean;
  created_at: string;
}

export interface DischargeCase {
  id: string;
  hospital: string;
  admission: string;
  admission_number: string;
  patient_id: string;
  patient_name: string;
  patient_mrn: string;
  ward_name: string;
  bed_id: string | null;
  bed_number: string | null;
  bed_status: string | null;
  case_number: string;
  authorized_by_doctor: string;
  authorized_by_doctor_name: string;
  medical_ready_at: string;
  discharge_destination: string;
  discharge_summary_notes: string;
  clinical_hold: boolean;
  clinical_hold_reason: string;
  clinical_hold_by_name: string | null;
  clinical_hold_at: string | null;
  status:
    | "INITIATED"
    | "CLEARANCE_IN_PROGRESS"
    | "CLINICAL_HOLD"
    | "READY_FOR_DEPARTURE"
    | "DEPARTED"
    | "COMPLETED"
    | "CANCELLED";
  ready_for_departure_at: string | null;
  departed_at: string | null;
  departure_confirmed_by_name: string | null;
  bed_released_at: string | null;
  target_completion_at: string | null;
  ai_risk_score: number | null;
  ai_estimated_minutes: number | null;
  completion_progress: number;
  clearance_tasks: ClearanceTask[];
  clinical_decisions: Array<{
    id: string;
    decision_type: string;
    doctor_name: string;
    notes: string;
    created_at: string;
  }>;
}

export interface BillingRecord {
  id: string;
  clearance_task: string;
  discharge_case_id: string;
  case_number: string;
  patient_name: string;
  patient_mrn: string;
  task_status: string;
  due_at: string;
  invoice_number: string;
  total_amount: string;
  insurance_covered: string;
  patient_payable: string;
  paid_amount: string;
  payment_status: "PENDING" | "PARTIAL" | "INSURANCE_PENDING" | "CLEARED" | "WAIVED";
  cleared_by_name: string | null;
  cleared_at: string | null;
  notes: string;
}

export interface PharmacyRecord {
  id: string;
  clearance_task: string;
  discharge_case_id: string;
  case_number: string;
  patient_name: string;
  patient_mrn: string;
  task_status: string;
  due_at: string;
  medications_reconciled: boolean;
  discharge_meds_dispensed: boolean;
  patient_counseled: boolean;
  prescription_count: number;
  medication_list: Array<{ name: string; dosage: string; frequency: string }>;
  reconciliation_notes: string;
  verified_by_name: string | null;
  verified_at: string | null;
}

export interface NursingRecord {
  id: string;
  clearance_task: string;
  discharge_case_id: string;
  case_number: string;
  patient_name: string;
  patient_mrn: string;
  ward_name: string;
  bed_number: string | null;
  task_status: string;
  due_at: string;
  iv_lines_removed: boolean;
  vitals_stable: boolean;
  discharge_instructions_given: boolean;
  belongings_returned: boolean;
  wound_care_reviewed: boolean;
  final_vitals: Record<string, string>;
  handover_notes: string;
  prepared_by_name: string | null;
  prepared_at: string | null;
}

export interface TransportRequest {
  id: string;
  clearance_task: string;
  discharge_case_id: string;
  case_number: string;
  patient_name: string;
  patient_mrn: string;
  task_status: string;
  due_at: string;
  transport_mode: "WHEELCHAIR" | "STRETCHER" | "AMBULANCE" | "AMBULATORY";
  pickup_location: string;
  destination: string;
  assigned_escort: string | null;
  assigned_escort_name: string | null;
  status: "REQUESTED" | "DISPATCHED" | "IN_TRANSIT" | "ARRIVED_EXIT" | "COMPLETED" | "CANCELLED";
  dispatched_at: string | null;
  completed_at: string | null;
  notes: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  notification_type: string;
  severity: "INFO" | "WARNING" | "CRITICAL" | "SUCCESS";
  is_read: boolean;
  read_at: string | null;
  related_model: string;
  related_id: string | null;
  created_at: string;
}

export interface AIRecommendation {
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  department: string;
  title: string;
  action: string;
  route: string;
}

export interface CompletionEstimate {
  discharge_case_id: string;
  case_number: string;
  patient_name: string;
  status: string;
  clinical_hold: boolean;
  predicted_total_minutes: number;
  estimated_remaining_minutes: number;
  predicted_completion_at: string;
  actual_completion_at: string | null;
  actual_duration_minutes: number | null;
  completed_task_count: number;
  pending_task_count: number;
  pending_departments: Array<{
    task_type: string;
    status: string;
    due_at: string;
    delay_reason: string;
  }>;
  is_completed: boolean;
}

export interface PredictionRecord {
  id: string;
  discharge_case: string;
  case_number: string;
  patient_name: string;
  model_version_tag: string | null;
  delay_probability: number;
  predicted_delay_minutes: number;
  risk_level: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  estimated_clearance_minutes: number;
  estimated_remaining_minutes: number;
  predicted_completion_at: string | null;
  confidence_score: number;
  uncertainty_minutes: number;
  predicted_bottleneck_department: string;
  shap_explanations: Array<{
    feature: string;
    value: number;
    shap_value: number;
    impact: string;
  }>;
  recommended_actions: AIRecommendation[];
  pending_clearances_snapshot: {
    completed_count?: number;
    pending_count?: number;
    pending_departments?: Array<{
      task_type: string;
      status: string;
      due_at: string;
      delay_reason: string;
    }>;
  };
  disclaimer: string;
  created_at: string;
}

export interface DashboardMetrics {
  kpis: {
    total_admitted_patients: number;
    medically_ready_patients: number;
    pending_discharge_cases: number;
    completed_discharges: number;
    available_beds: number;
    occupied_beds: number;
    total_beds: number;
    bed_occupancy_rate: number;
    delayed_discharge_cases: number;
    avg_discharge_processing_minutes: number;
  };
  department_clearance_status: Array<{
    task_type: string;
    label: string;
    total: number;
    pending: number;
    in_progress: number;
    on_hold: number;
    overdue: number;
    completed: number;
    avg_minutes: number;
    sla_compliance_pct: number;
  }>;
  discharge_trend: Array<{ date: string; initiated: number; completed: number }>;
  ward_occupancy: Array<{
    id: string;
    name: string;
    code: string;
    ward_type: string;
    total_beds: number;
    occupied: number;
    available: number;
    occupancy_pct: number;
  }>;
  activity_feed: Array<{
    id: string;
    action: string;
    resource_type: string;
    description: string;
    actor_email: string;
    actor_role: string;
    created_at: string;
  }>;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
