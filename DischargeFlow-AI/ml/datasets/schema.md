# DischargeFlow AI — Operational ML Dataset Schema

## Purpose
This dataset powers operational discharge delay-risk prediction and clearance completion-time estimation.
**Governance Rule**: Features are strictly captured at the moment a discharge case is initiated (`medical_ready_at`) to prevent data leakage. Predictions are operational estimates only and never authorize medical discharge.

## Feature Columns (Inputs)
| Column | Type | Description | Validation |
|---|---|---|---|
| `event_timestamp` | ISO-8601 datetime | Timestamp of medical-ready initiation (used for chronological split) | Non-null, monotonic sort |
| `hour_of_day` | int (0-23) | Hour of initiation | `0 <= x <= 23` |
| `day_of_week` | int (0-6) | Day of week (0=Mon, 6=Sun) | `0 <= x <= 6` |
| `is_weekend` | int (0/1) | Whether initiated on Sat/Sun | `{0, 1}` |
| `acuity_encoded` | int (0-3) | LOW=0, MEDIUM=1, HIGH=2, CRITICAL=3 | `0 <= x <= 3` |
| `admission_type_encoded` | int (0-3) | ELECTIVE=0, OBSERVATION=1, TRANSFER=2, EMERGENCY=3 | `0 <= x <= 3` |
| `destination_encoded` | int (0-4) | HOME=0, REHAB=1, SNF=2, TRANSFER=3, OTHER=4 | `0 <= x <= 4` |
| `ward_type_encoded` | int (0-3) | GENERAL=0, SURGICAL=1, STEP_DOWN=2, ICU=3 | `0 <= x <= 3` |
| `billing_pending_count` | int | Open Billing tasks at initiation | `>= 0` |
| `pharmacy_pending_count` | int | Open Pharmacy tasks at initiation | `>= 0` |
| `nursing_pending_count` | int | Open Nursing tasks at initiation | `>= 0` |
| `transport_pending_count` | int | Open Transport tasks at initiation | `>= 0` |
| `transport_available_escorts` | int | Active transport escorts on shift | `>= 1` |
| `hist_billing_avg_min` | float | Trailing 7-day hospital billing clearance average (min) | `> 0` |
| `hist_pharmacy_avg_min` | float | Trailing 7-day hospital pharmacy clearance average (min) | `> 0` |
| `hist_nursing_avg_min` | float | Trailing 7-day hospital nursing clearance average (min) | `> 0` |
| `hist_transport_avg_min` | float | Trailing 7-day hospital transport clearance average (min) | `> 0` |

## Target Columns
| Column | Type | Description |
|---|---|---|
| `total_clearance_minutes` | float | Elapsed minutes from medical-ready to all mandatory clearances completed |
| `is_delayed` | int (0/1) | `1` if `total_clearance_minutes > 90` (SLA breach), else `0` |
| `bottleneck_department` | str | Department with longest task duration (`BILLING`, `PHARMACY`, `NURSING`, `TRANSPORT`) |
