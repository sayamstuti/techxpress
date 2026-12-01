# DischargeFlow AI (TX-HSM-03)

**Patient Discharge Bottleneck Analyzer & Multi-Department Clearance Workflow Automator**

DischargeFlow AI is a full-stack hospital discharge orchestration platform built with **Django 5**, **Django REST Framework**, **SimpleJWT**, **Django Channels**, **Celery**, **PostgreSQL**, **Redis**, **React 19 + TypeScript + Vite**, **Tailwind CSS**, and **Scikit-learn / XGBoost / SHAP / PM4Py**.

## Key Capabilities
- **10-Step Transaction-Safe Discharge Workflow Engine**: Doctor medical-ready authorization (`select_for_update()` + `transaction.atomic()`), automatic creation of parallel clearances (Billing, Pharmacy, Nursing, Transport), self-claim queues (`/api/v1/clearances/{id}/claim/`), overdue escalation (`/api/v1/clearances/bulk-escalate/`), physician clinical holds, chronological case timelines (`/api/v1/discharges/{id}/timeline/`), physical departure gating, and post-departure bed release.
- **Strict Clinical Safety Rule**: Automated workflows, admin actions, and AI risk scores **never** override an active physician clinical hold or bypass medical-ready authorization.
- **Role-Based Access Control (8 Roles)** + **Hospital-Level Data Isolation**: Enforced in backend DRF permissions and querysets (`SUPER_ADMIN`, `HOSPITAL_ADMIN`, `DOCTOR`, `BILLING_STAFF`, `PHARMACIST`, `NURSE`, `TRANSPORT_STAFF`, `AUDITOR`).
- **3D Glassmorphic Command & Digital Twin UI**: Interactive 3D Ward & Bed Floor Map, 3D Orb Pipeline Tracker, Shift Operational Readiness Briefing modal (`/api/v1/analytics/shift-handoff/`), and Framer Motion `Glass3DHero` telemetry surfaces across all 20 clinical & operational modules.
- **Explainable AI, Batch Triage & What-If Simulation**: Time-aware 80/20 split ML pipeline comparing Logistic/Ridge baselines vs Random Forest vs XGBoost, SHAP feature attributions (`/api/ai/predict-delay/`), bottleneck ranking (`/api/ai/bottlenecks/`), completion estimates (`/api/ai/estimated-completion/`), recommendations (`/api/ai/recommendations/`), hospital-wide Batch AI Triage (`/api/ai/batch-triage/`), What-If Capacity Simulator (`/api/ai/simulate/`), and PM4Py/DFG process mining.
- **Real-Time Synchronization & Reporting**: Django Channels WebSockets (`/ws/hospital-updates/`), Celery SLA reminders, immutable HIPAA audit logs, CSV discharge reports, and ReportLab executive PDF exports.

## Project Structure
```
DischargeFlow-AI/
  frontend/       # React 19 + TypeScript + Vite + Tailwind + TanStack Query + Zustand
  backend/        # Django 5 + DRF + Channels + Celery modular apps
  ml/             # Dataset schema, chronological training, joblib models, evaluation metrics
  tests/          # Pytest backend/integration tests + Playwright E2E tests
  docker/         # Dockerfiles + Nginx reverse proxy config
  docs/           # Architecture & database ERD documentation
  docker-compose.yml
  .env.example
```

## Local Development Setup

### 1. Backend
```bash
cd DischargeFlow-AI/backend
pip install -r requirements/dev.txt
python manage.py migrate
python manage.py seed_demo_data
python manage.py runserver
# Or with ASGI WebSockets:
daphne -b 0.0.0.0 -p 8000 config.asgi:application
```

### 2. Frontend
```bash
cd DischargeFlow-AI/frontend
npm install
npm run dev
```
Open `http://localhost:5173` and sign in with any synthetic demo account (password: `DischargeFlow#2026`):
- `doctor@dischargeflow.ai` (Doctor)
- `admin@dischargeflow.ai` (Hospital Admin)
- `billing@dischargeflow.ai` (Billing Staff)
- `pharmacy@dischargeflow.ai` (Pharmacist)
- `nurse@dischargeflow.ai` (Nurse)
- `transport@dischargeflow.ai` (Transport Staff)
- `auditor@dischargeflow.ai` (Auditor)
- `superadmin@dischargeflow.ai` (Super Admin)

### 3. Running Tests
```bash
# Backend Pytest
cd DischargeFlow-AI/backend
pytest -v

# Frontend Build Check
cd DischargeFlow-AI/frontend
npm run build

# End-to-End Playwright
cd DischargeFlow-AI/frontend
npx playwright test
```

## Production Deployment (Docker Compose)
```bash
cp .env.example .env
# Edit .env with production secrets, ALLOWED_HOSTS, and CORS_ALLOWED_ORIGINS
docker compose up --build -d
```
Services started:
- `postgres` (PostgreSQL 16 with persistent volume)
- `redis` (Redis 7 for Channels + Celery broker/backend)
- `backend` (Daphne ASGI server with automated migrations & healthcheck at `/api/v1/health/`)
- `celery_worker` & `celery_beat` (SLA reminders, overdue detection, dashboard metric broadcasts)
- `frontend` (Nginx serving compiled React SPA + reverse-proxying `/api/` and `/ws/`)

## Verified AI Benchmarks (Chronological 80/20 Split — 1,800 Rows)
- **Delay Risk Classifier (`xgboost_clf`)**: ROC-AUC `0.8549`, F1 `0.7355`, Precision `0.7451`, Recall `0.7261` (vs `dummy_majority_baseline` ROC-AUC `0.50`, `logistic_baseline` `0.8240`, `random_forest_clf` `0.8333`).
- **Clearance Duration Regressor (`xgboost_reg`)**: MAE `7.343 min`, RMSE `9.265 min`, R² `0.6301` (vs `dummy_mean_baseline` MAE `12.28`, `ridge_baseline` MAE `8.917`, `random_forest_reg` MAE `7.841`).

## Key API & AI Endpoints
- `POST /api/ai/predict-delay/`, `GET /api/ai/bottlenecks/`, `GET /api/ai/estimated-completion/`, `GET /api/ai/recommendations/`, `GET|POST /api/ai/model-performance/`, `POST /api/ai/simulate/`, `POST /api/ai/batch-triage/`
- `GET /api/v1/analytics/dashboard/`, `GET /api/v1/analytics/shift-handoff/`, `GET /api/v1/analytics/leaderboard/`
- `POST /api/v1/clearances/{id}/claim/`, `POST /api/v1/clearances/bulk-escalate/`, `GET /api/v1/discharges/{id}/timeline/`
