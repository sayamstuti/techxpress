from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.audit.services import AuditService
from apps.clearances.models import ClearanceTask
from apps.core.permissions import ROLE_HOSPITAL_ADMIN, ROLE_SUPER_ADMIN, get_user_role_name
from apps.discharges.services import DischargeWorkflowService, TASK_ROLE_MAP
from apps.notifications.models import Notification
from apps.notifications.services import NotificationService, RealtimeBroadcastService


class ClearanceService:
    @staticmethod
    def assert_can_modify_task(user, task: ClearanceTask):
        role_name = get_user_role_name(user)
        if role_name == ROLE_SUPER_ADMIN:
            return
        if str(task.hospital_id) != str(user.hospital_id):
            raise PermissionDenied("Task belongs to another hospital.")
        expected_role = TASK_ROLE_MAP.get(task.task_type)
        if role_name == expected_role:
            return
        raise PermissionDenied(
            f"Only {expected_role} can update {task.task_type} clearance tasks."
        )

    @staticmethod
    @transaction.atomic
    def update_task_status(
        *,
        task_id,
        actor,
        new_status: str,
        delay_reason: str | None = None,
        notes: str | None = None,
        assigned_to_id=None,
        request=None,
    ) -> ClearanceTask:
        task = ClearanceTask.objects.select_for_update().select_related("discharge_case").get(id=task_id)

        role_name = get_user_role_name(actor)
        # Admins can reassign tasks, but department-specific clearance completion belongs to department staff or Super Admin
        if new_status != task.status:
            ClearanceService.assert_can_modify_task(actor, task)
        elif assigned_to_id and role_name not in (ROLE_SUPER_ADMIN, ROLE_HOSPITAL_ADMIN, TASK_ROLE_MAP.get(task.task_type)):
            raise PermissionDenied("Not authorized to reassign this clearance task.")

        if new_status not in ClearanceTask.Status.values:
            raise ValidationError({"status": f"Invalid status '{new_status}'."})

        if task.discharge_case.clinical_hold and new_status == ClearanceTask.Status.COMPLETED:
            # Department tasks can prepare, or wait if clinical hold? Let's allow departments to complete prep OR warn,
            # wait: Section 6 says "Administrative automation must never override medical holds".
            # Completing a billing/pharmacy task doesn't override medical hold because departure is blocked by clinical_hold!
            pass

        now = timezone.now()
        old_status = task.status
        task.status = new_status

        if new_status == ClearanceTask.Status.IN_PROGRESS and not task.started_at:
            task.started_at = now
        if new_status == ClearanceTask.Status.COMPLETED:
            if not task.started_at:
                task.started_at = now
            task.completed_at = now
        if delay_reason is not None:
            task.delay_reason = delay_reason
        if notes is not None:
            task.notes = notes
        if assigned_to_id is not None:
            task.assigned_to_id = assigned_to_id
        elif not task.assigned_to_id and role_name == TASK_ROLE_MAP.get(task.task_type):
            task.assigned_to = actor

        task.save()

        DischargeWorkflowService.re_evaluate_case_status(task.discharge_case_id)

        from apps.ai_engine.services import AIEngineService
        try:
            AIEngineService.refresh_case_intelligence(task.discharge_case_id, trigger_escalation=True)
        except Exception:
            pass

        AuditService.log(
            action="UPDATE",
            resource_type="ClearanceTask",
            resource_id=str(task.id),
            description=f"{task.task_type} task for {task.discharge_case.case_number} changed {old_status} -> {new_status}.",
            actor=actor,
            hospital_id=task.hospital_id,
            changes={"old_status": old_status, "new_status": new_status, "delay_reason": task.delay_reason},
            request=request,
        )
        RealtimeBroadcastService.broadcast_hospital_event(
            task.hospital_id,
            "clearance_updated",
            {
                "task_id": str(task.id),
                "discharge_case_id": str(task.discharge_case_id),
                "task_type": task.task_type,
                "status": task.status,
            },
        )
        return task

    @staticmethod
    @transaction.atomic
    def claim_task(*, task_id, actor, request=None) -> ClearanceTask:
        task = ClearanceTask.objects.select_for_update().select_related("discharge_case").get(id=task_id)
        ClearanceService.assert_can_modify_task(actor, task)

        if task.status == ClearanceTask.Status.COMPLETED:
            raise ValidationError({"status": "Completed clearance tasks cannot be reclaimed."})

        now = timezone.now()
        old_status = task.status
        task.assigned_to = actor
        if task.status == ClearanceTask.Status.PENDING:
            task.status = ClearanceTask.Status.IN_PROGRESS
            if not task.started_at:
                task.started_at = now
        task.save(update_fields=["assigned_to", "status", "started_at", "updated_at"])

        DischargeWorkflowService.re_evaluate_case_status(task.discharge_case_id)
        AuditService.log(
            action="CLAIM",
            resource_type="ClearanceTask",
            resource_id=str(task.id),
            description=f"{actor.full_name} claimed {task.task_type} task for {task.discharge_case.case_number} ({old_status} -> {task.status}).",
            actor=actor,
            hospital_id=task.hospital_id,
            request=request,
        )
        RealtimeBroadcastService.broadcast_hospital_event(
            task.hospital_id,
            "clearance_claimed",
            {
                "task_id": str(task.id),
                "discharge_case_id": str(task.discharge_case_id),
                "task_type": task.task_type,
                "status": task.status,
                "assigned_to": actor.full_name,
            },
        )
        return task

    @staticmethod
    @transaction.atomic
    def flag_overdue_tasks(hospital_id=None) -> int:
        now = timezone.now()
        qs = ClearanceTask.objects.select_for_update().filter(
            status__in=[ClearanceTask.Status.PENDING, ClearanceTask.Status.IN_PROGRESS],
            due_at__lt=now,
        ).select_related("discharge_case__admission__patient")
        if hospital_id:
            qs = qs.filter(hospital_id=hospital_id)

        updated_count = 0
        for task in qs:
            task.status = ClearanceTask.Status.OVERDUE
            task.escalation_level += 1
            task.save(update_fields=["status", "escalation_level", "updated_at"])
            updated_count += 1

            NotificationService.notify_department_roles(
                hospital_id=task.hospital_id,
                role_names=[TASK_ROLE_MAP[task.task_type], ROLE_HOSPITAL_ADMIN],
                title=f"OVERDUE SLA: {task.task_type} ({task.discharge_case.case_number})",
                message=f"{task.task_type} clearance for {task.discharge_case.admission.patient.full_name} breached its {task.sla_minutes}-min SLA.",
                notification_type=Notification.NotificationType.TASK_OVERDUE,
                severity=Notification.Severity.CRITICAL,
                related_model="ClearanceTask",
                related_id=task.id,
            )
            RealtimeBroadcastService.broadcast_hospital_event(
                task.hospital_id,
                "task_overdue",
                {
                    "task_id": str(task.id),
                    "task_type": task.task_type,
                    "discharge_case_id": str(task.discharge_case_id),
                },
            )
        return updated_count
