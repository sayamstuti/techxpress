# DischargeFlow AI — System Architecture & Database Design

## 1. Overview
DischargeFlow AI (`TX-HSM-03`) is a multi-tenant (hospital-isolated), role-secured hospital discharge bottleneck analyzer and multi-department clearance workflow automator built with Django 5, DRF, Channels, Celery, PostgreSQL, Redis, React + TypeScript, and Scikit-learn/XGBoost/SHAP/PM4Py.

## 2. Core Principles
1. **Single Source of Truth**: `DischargeCase` links `OneToOneField` to `Admission`, which links to `Patient` and `Bed`. Patient/bed attributes are never duplicated across clearance tables.
2. **Clinical Authority Supremacy**: Automated clearance workflows, AI risk predictions, and admin actions **cannot** override an active `clinical_hold` or bypass physician medical-ready authorization.
3. **Concurrency Safety**: All state transitions (medical-ready creation, task updates, departure confirmation, bed release) run inside `transaction.atomic()` with `select_for_update()`.
4. **Hospital-Level Isolation**: Every clinical/operational entity carries a `hospital_id` foreign key and queries are scoped by the authenticated user's hospital (unless `SUPER_ADMIN` explicitly selects a hospital context).

## 3. Entity-Relationship Diagram

```mermaid
erDiagram
    Hospital ||--o{ Ward : contains
    Hospital ||--o{ Department : has
    Hospital ||--o{ User : employs
    Hospital ||--o{ Patient : registers
    Role ||--o{ User : assigned_to
    Ward ||--o{ Bed : contains
    Patient ||--o{ Admission : has
    Bed ||--o{ Admission : occupies
    Admission ||--o| DischargeCase : initiates
    DischargeCase ||--o{ ClearanceTask : spawns
    Department ||--o{ ClearanceTask : owns
    ClearanceTask ||--o| BillingRecord : details
    ClearanceTask ||--o| PharmacyRecord : details
    ClearanceTask ||--o| NursingRecord : details
    ClearanceTask ||--o| TransportRequest : details
    DischargeCase ||--o{ PredictionRecord : evaluated_by
    User ||--o{ Notification : receives
    User ||--o{ AuditLog : performs
```

## 4. Discharge State Machine
1. `Admission.status`: `ADMITTED` -> `MEDICAL_READY` -> `DISCHARGE_IN_PROGRESS` -> `DISCHARGED`
2. `DischargeCase.status`:
   - `INITIATED` -> `CLEARANCE_IN_PROGRESS` (auto-spawns Billing, Pharmacy, Nursing, Transport tasks)
   - `CLINICAL_HOLD` (if physician places a clinical hold; blocks departure)
   - `READY_FOR_DEPARTURE` (all mandatory tasks `COMPLETED` AND `clinical_hold == False`)
   - `DEPARTED` -> `COMPLETED` (physical departure confirmed -> bed transitioned to `CLEANING` or `AVAILABLE`)
3. `Bed.status`: `AVAILABLE` -> `OCCUPIED` -> `CLEANING` -> `AVAILABLE` (never released before `departed_at` is confirmed).
