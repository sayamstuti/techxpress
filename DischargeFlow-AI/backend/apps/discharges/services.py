import uuid
from datetime import timedelta
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.admissions.models import Admission
from apps.audit.services import AuditService
from apps.beds.models import Bed
from apps.billing.models import BillingRecord
from apps.clearances.models import ClearanceTask
from apps.core.permissions import (
    ROLE_DOCTOR,
    ROLE_HOSPITAL_ADMIN,
    ROLE_NURSE,
    ROLE_SUPER_ADMIN,
    ROLE_TRANSPORT_STAFF,
    get_user_role_name,
)
from apps.departments.services import DepartmentService
from apps.discharges.models import ClinicalDecisionLog, DischargeCase
from apps.notifications.models import Notification
from apps.notifications.services import NotificationService, RealtimeBroadcastService
from apps.nursing.models import NursingRecord
from apps.pharmacy.models import PharmacyRecord
from apps.transport.models import TransportRequest

TASK_ROLE_MAP = {
    ClearanceTask.TaskType.BILLING: "BILLING_STAFF",
    ClearanceTask.TaskType.PHARMACY: "PHARMACIST",
    ClearanceTask.TaskType.NURSING: "NURSE",
    ClearanceTask.TaskType.TRANSPORT: "TRANSPORT_STAFF",
}


class DischargeWorkflowService:
    @staticmethod
    @transaction.atomic
    def initiate_discharge_case(
        *,
        admission_id,
        doctor,
        discharge_destination: str = DischargeCase.Destination.HOME,
        discharge_summary_notes: str = "",
        request=None,
    ) -> DischargeCase:
        role_name = get_user_role_name(doctor)
        if role_name not in (ROLE_DOCTOR, ROLE_SUPER_ADMIN):
            raise PermissionDenied("Only an authorized Doctor can certify medical readiness and initiate discharge.")

        admission = Admission.objects.select_for_update().select_related("patient", "ward", "bed").get(id=admission_id)
        if role_name != ROLE_SUPER_ADMIN and str(admission.hospital_id) != str(doctor.hospital_id):
            raise PermissionDenied("Cannot initiate discharge for a patient outside your hospital.")

        if admission.status in (Admission.Status.DISCHARGED, Admission.Status.CANCELLED):
            raise ValidationError({"admission": f"Admission is already {admission.status}."})

        if hasattr(admission, "discharge_case"):
            raise ValidationError({"admission": "A discharge case already exists for this admission."})

        now = timezone.now()
        admission.status = Admission.Status.DISCHARGE_IN_PROGRESS
        admission.save(update_fields=["status", "updated_at"])

        departments = DepartmentService.ensure_core_departments(admission.hospital)
        max_sla = max(d.default_sla_minutes for d in departments.values())

        case = DischargeCase.objects.create(
            hospital=admission.hospital,
            admission=admission,
            case_number=f"DC-{uuid.uuid4().hex[:8].upper()}",
            authorized_by_doctor=doctor,
            medical_ready_at=now,
            discharge_destination=discharge_destination,
            discharge_summary_notes=discharge_summary_notes,
            status=DischargeCase.Status.CLEARANCE_IN_PROGRESS,
            target_completion_at=now + timedelta(minutes=max_sla + 15),
        )

        ClinicalDecisionLog.objects.create(
            hospital=admission.hospital,
            discharge_case=case,
            decision_type=ClinicalDecisionLog.DecisionType.MEDICAL_READY,
            doctor=doctor,
            notes=discharge_summary_notes or "Patient medically ready for discharge.",
        )

        # Auto-spawn mandatory clearance tasks for Billing, Pharmacy, Nursing, Transport
        for task_type in [
            ClearanceTask.TaskType.BILLING,
            ClearanceTask.TaskType.PHARMACY,
            ClearanceTask.TaskType.NURSING,
            ClearanceTask.TaskType.TRANSPORT,
        ]:
            dept = departments[task_type]
            sla = dept.default_sla_minutes or 45
            task = ClearanceTask.objects.create(
                hospital=admission.hospital,
                discharge_case=case,
                department=dept,
                task_type=task_type,
                status=ClearanceTask.Status.PENDING,
                is_mandatory=True,
                sla_minutes=sla,
                due_at=now + timedelta(minutes=sla),
            )

            if task_type == ClearanceTask.TaskType.BILLING:
                BillingRecord.objects.create(
                    hospital=admission.hospital,
                    clearance_task=task,
                    invoice_number=f"INV-{uuid.uuid4().hex[:8].upper()}",
                )
            elif task_type == ClearanceTask.TaskType.PHARMACY:
                PharmacyRecord.objects.create(
                    hospital=admission.hospital,
                    clearance_task=task,
                )
            elif task_type == ClearanceTask.TaskType.NURSING:
                NursingRecord.objects.create(
                    hospital=admission.hospital,
                    clearance_task=task,
                )
            elif task_type == ClearanceTask.TaskType.TRANSPORT:
                pickup = f"{admission.ward.name} - Bed {admission.bed.bed_number}" if admission.bed else admission.ward.name
                TransportRequest.objects.create(
                    hospital=admission.hospital,
                    clearance_task=task,
                    pickup_location=pickup,
                    destination=case.get_discharge_destination_display(),
                )

            NotificationService.notify_department_roles(
                hospital_id=admission.hospital_id,
                role_names=[TASK_ROLE_MAP[task_type]],
                title=f"New {task_type.title()} Clearance Task",
                message=f"Discharge case {case.case_number} for {admission.patient.full_name} requires {task_type.lower()} clearance.",
                notification_type=Notification.NotificationType.TASK_ASSIGNED,
                severity=Notification.Severity.INFO,
                related_model="ClearanceTask",
                related_id=task.id,
            )

        AuditService.log(
            action="CREATE",
            resource_type="DischargeCase",
            resource_id=str(case.id),
            description=f"Dr. {doctor.full_name} certified medical readiness for {admission.patient.full_name} ({case.case_number}).",
            actor=doctor,
            hospital_id=admission.hospital_id,
            request=request,
        )
        from apps.ai_engine.services import AIEngineService
        try:
            AIEngineService.refresh_case_intelligence(case.id, trigger_escalation=False)
        except Exception:
            pass
        RealtimeBroadcastService.broadcast_hospital_event(
            admission.hospital_id,
            "discharge_initiated",
            {"discharge_case_id": str(case.id), "case_number": case.case_number, "status": case.status},
        )
        return case

    @staticmethod
    @transaction.atomic
    def place_clinical_hold(*, case_id, doctor, reason: str, request=None) -> DischargeCase:
        role_name = get_user_role_name(doctor)
        if role_name not in (ROLE_DOCTOR, ROLE_SUPER_ADMIN):
            raise PermissionDenied("Only an authorized Doctor can place a clinical hold.")
        if not reason or not reason.strip():
            raise ValidationError({"reason": "A clinical hold reason is required."})

        case = DischargeCase.objects.select_for_update().get(id=case_id)
        if case.departed_at:
            raise ValidationError({"status": "Cannot place a clinical hold after patient has departed."})

        now = timezone.now()
        case.clinical_hold = True
        case.clinical_hold_reason = reason.strip()
        case.clinical_hold_by = doctor
        case.clinical_hold_at = now
        case.status = DischargeCase.Status.CLINICAL_HOLD
        case.save(
            update_fields=[
                "clinical_hold",
                "clinical_hold_reason",
                "clinical_hold_by",
                "clinical_hold_at",
                "status",
                "updated_at",
            ]
        )

        ClinicalDecisionLog.objects.create(
            hospital=case.hospital,
            discharge_case=case,
            decision_type=ClinicalDecisionLog.DecisionType.HOLD_PLACED,
            doctor=doctor,
            notes=reason.strip(),
        )

        NotificationService.notify_department_roles(
            hospital_id=case.hospital_id,
            role_names=[ROLE_HOSPITAL_ADMIN, ROLE_NURSE, "BILLING_STAFF", "PHARMACIST", ROLE_TRANSPORT_STAFF],
            title=f"Clinical Hold Placed: {case.case_number}",
            message=f"Dr. {doctor.full_name} placed a clinical hold on {case.admission.patient.full_name}: {reason}",
            notification_type=Notification.NotificationType.CLINICAL_HOLD,
            severity=Notification.Severity.CRITICAL,
            related_model="DischargeCase",
            related_id=case.id,
        )
        AuditService.log(
            action="HOLD",
            resource_type="DischargeCase",
            resource_id=str(case.id),
            description=f"Clinical hold placed on {case.case_number}: {reason}",
            actor=doctor,
            hospital_id=case.hospital_id,
            request=request,
        )
        from apps.ai_engine.services import AIEngineService
        try:
            AIEngineService.refresh_case_intelligence(case.id, trigger_escalation=False)
        except Exception:
            pass
        RealtimeBroadcastService.broadcast_hospital_event(
            case.hospital_id,
            "clinical_hold_placed",
            {"discharge_case_id": str(case.id), "case_number": case.case_number, "reason": reason},
        )
        return case

    @staticmethod
    @transaction.atomic
    def release_clinical_hold(*, case_id, doctor, notes: str = "", request=None) -> DischargeCase:
        role_name = get_user_role_name(doctor)
        if role_name not in (ROLE_DOCTOR, ROLE_SUPER_ADMIN):
            raise PermissionDenied("Only an authorized Doctor can release a clinical hold.")

        case = DischargeCase.objects.select_for_update().get(id=case_id)
        if not case.clinical_hold:
            raise ValidationError({"clinical_hold": "No active clinical hold exists on this discharge case."})

        case.clinical_hold = False
        case.save(update_fields=["clinical_hold", "updated_at"])

        ClinicalDecisionLog.objects.create(
            hospital=case.hospital,
            discharge_case=case,
            decision_type=ClinicalDecisionLog.DecisionType.HOLD_RELEASED,
            doctor=doctor,
            notes=notes or "Clinical hold cleared by physician.",
        )

        case = DischargeWorkflowService.re_evaluate_case_status(case.id)
        AuditService.log(
            action="RELEASE_HOLD",
            resource_type="DischargeCase",
            resource_id=str(case.id),
            description=f"Clinical hold released on {case.case_number}.",
            actor=doctor,
            hospital_id=case.hospital_id,
            request=request,
        )
        from apps.ai_engine.services import AIEngineService
        try:
            AIEngineService.refresh_case_intelligence(case.id, trigger_escalation=False)
        except Exception:
            pass
        RealtimeBroadcastService.broadcast_hospital_event(
            case.hospital_id,
            "clinical_hold_released",
            {"discharge_case_id": str(case.id), "case_number": case.case_number, "status": case.status},
        )
        return case

    @staticmethod
    @transaction.atomic
    def re_evaluate_case_status(case_id) -> DischargeCase:
        case = DischargeCase.objects.select_for_update().get(id=case_id)
        if case.status in (DischargeCase.Status.DEPARTED, DischargeCase.Status.COMPLETED, DischargeCase.Status.CANCELLED):
            return case
        if case.clinical_hold:
            if case.status != DischargeCase.Status.CLINICAL_HOLD:
                case.status = DischargeCase.Status.CLINICAL_HOLD
                case.save(update_fields=["status", "updated_at"])
            return case

        mandatory_incomplete = case.clearance_tasks.filter(is_mandatory=True).exclude(
            status=ClearanceTask.Status.COMPLETED
        ).exists()

        if not mandatory_incomplete:
            case.status = DischargeCase.Status.READY_FOR_DEPARTURE
            if not case.ready_for_departure_at:
                case.ready_for_departure_at = timezone.now()
            case.save(update_fields=["status", "ready_for_departure_at", "updated_at"])
            NotificationService.notify_department_roles(
                hospital_id=case.hospital_id,
                role_names=[ROLE_NURSE, ROLE_TRANSPORT_STAFF, ROLE_HOSPITAL_ADMIN],
                title=f"Ready for Departure: {case.case_number}",
                message=f"All mandatory clearances completed for {case.admission.patient.full_name}.",
                notification_type=Notification.NotificationType.DISCHARGE_READY,
                severity=Notification.Severity.SUCCESS,
                related_model="DischargeCase",
                related_id=case.id,
            )
        else:
            case.status = DischargeCase.Status.CLEARANCE_IN_PROGRESS
            case.save(update_fields=["status", "updated_at"])
        return case

    @staticmethod
    @transaction.atomic
    def confirm_departure(*, case_id, actor, request=None) -> DischargeCase:
        role_name = get_user_role_name(actor)
        if role_name not in (ROLE_SUPER_ADMIN, ROLE_HOSPITAL_ADMIN, ROLE_DOCTOR, ROLE_NURSE, ROLE_TRANSPORT_STAFF):
            raise PermissionDenied("You are not authorized to confirm physical patient departure.")

        case = DischargeCase.objects.select_for_update().select_related("admission__patient").get(id=case_id)
        if case.clinical_hold:
            raise ValidationError(
                {"clinical_hold": "Departure blocked: patient has an active physician clinical hold."}
            )
        if case.departed_at:
            raise ValidationError({"status": "Patient departure has already been confirmed."})

        incomplete = list(
            case.clearance_tasks.filter(is_mandatory=True)
            .exclude(status=ClearanceTask.Status.COMPLETED)
            .values_list("task_type", flat=True)
        )
        if incomplete:
            raise ValidationError(
                {
                    "clearance_tasks": f"Cannot confirm departure. Pending mandatory clearances: {', '.join(incomplete)}."
                }
            )

        now = timezone.now()
        case.departed_at = now
        case.departure_confirmed_by = actor
        case.status = DischargeCase.Status.DEPARTED
        case.save(update_fields=["departed_at", "departure_confirmed_by", "status", "updated_at"])

        admission = Admission.objects.select_for_update().get(id=case.admission_id)
        admission.status = Admission.Status.DISCHARGED
        admission.actual_discharge_at = now
        admission.save(update_fields=["status", "actual_discharge_at", "updated_at"])

        AuditService.log(
            action="DEPART",
            resource_type="DischargeCase",
            resource_id=str(case.id),
            description=f"Confirmed physical departure for {admission.patient.full_name} ({case.case_number}).",
            actor=actor,
            hospital_id=case.hospital_id,
            request=request,
        )
        NotificationService.notify_department_roles(
            hospital_id=case.hospital_id,
            role_names=[ROLE_HOSPITAL_ADMIN, ROLE_NURSE],
            title=f"Patient Departed: {case.case_number}",
            message=f"{admission.patient.full_name} has departed. Bed is ready for release/cleaning.",
            notification_type=Notification.NotificationType.DISCHARGE_COMPLETED,
            severity=Notification.Severity.SUCCESS,
            related_model="DischargeCase",
            related_id=case.id,
        )
        RealtimeBroadcastService.broadcast_hospital_event(
            case.hospital_id,
            "patient_departed",
            {"discharge_case_id": str(case.id), "case_number": case.case_number},
        )
        return case

    @staticmethod
    @transaction.atomic
    def release_bed(*, case_id, actor, target_bed_status: str = Bed.Status.CLEANING, request=None) -> DischargeCase:
        role_name = get_user_role_name(actor)
        if role_name not in (ROLE_SUPER_ADMIN, ROLE_HOSPITAL_ADMIN, ROLE_NURSE):
            raise PermissionDenied("Only Nursing or Admin staff can release a bed after departure.")

        case = DischargeCase.objects.select_for_update().select_related("admission__bed").get(id=case_id)
        if case.clinical_hold:
            raise ValidationError({"clinical_hold": "Cannot release bed while an active clinical hold exists."})
        if not case.departed_at:
            raise ValidationError({"departed_at": "Bed cannot be released before confirmed physical patient departure."})
        if case.bed_released_at:
            raise ValidationError({"bed_released_at": "Bed has already been released for this discharge case."})

        if target_bed_status not in (Bed.Status.CLEANING, Bed.Status.AVAILABLE):
            raise ValidationError({"target_bed_status": "Bed status after release must be CLEANING or AVAILABLE."})

        bed = case.admission.bed
        if bed:
            bed = Bed.objects.select_for_update().get(id=bed.id)
            bed.status = target_bed_status
            if target_bed_status == Bed.Status.AVAILABLE:
                bed.last_cleaned_at = timezone.now()
            bed.save(update_fields=["status", "last_cleaned_at", "updated_at"])

        now = timezone.now()
        case.bed_released_at = now
        case.status = DischargeCase.Status.COMPLETED
        case.save(update_fields=["bed_released_at", "status", "updated_at"])

        AuditService.log(
            action="BED_RELEASE",
            resource_type="DischargeCase",
            resource_id=str(case.id),
            description=f"Released bed after departure for {case.case_number} -> {target_bed_status}.",
            actor=actor,
            hospital_id=case.hospital_id,
            request=request,
        )
        RealtimeBroadcastService.broadcast_hospital_event(
            case.hospital_id,
            "bed_released",
            {
                "discharge_case_id": str(case.id),
                "bed_id": str(bed.id) if bed else None,
                "bed_status": target_bed_status,
            },
        )
        return case

    @staticmethod
    def get_case_timeline(case: DischargeCase) -> list[dict]:
        events: list[dict] = []
        adm = case.admission
        events.append(
            {
                "id": f"adm-{adm.id}",
                "timestamp": adm.admitted_at.isoformat(),
                "category": "ADMISSION",
                "title": "Patient Admitted",
                "detail": f"Admitted to {adm.ward.name} ({adm.bed.bed_number if adm.bed else 'Unassigned Bed'})",
                "actor": adm.attending_doctor.full_name if adm.attending_doctor else "Admitting Team",
                "severity": "info",
            }
        )
        events.append(
            {
                "id": f"ready-{case.id}",
                "timestamp": case.medical_ready_at.isoformat(),
                "category": "CLINICAL",
                "title": "Medical Ready Authorized",
                "detail": case.discharge_summary_notes or "Physician signed medical readiness; 4 clearances launched.",
                "actor": case.authorized_by_doctor.full_name if case.authorized_by_doctor else "Attending Physician",
                "severity": "success",
            }
        )
        for dec in case.clinical_decisions.select_related("doctor").all():
            if dec.decision_type == ClinicalDecisionLog.DecisionType.MEDICAL_READY:
                continue
            events.append(
                {
                    "id": f"dec-{dec.id}",
                    "timestamp": dec.created_at.isoformat(),
                    "category": "CLINICAL_DECISION",
                    "title": dec.decision_type.replace("_", " ").title(),
                    "detail": dec.notes,
                    "actor": dec.doctor.full_name if dec.doctor else "Physician",
                    "severity": "danger" if dec.decision_type == ClinicalDecisionLog.DecisionType.HOLD_PLACED else "success",
                }
            )
        for task in case.clearance_tasks.select_related("assigned_to").all():
            if task.started_at:
                events.append(
                    {
                        "id": f"start-{task.id}",
                        "timestamp": task.started_at.isoformat(),
                        "category": task.task_type,
                        "title": f"{task.task_type.title()} Clearance Started",
                        "detail": task.notes or f"SLA {task.sla_minutes} min window",
                        "actor": task.assigned_to.full_name if task.assigned_to else f"{task.task_type.title()} Desk",
                        "severity": "info",
                    }
                )
            if task.completed_at:
                events.append(
                    {
                        "id": f"done-{task.id}",
                        "timestamp": task.completed_at.isoformat(),
                        "category": task.task_type,
                        "title": f"{task.task_type.title()} Cleared",
                        "detail": task.notes or "Department clearance completed.",
                        "actor": task.assigned_to.full_name if task.assigned_to else f"{task.task_type.title()} Desk",
                        "severity": "success",
                    }
                )
        if case.departed_at:
            events.append(
                {
                    "id": f"depart-{case.id}",
                    "timestamp": case.departed_at.isoformat(),
                    "category": "DEPARTURE",
                    "title": "Physical Patient Departure Confirmed",
                    "detail": f"Destination: {case.discharge_destination}",
                    "actor": case.departure_confirmed_by.full_name if case.departure_confirmed_by else "Exit Team",
                    "severity": "success",
                }
            )
        if case.bed_released_at:
            events.append(
                {
                    "id": f"bed-{case.id}",
                    "timestamp": case.bed_released_at.isoformat(),
                    "category": "BED_TURNOVER",
                    "title": "Bed Released to Turnover",
                    "detail": f"Bed transitioned after verified patient exit",
                    "actor": "Nursing / Bed Control",
                    "severity": "info",
                }
            )
        events.sort(key=lambda item: item["timestamp"])
        return events
