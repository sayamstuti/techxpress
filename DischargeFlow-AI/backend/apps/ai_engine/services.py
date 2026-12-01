import json
import sys
import threading
from collections import Counter
from datetime import timedelta
from pathlib import Path
from django.conf import settings
from django.db.models import Count, Q
from django.utils import timezone

from apps.accounts.models import User
from apps.ai_engine.models import MLModelVersion, PredictionRecord
from apps.beds.models import Bed
from apps.clearances.models import ClearanceTask
from apps.core.permissions import ROLE_HOSPITAL_ADMIN, ROLE_TRANSPORT_STAFF
from apps.discharges.models import DischargeCase
from apps.notifications.models import Notification

ACUITY_MAP = {"LOW": 0, "MEDIUM": 1, "HIGH": 2, "CRITICAL": 3}
ADM_TYPE_MAP = {"ELECTIVE": 0, "OBSERVATION": 1, "TRANSFER": 2, "EMERGENCY": 3}
DEST_MAP = {"HOME": 0, "REHAB": 1, "SNF": 2, "TRANSFER": 3, "AMA": 4, "OTHER": 4}
WARD_MAP = {"GENERAL": 0, "PEDIATRIC": 0, "MATERNITY": 0, "SURGICAL": 1, "STEP_DOWN": 2, "EMERGENCY": 2, "ICU": 3}

DISCLAIMER = "Operational estimate only. Does not authorize medical discharge."


class ModelManagementService:
    _cache: dict = {}
    _lock = threading.Lock()

    @staticmethod
    def _ensure_ml_path():
        root = str(settings.PROJECT_ROOT)
        if root not in sys.path:
            sys.path.insert(0, root)

    @classmethod
    def train_and_register_models(cls) -> dict:
        cls._ensure_ml_path()
        from ml.training.train_models import train_and_evaluate

        summary = train_and_evaluate(Path(settings.ML_DIR))
        trained_at = timezone.now()
        MLModelVersion.objects.filter(is_active=True).update(is_active=False)

        cls_info = summary["classification"]
        MLModelVersion.objects.create(
            name="DischargeDelayRiskClassifier",
            version=summary["version"],
            algorithm=cls_info["selected_model"],
            task_type=MLModelVersion.TaskType.DELAY_CLASSIFICATION,
            artifact_path=cls_info["artifact_path"],
            metrics=cls_info["candidates"][cls_info["selected_model"]],
            feature_names=summary["feature_names"],
            trained_at=trained_at,
            is_active=True,
        )

        reg_info = summary["regression"]
        MLModelVersion.objects.create(
            name="ClearanceDurationRegressor",
            version=summary["version"],
            algorithm=reg_info["selected_model"],
            task_type=MLModelVersion.TaskType.COMPLETION_TIME_REGRESSION,
            artifact_path=reg_info["artifact_path"],
            metrics=reg_info["candidates"][reg_info["selected_model"]],
            feature_names=summary["feature_names"],
            trained_at=trained_at,
            is_active=True,
        )
        cls._cache.clear()
        return summary

    @classmethod
    def load_models(cls):
        import joblib

        cls_path = Path(settings.ML_MODELS_DIR) / "delay_risk_classifier.joblib"
        reg_path = Path(settings.ML_MODELS_DIR) / "clearance_time_regressor.joblib"
        with cls._lock:
            if not cls_path.exists() or not reg_path.exists():
                cls.train_and_register_models()

            cls_mtime = cls_path.stat().st_mtime
            reg_mtime = reg_path.stat().st_mtime
            cached = cls._cache.get("models")
            if cached and cached["cls_mtime"] == cls_mtime and cached["reg_mtime"] == reg_mtime:
                return cached["cls_model"], cached["reg_model"]

            # Pre-import polars/narwhals under the lock so concurrent ASGI threads
            # never observe a partially initialized polars module inside sklearn.
            try:
                import narwhals  # noqa: F401
                import polars  # noqa: F401
            except Exception:
                pass

            cls_model = joblib.load(cls_path)
            reg_model = joblib.load(reg_path)
            cls._cache["models"] = {
                "cls_model": cls_model,
                "reg_model": reg_model,
                "cls_mtime": cls_mtime,
                "reg_mtime": reg_mtime,
            }
            return cls_model, reg_model

    @staticmethod
    def get_evaluation_report() -> dict | None:
        metrics_path = Path(settings.ML_DIR) / "evaluation" / "metrics.json"
        if not metrics_path.exists():
            return None
        with open(metrics_path, "r", encoding="utf-8") as fh:
            return json.load(fh)

    @classmethod
    def get_model_performance(cls) -> dict:
        report = cls.get_evaluation_report()
        active = list(
            MLModelVersion.objects.filter(is_active=True).values(
                "id", "name", "version", "algorithm", "task_type", "metrics", "feature_names", "trained_at"
            )
        )
        return {
            "active_models": active,
            "evaluation_report": report,
            "disclaimer": DISCLAIMER,
        }


class BottleneckAnalysisService:
    @staticmethod
    def get_department_bottlenecks(hospital_id=None) -> list[dict]:
        now = timezone.now()
        task_qs = ClearanceTask.objects.all()
        if hospital_id:
            task_qs = task_qs.filter(hospital_id=hospital_id)

        rows = []
        total_delay_minutes = 0.0

        for task_type, label in ClearanceTask.TaskType.choices:
            d_qs = task_qs.filter(task_type=task_type)
            pending = d_qs.filter(status=ClearanceTask.Status.PENDING).count()
            in_prog = d_qs.filter(status=ClearanceTask.Status.IN_PROGRESS).count()
            on_hold = d_qs.filter(status=ClearanceTask.Status.ON_HOLD).count()
            overdue = d_qs.filter(
                Q(status=ClearanceTask.Status.OVERDUE)
                | (Q(status__in=[ClearanceTask.Status.PENDING, ClearanceTask.Status.IN_PROGRESS]) & Q(due_at__lt=now))
            ).count()

            completed = list(d_qs.filter(status=ClearanceTask.Status.COMPLETED, completed_at__isnull=False)[:200])
            durations = [(t.completed_at - t.created_at).total_seconds() / 60.0 for t in completed]
            avg_min = round(sum(durations) / len(durations), 1) if durations else 0.0

            late_completed = sum(1 for t in completed if t.completed_at and t.completed_at > t.due_at)
            frequently_delayed_count = overdue + late_completed + d_qs.exclude(delay_reason="").count()

            # Compute accumulated delay minutes beyond SLA
            dept_delay_mins = 0.0
            for t in completed:
                if t.completed_at > t.due_at:
                    dept_delay_mins += (t.completed_at - t.due_at).total_seconds() / 60.0
            for t in d_qs.filter(
                status__in=[ClearanceTask.Status.PENDING, ClearanceTask.Status.IN_PROGRESS, ClearanceTask.Status.OVERDUE],
                due_at__lt=now,
            )[:100]:
                dept_delay_mins += (now - t.due_at).total_seconds() / 60.0
            total_delay_minutes += dept_delay_mins

            open_workload = pending + in_prog + on_hold
            bottleneck_index = round(open_workload * 10 + overdue * 25 + avg_min * 0.5 + dept_delay_mins * 0.2, 1)

            top_reasons = list(
                d_qs.exclude(delay_reason="").values_list("delay_reason", flat=True)[:20]
            )
            reason_summary = [r for r, _ in Counter(top_reasons).most_common(3)]

            rows.append(
                {
                    "department": task_type,
                    "label": label,
                    "open_workload": open_workload,
                    "pending": pending,
                    "in_progress": in_prog,
                    "on_hold": on_hold,
                    "overdue_count": overdue,
                    "frequently_delayed_count": frequently_delayed_count,
                    "avg_completion_minutes": avg_min,
                    "accumulated_delay_minutes": round(dept_delay_mins, 1),
                    "bottleneck_index": bottleneck_index,
                    "top_delay_reasons": reason_summary,
                }
            )

        for r in rows:
            r["delay_contribution_pct"] = (
                round((r["accumulated_delay_minutes"] / total_delay_minutes) * 100, 1)
                if total_delay_minutes > 0
                else 0.0
            )

        rows.sort(key=lambda item: item["bottleneck_index"], reverse=True)
        for idx, r in enumerate(rows, start=1):
            r["rank"] = idx
        return rows


class CompletionTimeService:
    @staticmethod
    def estimate_case_completion(case: DischargeCase, base_est_minutes: float | None = None) -> dict:
        now = timezone.now()
        tasks = list(case.clearance_tasks.all())
        total_tasks = len(tasks)
        completed_tasks = [t for t in tasks if t.status == ClearanceTask.Status.COMPLETED]
        pending_tasks = [t for t in tasks if t.status != ClearanceTask.Status.COMPLETED]

        target_sla = max((t.sla_minutes for t in tasks), default=45)
        elapsed_minutes = max(0.0, (now - case.medical_ready_at).total_seconds() / 60.0)

        if base_est_minutes is None:
            base_est_minutes = case.ai_estimated_minutes or float(target_sla + 15)

        if case.departed_at:
            actual_minutes = round((case.departed_at - case.medical_ready_at).total_seconds() / 60.0, 1)
            return {
                "discharge_case_id": str(case.id),
                "case_number": case.case_number,
                "patient_name": case.admission.patient.full_name,
                "status": case.status,
                "clinical_hold": case.clinical_hold,
                "predicted_total_minutes": round(base_est_minutes, 1),
                "estimated_remaining_minutes": 0.0,
                "predicted_completion_at": (case.medical_ready_at + timedelta(minutes=base_est_minutes)).isoformat(),
                "actual_completion_at": case.departed_at.isoformat(),
                "actual_duration_minutes": actual_minutes,
                "completed_task_count": len(completed_tasks),
                "pending_task_count": 0,
                "pending_departments": [],
                "is_completed": True,
            }

        if not pending_tasks and total_tasks > 0:
            remaining_minutes = 10.0 if not case.clinical_hold else 60.0
        else:
            # Estimate remaining duration from each incomplete task's SLA / overdue slack
            rem_candidates = []
            for t in pending_tasks:
                if t.status == ClearanceTask.Status.OVERDUE or now > t.due_at:
                    rem_candidates.append(25.0)
                else:
                    mins_left = max(10.0, (t.due_at - now).total_seconds() / 60.0)
                    rem_candidates.append(mins_left)
            max_task_rem = max(rem_candidates, default=15.0)
            model_rem = max(10.0, base_est_minutes - elapsed_minutes)
            remaining_minutes = round(0.55 * model_rem + 0.45 * max_task_rem, 1)
            if case.clinical_hold:
                remaining_minutes = round(remaining_minutes + 45.0, 1)

        predicted_total = round(elapsed_minutes + remaining_minutes, 1)
        predicted_completion_at = now + timedelta(minutes=remaining_minutes)

        return {
            "discharge_case_id": str(case.id),
            "case_number": case.case_number,
            "patient_name": case.admission.patient.full_name,
            "status": case.status,
            "clinical_hold": case.clinical_hold,
            "predicted_total_minutes": predicted_total,
            "estimated_remaining_minutes": round(remaining_minutes, 1),
            "predicted_completion_at": predicted_completion_at.isoformat(),
            "actual_completion_at": None,
            "actual_duration_minutes": None,
            "completed_task_count": len(completed_tasks),
            "pending_task_count": len(pending_tasks),
            "pending_departments": [
                {
                    "task_type": t.task_type,
                    "status": t.status,
                    "due_at": t.due_at.isoformat(),
                    "delay_reason": t.delay_reason,
                }
                for t in pending_tasks
            ],
            "is_completed": False,
        }

    @staticmethod
    def get_hospital_completion_estimates(hospital_id=None) -> list[dict]:
        qs = (
            DischargeCase.objects.select_related("admission__patient")
            .prefetch_related("clearance_tasks")
            .exclude(status=DischargeCase.Status.CANCELLED)
            .order_by("-medical_ready_at")
        )
        if hospital_id:
            qs = qs.filter(hospital_id=hospital_id)
        return [CompletionTimeService.estimate_case_completion(c) for c in qs[:30]]


class RecommendationService:
    @staticmethod
    def generate_case_recommendations(case: DischargeCase, delay_prob: float, bottleneck_dept: str) -> list[dict]:
        recs = []
        now = timezone.now()
        tasks = list(case.clearance_tasks.all())
        pending = [t for t in tasks if t.status != ClearanceTask.Status.COMPLETED]

        if case.clinical_hold:
            recs.append(
                {
                    "priority": "CRITICAL",
                    "department": "MEDICAL",
                    "title": "Active Physician Clinical Hold",
                    "action": "Await attending physician re-evaluation before departure. Automation cannot override clinical holds.",
                    "route": f"/discharges/{case.id}",
                }
            )

        for t in pending:
            is_late = t.status == ClearanceTask.Status.OVERDUE or now > t.due_at
            if t.task_type == ClearanceTask.TaskType.BILLING and (is_late or bottleneck_dept == "BILLING"):
                recs.append(
                    {
                        "priority": "HIGH" if is_late else "MEDIUM",
                        "department": "BILLING",
                        "title": f"Prioritise Pending Billing Clearance ({case.case_number})",
                        "action": "Verify insurance coverage and finalize co-pay settlement to prevent discharge delay.",
                        "route": "/clearances/billing",
                    }
                )
            elif t.task_type == ClearanceTask.TaskType.PHARMACY and (is_late or bottleneck_dept == "PHARMACY"):
                recs.append(
                    {
                        "priority": "HIGH" if is_late else "MEDIUM",
                        "department": "PHARMACY",
                        "title": f"Notify Pharmacy About Delayed Medicine Preparation ({case.case_number})",
                        "action": "Expedite discharge medication reconciliation and patient counseling.",
                        "route": "/clearances/pharmacy",
                    }
                )
            elif is_late:
                recs.append(
                    {
                        "priority": "HIGH",
                        "department": t.task_type,
                        "title": f"Escalate Overdue {t.task_type.title()} Task to Supervisor",
                        "action": f"Task breached {t.sla_minutes}-min SLA. Escalate to department lead / Hospital Admin.",
                        "route": f"/clearances/{t.task_type.lower()}",
                    }
                )

        non_transport_pending = [t for t in pending if t.task_type != ClearanceTask.TaskType.TRANSPORT]
        transport_task = next((t for t in tasks if t.task_type == ClearanceTask.TaskType.TRANSPORT), None)
        if transport_task and transport_task.status == ClearanceTask.Status.PENDING and len(non_transport_pending) <= 1:
            recs.append(
                {
                    "priority": "MEDIUM",
                    "department": "TRANSPORT",
                    "title": f"Pre-Coordinate Transport for {case.admission.patient.full_name}",
                    "action": "Other clearances are nearly complete; pre-dispatch wheelchair/stretcher escort now.",
                    "route": "/clearances/transport",
                }
            )

        if delay_prob >= 0.70 and not recs:
            recs.append(
                {
                    "priority": "HIGH",
                    "department": bottleneck_dept,
                    "title": f"High Delay Risk Detected ({round(delay_prob * 100)}%)",
                    "action": f"Reallocate float staff to {bottleneck_dept.title()} queue to protect bed turnover SLA.",
                    "route": "/departments",
                }
            )
        return recs

    @staticmethod
    def get_hospital_recommendations(hospital_id=None) -> dict:
        bottlenecks = BottleneckAnalysisService.get_department_bottlenecks(hospital_id=hospital_id)
        recs = []

        for b in bottlenecks:
            if b["overdue_count"] > 0:
                recs.append(
                    {
                        "priority": "CRITICAL",
                        "department": b["department"],
                        "title": f"Escalate {b['overdue_count']} Overdue {b['label']} Task(s)",
                        "action": f"Escalate overdue {b['department'].lower()} clearances to supervisors immediately ({b['delay_contribution_pct']}% of total hospital delay).",
                        "route": f"/clearances/{b['department'].lower()}",
                    }
                )
            if b["open_workload"] >= 3:
                recs.append(
                    {
                        "priority": "HIGH",
                        "department": b["department"],
                        "title": f"Assign Additional Staff to Overloaded {b['department'].title()}",
                        "action": f"{b['open_workload']} active tasks in queue (avg {b['avg_completion_minutes']} min). Shift backup capacity.",
                        "route": "/departments",
                    }
                )

        case_qs = (
            DischargeCase.objects.select_related("admission__patient")
            .prefetch_related("clearance_tasks")
            .exclude(status__in=[DischargeCase.Status.COMPLETED, DischargeCase.Status.DEPARTED, DischargeCase.Status.CANCELLED])
        )
        if hospital_id:
            case_qs = case_qs.filter(hospital_id=hospital_id)

        for case in case_qs[:15]:
            case_recs = RecommendationService.generate_case_recommendations(
                case,
                (case.ai_risk_score or 0.0) / 100.0,
                bottlenecks[0]["department"] if bottlenecks else "BILLING",
            )
            recs.extend(case_recs)

        # Deduplicate by title while preserving priority order
        priority_rank = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3}
        seen = set()
        unique_recs = []
        for r in sorted(recs, key=lambda x: priority_rank.get(x["priority"], 9)):
            if r["title"] not in seen:
                seen.add(r["title"])
                unique_recs.append(r)

        return {
            "recommendations": unique_recs[:15],
            "disclaimer": DISCLAIMER,
        }


class DelayPredictionService:
    @staticmethod
    def extract_case_features(case: DischargeCase) -> dict:
        now = case.medical_ready_at or timezone.now()
        hospital_id = case.hospital_id
        admission = case.admission
        open_statuses = [ClearanceTask.Status.PENDING, ClearanceTask.Status.IN_PROGRESS, ClearanceTask.Status.OVERDUE]

        open_counts = dict(
            ClearanceTask.objects.filter(hospital_id=hospital_id, status__in=open_statuses)
            .values_list("task_type")
            .annotate(c=Count("id"))
        )

        escorts = max(
            1,
            User.objects.filter(hospital_id=hospital_id, role__name=ROLE_TRANSPORT_STAFF, is_active=True).count(),
        )

        seven_days_ago = timezone.now() - timedelta(days=7)
        hist_avgs = {}
        defaults = {"BILLING": 38.0, "PHARMACY": 42.0, "NURSING": 34.0, "TRANSPORT": 28.0}
        for dept in defaults:
            completed = ClearanceTask.objects.filter(
                hospital_id=hospital_id,
                task_type=dept,
                status=ClearanceTask.Status.COMPLETED,
                completed_at__gte=seven_days_ago,
            )
            durations = [
                (t.completed_at - t.created_at).total_seconds() / 60.0
                for t in completed[:100]
                if t.completed_at
            ]
            hist_avgs[dept] = round(sum(durations) / len(durations), 2) if durations else defaults[dept]

        return {
            "hour_of_day": now.hour,
            "day_of_week": now.weekday(),
            "is_weekend": 1 if now.weekday() >= 5 else 0,
            "acuity_encoded": ACUITY_MAP.get(admission.acuity_level, 1),
            "admission_type_encoded": ADM_TYPE_MAP.get(admission.admission_type, 0),
            "destination_encoded": DEST_MAP.get(case.discharge_destination, 0),
            "ward_type_encoded": WARD_MAP.get(admission.ward.ward_type if admission.ward else "GENERAL", 0),
            "billing_pending_count": open_counts.get("BILLING", 0),
            "pharmacy_pending_count": open_counts.get("PHARMACY", 0),
            "nursing_pending_count": open_counts.get("NURSING", 0),
            "transport_pending_count": open_counts.get("TRANSPORT", 0),
            "transport_available_escorts": escorts,
            "hist_billing_avg_min": hist_avgs["BILLING"],
            "hist_pharmacy_avg_min": hist_avgs["PHARMACY"],
            "hist_nursing_avg_min": hist_avgs["NURSING"],
            "hist_transport_avg_min": hist_avgs["TRANSPORT"],
        }

    @staticmethod
    def _compute_shap_explanations(model, X_row) -> list[dict]:
        import numpy as np
        import shap

        estimator = model
        X_for_shap = X_row
        if hasattr(model, "named_steps"):
            estimator = model.named_steps.get("clf") or model.named_steps.get("reg") or model
            if "imputer" in model.named_steps:
                X_for_shap = model.named_steps["imputer"].transform(X_row)

        try:
            explainer = shap.TreeExplainer(estimator)
            shap_values = explainer.shap_values(X_for_shap)
            if isinstance(shap_values, list):
                vals = np.array(shap_values[-1])[0]
            else:
                arr = np.array(shap_values)
                vals = arr[0, :, 1] if arr.ndim == 3 else arr[0]
        except Exception:
            vals = np.zeros(len(X_row.columns))

        explanations = []
        for idx, col in enumerate(X_row.columns):
            sv = float(vals[idx])
            explanations.append(
                {
                    "feature": col,
                    "value": float(X_row.iloc[0, idx]),
                    "shap_value": round(sv, 4),
                    "impact": "increases_delay_risk" if sv > 0 else "reduces_delay_risk",
                }
            )
        explanations.sort(key=lambda x: abs(x["shap_value"]), reverse=True)
        return explanations[:6]

    @staticmethod
    def predict_discharge_case(case: DischargeCase) -> PredictionRecord:
        import pandas as pd

        cls_model, reg_model = ModelManagementService.load_models()
        features = DelayPredictionService.extract_case_features(case)
        X_row = pd.DataFrame([features])

        delay_prob = float(cls_model.predict_proba(X_row)[0][1])
        est_minutes = max(15.0, float(reg_model.predict(X_row)[0]))

        # Adjust delay probability upward if case already has overdue tasks or active clinical hold
        tasks = list(case.clearance_tasks.all())
        now = timezone.now()
        pending_tasks = [t for t in tasks if t.status != ClearanceTask.Status.COMPLETED]
        overdue_tasks = [t for t in pending_tasks if t.status == ClearanceTask.Status.OVERDUE or now > t.due_at]
        if overdue_tasks:
            delay_prob = min(0.98, delay_prob + 0.12 * len(overdue_tasks))
        if case.clinical_hold:
            delay_prob = max(delay_prob, 0.85)

        target_sla = max((t.sla_minutes for t in tasks), default=45)
        predicted_delay_minutes = round(max(0.0, est_minutes - target_sla), 1)

        if delay_prob >= 0.75:
            risk_level = PredictionRecord.RiskLevel.CRITICAL
        elif delay_prob >= 0.50:
            risk_level = PredictionRecord.RiskLevel.HIGH
        elif delay_prob >= 0.25:
            risk_level = PredictionRecord.RiskLevel.MEDIUM
        else:
            risk_level = PredictionRecord.RiskLevel.LOW

        # Pick bottleneck among pending departments (or overall load if all complete)
        dept_loads = {
            "BILLING": features["hist_billing_avg_min"] + features["billing_pending_count"] * 4.5,
            "PHARMACY": features["hist_pharmacy_avg_min"] + features["pharmacy_pending_count"] * 4.5,
            "NURSING": features["hist_nursing_avg_min"] + features["nursing_pending_count"] * 4.0,
            "TRANSPORT": features["hist_transport_avg_min"]
            + (features["transport_pending_count"] / max(features["transport_available_escorts"], 1)) * 11.0,
        }
        candidate_depts = {t.task_type: dept_loads.get(t.task_type, 30.0) for t in pending_tasks} or dept_loads
        bottleneck_dept = max(candidate_depts, key=candidate_depts.get)

        completion_info = CompletionTimeService.estimate_case_completion(case, base_est_minutes=est_minutes)
        shap_explanations = DelayPredictionService._compute_shap_explanations(cls_model, X_row)
        recs = RecommendationService.generate_case_recommendations(case, delay_prob, bottleneck_dept)

        # Confidence from probability certainty & real validation RMSE
        reg_model_ver = MLModelVersion.objects.filter(
            task_type=MLModelVersion.TaskType.COMPLETION_TIME_REGRESSION, is_active=True
        ).first()
        uncertainty_min = float((reg_model_ver.metrics or {}).get("rmse", 10.0)) if reg_model_ver else 10.0
        confidence_score = round(abs(delay_prob - 0.5) * 2 * 0.4 + 0.55, 3)

        model_ver = MLModelVersion.objects.filter(
            task_type=MLModelVersion.TaskType.DELAY_CLASSIFICATION, is_active=True
        ).first()

        record = PredictionRecord.objects.create(
            hospital_id=case.hospital_id,
            discharge_case=case,
            model_version=model_ver,
            delay_probability=round(delay_prob, 4),
            predicted_delay_minutes=predicted_delay_minutes,
            risk_level=risk_level,
            estimated_clearance_minutes=round(est_minutes, 1),
            estimated_remaining_minutes=completion_info["estimated_remaining_minutes"],
            predicted_completion_at=completion_info["predicted_completion_at"],
            confidence_score=confidence_score,
            uncertainty_minutes=round(uncertainty_min, 1),
            predicted_bottleneck_department=bottleneck_dept,
            shap_explanations=shap_explanations,
            recommended_actions=recs,
            pending_clearances_snapshot={
                "completed_count": completion_info["completed_task_count"],
                "pending_count": completion_info["pending_task_count"],
                "pending_departments": completion_info["pending_departments"],
            },
            input_features=features,
        )

        case.ai_risk_score = round(delay_prob * 100, 1)
        case.ai_estimated_minutes = round(est_minutes, 1)
        case.save(update_fields=["ai_risk_score", "ai_estimated_minutes", "updated_at"])
        return record


class AIEngineService:
    train_and_register_models = staticmethod(ModelManagementService.train_and_register_models)
    extract_case_features = staticmethod(DelayPredictionService.extract_case_features)
    predict_discharge_case = staticmethod(DelayPredictionService.predict_discharge_case)

    @staticmethod
    def run_process_mining(hospital_id=None) -> dict:
        import pandas as pd

        qs = ClearanceTask.objects.select_related("discharge_case").filter(
            status=ClearanceTask.Status.COMPLETED,
            completed_at__isnull=False,
        )
        if hospital_id:
            qs = qs.filter(hospital_id=hospital_id)

        events = []
        for t in qs.order_by("discharge_case_id", "completed_at")[:500]:
            case_id = t.discharge_case.case_number
            events.append({"case_id": case_id, "activity": "MEDICAL_READY", "timestamp": t.discharge_case.medical_ready_at})
            if t.started_at:
                events.append({"case_id": case_id, "activity": f"{t.task_type}_STARTED", "timestamp": t.started_at})
            events.append({"case_id": case_id, "activity": f"{t.task_type}_COMPLETED", "timestamp": t.completed_at})
            if t.discharge_case.departed_at:
                events.append({"case_id": case_id, "activity": "PATIENT_DEPARTED", "timestamp": t.discharge_case.departed_at})

        if len(events) < 4:
            return {
                "event_count": len(events),
                "dfg_transitions": [],
                "top_variants": [],
                "note": "Insufficient completed clearance events for PM4Py process discovery yet.",
            }

        df = pd.DataFrame(events).drop_duplicates(subset=["case_id", "activity"])
        df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True)
        try:
            import pm4py

            formatted = pm4py.format_dataframe(df, case_id="case_id", activity_key="activity", timestamp_key="timestamp")
            dfg, start_activities, end_activities = pm4py.discover_dfg(formatted)
            variants = pm4py.get_variants(formatted)
            transitions = [
                {"source": k[0], "target": k[1], "frequency": int(v)}
                for k, v in sorted(dfg.items(), key=lambda item: item[1], reverse=True)[:15]
            ]
            top_variants = [
                {"path": " -> ".join(k) if isinstance(k, tuple) else str(k), "count": int(v)}
                for k, v in sorted(variants.items(), key=lambda item: item[1], reverse=True)[:5]
            ]
        except Exception:
            df_sorted = df.sort_values(["case_id", "timestamp"])
            edge_counts: Counter = Counter()
            variant_counts: Counter = Counter()
            start_activities = {}
            end_activities = {}
            for _, grp in df_sorted.groupby("case_id"):
                acts = list(grp["activity"])
                if not acts:
                    continue
                start_activities[acts[0]] = start_activities.get(acts[0], 0) + 1
                end_activities[acts[-1]] = end_activities.get(acts[-1], 0) + 1
                variant_counts[" -> ".join(acts)] += 1
                for a, b in zip(acts, acts[1:]):
                    edge_counts[(a, b)] += 1
            transitions = [{"source": k[0], "target": k[1], "frequency": int(v)} for k, v in edge_counts.most_common(15)]
            top_variants = [{"path": k, "count": int(v)} for k, v in variant_counts.most_common(5)]

        return {
            "event_count": len(df),
            "start_activities": dict(start_activities),
            "end_activities": dict(end_activities),
            "dfg_transitions": transitions,
            "top_variants": top_variants,
        }

    @staticmethod
    def get_bottleneck_and_forecast_overview(hospital_id=None) -> dict:
        now = timezone.now()
        case_qs = DischargeCase.objects.all()
        bed_qs = Bed.objects.filter(is_active=True)

        if hospital_id:
            case_qs = case_qs.filter(hospital_id=hospital_id)
            bed_qs = bed_qs.filter(hospital_id=hospital_id)

        dept_bottlenecks = BottleneckAnalysisService.get_department_bottlenecks(hospital_id=hospital_id)

        active_cases = case_qs.exclude(status__in=[DischargeCase.Status.COMPLETED, DischargeCase.Status.CANCELLED])
        within_2h = 0
        within_4h = 0
        within_8h = 0
        for c in active_cases:
            if c.clinical_hold:
                continue
            est = c.ai_estimated_minutes or 60.0
            elapsed = (now - c.medical_ready_at).total_seconds() / 60.0
            remaining = max(5.0, est - elapsed) + 20.0
            if remaining <= 120:
                within_2h += 1
            elif remaining <= 240:
                within_4h += 1
            elif remaining <= 480:
                within_8h += 1

        cleaning_beds = bed_qs.filter(status=Bed.Status.CLEANING).count()
        available_now = bed_qs.filter(status=Bed.Status.AVAILABLE).count()
        perf = ModelManagementService.get_model_performance()
        recs = RecommendationService.get_hospital_recommendations(hospital_id=hospital_id)["recommendations"]

        return {
            "disclaimer": DISCLAIMER,
            "department_bottlenecks": dept_bottlenecks,
            "bed_turnover_forecast": {
                "currently_available": available_now,
                "in_cleaning_ready_soon": cleaning_beds,
                "expected_free_within_2h": within_2h + cleaning_beds,
                "expected_free_within_4h": within_2h + within_4h + cleaning_beds,
                "expected_free_within_8h": within_2h + within_4h + within_8h + cleaning_beds,
            },
            "process_mining": AIEngineService.run_process_mining(hospital_id=hospital_id),
            "recommendations": recs,
            "completion_estimates": CompletionTimeService.get_hospital_completion_estimates(hospital_id=hospital_id),
            "active_models": perf["active_models"],
            "evaluation_report": perf["evaluation_report"],
        }

    @staticmethod
    def refresh_case_intelligence(case_id, trigger_escalation: bool = True) -> PredictionRecord | None:
        """Called automatically on clearance updates without retraining models."""
        from apps.notifications.services import NotificationService, RealtimeBroadcastService

        case = DischargeCase.objects.select_related("admission__ward", "admission__patient").filter(id=case_id).first()
        if not case or case.status in (DischargeCase.Status.COMPLETED, DischargeCase.Status.CANCELLED):
            return None

        prediction = DelayPredictionService.predict_discharge_case(case)

        if trigger_escalation and prediction.risk_level in (
            PredictionRecord.RiskLevel.HIGH,
            PredictionRecord.RiskLevel.CRITICAL,
        ):
            recent_exists = Notification.objects.filter(
                related_model="DischargeCase",
                related_id=case.id,
                notification_type=Notification.NotificationType.SYSTEM_ALERT,
                created_at__gte=timezone.now() - timedelta(minutes=15),
            ).exists()
            if not recent_exists:
                NotificationService.notify_department_roles(
                    hospital_id=case.hospital_id,
                    role_names=[ROLE_HOSPITAL_ADMIN],
                    title=f"AI Bottleneck Alert ({prediction.risk_level}): {case.case_number}",
                    message=(
                        f"{case.admission.patient.full_name} has {round(prediction.delay_probability * 100)}% delay risk "
                        f"(est. {prediction.estimated_remaining_minutes}m remaining; bottleneck: {prediction.predicted_bottleneck_department})."
                    ),
                    notification_type=Notification.NotificationType.SYSTEM_ALERT,
                    severity=Notification.Severity.WARNING
                    if prediction.risk_level == PredictionRecord.RiskLevel.HIGH
                    else Notification.Severity.CRITICAL,
                    related_model="DischargeCase",
                    related_id=case.id,
                )

        RealtimeBroadcastService.broadcast_hospital_event(
            case.hospital_id,
            "ai_intelligence_updated",
            {
                "discharge_case_id": str(case.id),
                "delay_probability": prediction.delay_probability,
                "risk_level": prediction.risk_level,
                "predicted_bottleneck_department": prediction.predicted_bottleneck_department,
                "estimated_remaining_minutes": prediction.estimated_remaining_minutes,
            },
        )
        return prediction

    @staticmethod
    def batch_triage_hospital(hospital_id=None, actor=None, request=None) -> dict:
        from apps.audit.services import AuditService
        from apps.notifications.services import RealtimeBroadcastService

        qs = (
            DischargeCase.objects.select_related("admission__patient", "admission__ward")
            .prefetch_related("clearance_tasks")
            .exclude(status__in=[DischargeCase.Status.COMPLETED, DischargeCase.Status.CANCELLED])
            .order_by("-medical_ready_at")
        )
        if hospital_id:
            qs = qs.filter(hospital_id=hospital_id)

        cases = list(qs[:50])
        risk_counts = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
        results = []
        for case in cases:
            pred = DelayPredictionService.predict_discharge_case(case)
            risk_counts[pred.risk_level] = risk_counts.get(pred.risk_level, 0) + 1
            results.append(
                {
                    "discharge_case_id": str(case.id),
                    "case_number": case.case_number,
                    "patient_name": case.admission.patient.full_name,
                    "ward": case.admission.ward.name,
                    "risk_level": pred.risk_level,
                    "delay_probability": pred.delay_probability,
                    "predicted_delay_minutes": pred.predicted_delay_minutes,
                    "predicted_bottleneck_department": pred.predicted_bottleneck_department,
                    "clinical_hold": case.clinical_hold,
                }
            )

        results.sort(key=lambda r: r["delay_probability"], reverse=True)
        if actor:
            AuditService.log(
                action="AI_BATCH_TRIAGE",
                resource_type="DischargeCase",
                description=f"Executed AI batch risk triage across {len(results)} active discharge case(s).",
                actor=actor,
                hospital_id=hospital_id,
                request=request,
            )
        if hospital_id:
            RealtimeBroadcastService.broadcast_hospital_event(
                hospital_id,
                "ai_batch_triage_complete",
                {"rescored_count": len(results), "risk_counts": risk_counts},
            )
        return {
            "rescored_count": len(results),
            "risk_distribution": risk_counts,
            "priority_queue": results[:12],
            "disclaimer": DISCLAIMER,
            "timestamp": timezone.now().isoformat(),
        }


class SimulationService:
    @staticmethod
    def simulate_capacity_scenario(
        *,
        hospital_id=None,
        extra_transport_escorts: int = 0,
        billing_speedup_pct: int = 0,
        pharmacy_speedup_pct: int = 0,
        surge_load_pct: int = 0,
    ) -> dict:
        import pandas as pd

        cls_model, reg_model = ModelManagementService.load_models()
        active_cases = list(
            DischargeCase.objects.select_related("admission__ward", "admission__patient")
            .prefetch_related("clearance_tasks")
            .exclude(status__in=[DischargeCase.Status.COMPLETED, DischargeCase.Status.CANCELLED])[:25]
        )
        if hospital_id:
            active_cases = [c for c in active_cases if str(c.hospital_id) == str(hospital_id)]

        if not active_cases:
            # Use current hospital operational baseline if no active discharge cases exist
            baseline_features = {
                "hour_of_day": timezone.now().hour,
                "day_of_week": timezone.now().weekday(),
                "is_weekend": 1 if timezone.now().weekday() >= 5 else 0,
                "acuity_encoded": 1,
                "admission_type_encoded": 0,
                "destination_encoded": 0,
                "ward_type_encoded": 0,
                "billing_pending_count": 3,
                "pharmacy_pending_count": 4,
                "nursing_pending_count": 3,
                "transport_pending_count": 2,
                "transport_available_escorts": 2,
                "hist_billing_avg_min": 38.0,
                "hist_pharmacy_avg_min": 42.0,
                "hist_nursing_avg_min": 34.0,
                "hist_transport_avg_min": 28.0,
            }
            feature_rows = [baseline_features]
        else:
            feature_rows = [DelayPredictionService.extract_case_features(c) for c in active_cases]

        df_base = pd.DataFrame(feature_rows)
        base_probs = cls_model.predict_proba(df_base)[:, 1]
        base_mins = reg_model.predict(df_base)

        df_sim = df_base.copy()
        surge_mult = max(0.5, 1.0 + (surge_load_pct / 100.0))
        for col in ["billing_pending_count", "pharmacy_pending_count", "nursing_pending_count", "transport_pending_count"]:
            df_sim[col] = (df_sim[col] * surge_mult).round().astype(int)
        df_sim["transport_available_escorts"] = (df_sim["transport_available_escorts"] + max(0, extra_transport_escorts)).clip(lower=1)
        df_sim["hist_billing_avg_min"] = (df_sim["hist_billing_avg_min"] * max(0.4, 1.0 - billing_speedup_pct / 100.0)).round(2)
        df_sim["hist_pharmacy_avg_min"] = (df_sim["hist_pharmacy_avg_min"] * max(0.4, 1.0 - pharmacy_speedup_pct / 100.0)).round(2)

        sim_probs = cls_model.predict_proba(df_sim)[:, 1]
        sim_mins = reg_model.predict(df_sim)

        base_avg_prob = round(float(base_probs.mean()) * 100, 1)
        sim_avg_prob = round(float(sim_probs.mean()) * 100, 1)
        base_avg_min = round(float(base_mins.mean()), 1)
        sim_avg_min = round(float(sim_mins.mean()), 1)

        return {
            "cases_evaluated": len(df_base),
            "baseline": {
                "avg_delay_risk_pct": base_avg_prob,
                "avg_clearance_minutes": base_avg_min,
            },
            "simulated": {
                "avg_delay_risk_pct": sim_avg_prob,
                "avg_clearance_minutes": sim_avg_min,
            },
            "delta": {
                "delay_risk_change_pct": round(sim_avg_prob - base_avg_prob, 1),
                "minutes_saved": round(base_avg_min - sim_avg_min, 1),
            },
            "parameters": {
                "extra_transport_escorts": extra_transport_escorts,
                "billing_speedup_pct": billing_speedup_pct,
                "pharmacy_speedup_pct": pharmacy_speedup_pct,
                "surge_load_pct": surge_load_pct,
            },
            "disclaimer": DISCLAIMER,
        }
