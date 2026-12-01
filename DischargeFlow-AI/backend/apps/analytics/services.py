from datetime import timedelta
from django.db.models import Count, Q
from django.utils import timezone

from apps.admissions.models import Admission
from apps.audit.models import AuditLog
from apps.beds.models import Bed
from apps.clearances.models import ClearanceTask
from apps.discharges.models import DischargeCase
from apps.hospitals.models import Ward


class AnalyticsService:
    @staticmethod
    def get_dashboard_metrics(hospital_id=None) -> dict:
        now = timezone.now()
        adm_qs = Admission.objects.all()
        dc_qs = DischargeCase.objects.all()
        bed_qs = Bed.objects.filter(is_active=True)
        task_qs = ClearanceTask.objects.all()
        audit_qs = AuditLog.objects.all()
        ward_qs = Ward.objects.filter(is_active=True)

        if hospital_id:
            adm_qs = adm_qs.filter(hospital_id=hospital_id)
            dc_qs = dc_qs.filter(hospital_id=hospital_id)
            bed_qs = bed_qs.filter(hospital_id=hospital_id)
            task_qs = task_qs.filter(hospital_id=hospital_id)
            audit_qs = audit_qs.filter(hospital_id=hospital_id)
            ward_qs = ward_qs.filter(hospital_id=hospital_id)

        total_admitted = adm_qs.filter(
            status__in=[
                Admission.Status.ADMITTED,
                Admission.Status.MEDICAL_READY,
                Admission.Status.DISCHARGE_IN_PROGRESS,
            ]
        ).count()

        medically_ready = dc_qs.exclude(
            status__in=[DischargeCase.Status.COMPLETED, DischargeCase.Status.CANCELLED]
        ).count()

        pending_discharges = dc_qs.filter(
            status__in=[
                DischargeCase.Status.INITIATED,
                DischargeCase.Status.CLEARANCE_IN_PROGRESS,
                DischargeCase.Status.CLINICAL_HOLD,
                DischargeCase.Status.READY_FOR_DEPARTURE,
            ]
        ).count()

        completed_discharges = dc_qs.filter(
            status__in=[DischargeCase.Status.DEPARTED, DischargeCase.Status.COMPLETED]
        ).count()

        bed_counts = dict(bed_qs.values_list("status").annotate(c=Count("id")))
        total_beds = sum(bed_counts.values())
        available_beds = bed_counts.get(Bed.Status.AVAILABLE, 0)
        occupied_beds = bed_counts.get(Bed.Status.OCCUPIED, 0)

        delayed_case_ids = set(
            task_qs.filter(
                Q(status=ClearanceTask.Status.OVERDUE)
                | (
                    Q(status__in=[ClearanceTask.Status.PENDING, ClearanceTask.Status.IN_PROGRESS])
                    & Q(due_at__lt=now)
                )
            ).values_list("discharge_case_id", flat=True)
        )
        delayed_cases = dc_qs.filter(
            Q(id__in=delayed_case_ids) | Q(clinical_hold=True)
        ).exclude(status__in=[DischargeCase.Status.COMPLETED, DischargeCase.Status.CANCELLED]).count()

        completed_cases = dc_qs.filter(departed_at__isnull=False)
        durations = [
            (c.departed_at - c.medical_ready_at).total_seconds() / 60.0
            for c in completed_cases[:200]
            if c.departed_at and c.medical_ready_at
        ]
        avg_processing_minutes = round(sum(durations) / len(durations), 1) if durations else 0.0

        dept_status = []
        for task_type, label in ClearanceTask.TaskType.choices:
            t_qs = task_qs.filter(task_type=task_type)
            total_t = t_qs.count()
            pending_t = t_qs.filter(status=ClearanceTask.Status.PENDING).count()
            in_prog_t = t_qs.filter(status=ClearanceTask.Status.IN_PROGRESS).count()
            on_hold_t = t_qs.filter(status=ClearanceTask.Status.ON_HOLD).count()
            overdue_t = t_qs.filter(
                Q(status=ClearanceTask.Status.OVERDUE)
                | (Q(status__in=[ClearanceTask.Status.PENDING, ClearanceTask.Status.IN_PROGRESS]) & Q(due_at__lt=now))
            ).count()
            completed_t = t_qs.filter(status=ClearanceTask.Status.COMPLETED)
            completed_count = completed_t.count()
            comp_mins = [
                (t.completed_at - t.created_at).total_seconds() / 60.0
                for t in completed_t[:200]
                if t.completed_at
            ]
            within_sla = sum(
                1 for t in completed_t[:200] if t.completed_at and t.completed_at <= t.due_at
            )
            dept_status.append(
                {
                    "task_type": task_type,
                    "label": label,
                    "total": total_t,
                    "pending": pending_t,
                    "in_progress": in_prog_t,
                    "on_hold": on_hold_t,
                    "overdue": overdue_t,
                    "completed": completed_count,
                    "avg_minutes": round(sum(comp_mins) / len(comp_mins), 1) if comp_mins else 0.0,
                    "sla_compliance_pct": round((within_sla / completed_count) * 100, 1) if completed_count else 100.0,
                }
            )

        trend = []
        for offset in range(6, -1, -1):
            day = (now - timedelta(days=offset)).date()
            initiated = dc_qs.filter(medical_ready_at__date=day).count()
            completed = dc_qs.filter(departed_at__date=day).count()
            trend.append({"date": day.isoformat(), "initiated": initiated, "completed": completed})

        wards = []
        for w in ward_qs:
            w_beds = bed_qs.filter(ward=w)
            w_total = w_beds.count()
            w_occ = w_beds.filter(status=Bed.Status.OCCUPIED).count()
            w_avail = w_beds.filter(status=Bed.Status.AVAILABLE).count()
            wards.append(
                {
                    "id": str(w.id),
                    "name": w.name,
                    "code": w.code,
                    "ward_type": w.ward_type,
                    "total_beds": w_total,
                    "occupied": w_occ,
                    "available": w_avail,
                    "occupancy_pct": round((w_occ / w_total) * 100, 1) if w_total else 0.0,
                }
            )

        activity_feed = [
            {
                "id": str(a.id),
                "action": a.action,
                "resource_type": a.resource_type,
                "description": a.description,
                "actor_email": a.actor_email,
                "actor_role": a.actor_role,
                "created_at": a.created_at.isoformat(),
            }
            for a in audit_qs[:15]
        ]

        return {
            "kpis": {
                "total_admitted_patients": total_admitted,
                "medically_ready_patients": medically_ready,
                "pending_discharge_cases": pending_discharges,
                "completed_discharges": completed_discharges,
                "available_beds": available_beds,
                "occupied_beds": occupied_beds,
                "total_beds": total_beds,
                "bed_occupancy_rate": round((occupied_beds / total_beds) * 100, 1) if total_beds else 0.0,
                "delayed_discharge_cases": delayed_cases,
                "avg_discharge_processing_minutes": avg_processing_minutes,
            },
            "department_clearance_status": dept_status,
            "discharge_trend": trend,
            "ward_occupancy": wards,
            "activity_feed": activity_feed,
        }

    @staticmethod
    def get_shift_handoff_briefing(hospital_id=None) -> dict:
        now = timezone.now()
        dc_qs = DischargeCase.objects.select_related(
            "admission__patient", "admission__ward", "admission__bed", "clinical_hold_by"
        ).prefetch_related("clearance_tasks")
        task_qs = ClearanceTask.objects.select_related("discharge_case__admission__patient")
        bed_qs = Bed.objects.select_related("ward").filter(is_active=True)

        if hospital_id:
            dc_qs = dc_qs.filter(hospital_id=hospital_id)
            task_qs = task_qs.filter(hospital_id=hospital_id)
            bed_qs = bed_qs.filter(hospital_id=hospital_id)

        active_cases = list(
            dc_qs.exclude(status__in=[DischargeCase.Status.COMPLETED, DischargeCase.Status.CANCELLED])
        )

        ready_for_departure = [
            {
                "id": str(c.id),
                "case_number": c.case_number,
                "patient_name": c.admission.patient.full_name,
                "ward_bed": f"{c.admission.ward.name} / {c.admission.bed.bed_number if c.admission.bed else '—'}",
            }
            for c in active_cases
            if c.status == DischargeCase.Status.READY_FOR_DEPARTURE
        ]

        clinical_holds = [
            {
                "id": str(c.id),
                "case_number": c.case_number,
                "patient_name": c.admission.patient.full_name,
                "reason": c.clinical_hold_reason,
                "doctor": c.clinical_hold_by.full_name if c.clinical_hold_by else "Physician",
            }
            for c in active_cases
            if c.clinical_hold
        ]

        high_risk = [
            {
                "id": str(c.id),
                "case_number": c.case_number,
                "patient_name": c.admission.patient.full_name,
                "ai_risk_score": c.ai_risk_score,
                "ai_estimated_minutes": c.ai_estimated_minutes,
            }
            for c in active_cases
            if (c.ai_risk_score or 0) >= 50
        ]

        overdue_tasks = [
            {
                "id": str(t.id),
                "discharge_case_id": str(t.discharge_case_id),
                "case_number": t.discharge_case.case_number,
                "patient_name": t.discharge_case.admission.patient.full_name,
                "task_type": t.task_type,
                "minutes_overdue": max(1, round((now - t.due_at).total_seconds() / 60.0)),
                "escalation_level": t.escalation_level,
            }
            for t in task_qs.filter(
                Q(status=ClearanceTask.Status.OVERDUE)
                | (Q(status__in=[ClearanceTask.Status.PENDING, ClearanceTask.Status.IN_PROGRESS]) & Q(due_at__lt=now))
            )[:15]
        ]

        cleaning_beds = [
            {"id": str(b.id), "bed_number": b.bed_number, "ward": b.ward.name}
            for b in bed_qs.filter(status=Bed.Status.CLEANING)[:20]
        ]

        # Shift operational health score (0-100)
        penalty = len(overdue_tasks) * 9 + len(clinical_holds) * 5 + len(high_risk) * 4
        readiness_score = max(35, min(100, 100 - penalty + len(ready_for_departure) * 3))

        return {
            "generated_at": now.isoformat(),
            "shift_readiness_score": readiness_score,
            "summary_counts": {
                "active_cases": len(active_cases),
                "ready_for_departure": len(ready_for_departure),
                "clinical_holds": len(clinical_holds),
                "high_risk_cases": len(high_risk),
                "overdue_tasks": len(overdue_tasks),
                "beds_in_cleaning": len(cleaning_beds),
            },
            "ready_for_departure": ready_for_departure,
            "clinical_holds": clinical_holds,
            "high_risk_cases": high_risk,
            "overdue_tasks": overdue_tasks,
            "cleaning_beds": cleaning_beds,
        }

    @staticmethod
    def get_operational_leaderboard(hospital_id=None) -> dict:
        dc_qs = DischargeCase.objects.select_related("admission__ward").all()
        task_qs = ClearanceTask.objects.select_related("assigned_to", "assigned_to__role").filter(
            status=ClearanceTask.Status.COMPLETED
        )
        ward_qs = Ward.objects.filter(is_active=True)

        if hospital_id:
            dc_qs = dc_qs.filter(hospital_id=hospital_id)
            task_qs = task_qs.filter(hospital_id=hospital_id)
            ward_qs = ward_qs.filter(hospital_id=hospital_id)

        # Hourly discharge rush-hour wave (2h buckets from 06:00 to 22:00 UTC)
        hour_buckets = {h: {"hour": f"{h:02d}:00", "medical_ready": 0, "departed": 0} for h in range(6, 24, 2)}
        for c in dc_qs[:500]:
            if c.medical_ready_at:
                b = max(6, min(22, (c.medical_ready_at.hour // 2) * 2))
                hour_buckets[b]["medical_ready"] += 1
            if c.departed_at:
                b = max(6, min(22, (c.departed_at.hour // 2) * 2))
                hour_buckets[b]["departed"] += 1

        # Top completing staff velocity
        staff_stats: dict[str, dict] = {}
        for t in task_qs[:500]:
            if not t.assigned_to_id:
                continue
            uid = str(t.assigned_to_id)
            if uid not in staff_stats:
                staff_stats[uid] = {
                    "id": uid,
                    "name": t.assigned_to.full_name,
                    "role": t.assigned_to.role.display_name if t.assigned_to.role else "Staff",
                    "task_type": t.task_type,
                    "completed_count": 0,
                    "total_minutes": 0.0,
                    "on_time_count": 0,
                }
            entry = staff_stats[uid]
            entry["completed_count"] += 1
            if t.completed_at and t.created_at:
                entry["total_minutes"] += max(1.0, (t.completed_at - t.created_at).total_seconds() / 60.0)
                if t.due_at and t.completed_at <= t.due_at:
                    entry["on_time_count"] += 1

        top_staff = []
        for s in staff_stats.values():
            cnt = s["completed_count"]
            top_staff.append(
                {
                    "id": s["id"],
                    "name": s["name"],
                    "role": s["role"],
                    "task_type": s["task_type"],
                    "completed_count": cnt,
                    "avg_minutes": round(s["total_minutes"] / cnt, 1),
                    "sla_pct": round((s["on_time_count"] / cnt) * 100, 1),
                }
            )
        top_staff.sort(key=lambda x: (-x["completed_count"], x["avg_minutes"]))

        # Clinical hold reason distribution
        hold_counts: dict[str, int] = {}
        for c in dc_qs.exclude(clinical_hold_reason="")[:200]:
            reason = (c.clinical_hold_reason or "Unspecified").strip()[:60]
            hold_counts[reason] = hold_counts.get(reason, 0) + 1
        hold_reasons = [
            {"reason": k, "count": v}
            for k, v in sorted(hold_counts.items(), key=lambda kv: -kv[1])[:5]
        ]

        return {
            "hourly_wave": list(hour_buckets.values()),
            "top_staff": top_staff[:8],
            "hold_reasons": hold_reasons,
            "ward_count": ward_qs.count(),
        }
