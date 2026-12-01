from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.clearances.models import ClearanceTask
from apps.clearances.permissions import ClearancePermission
from apps.clearances.serializers import ClearanceTaskSerializer, UpdateClearanceTaskSerializer
from apps.clearances.services import ClearanceService
from apps.core.mixins import HospitalScopedMixin


class ClearanceTaskViewSet(HospitalScopedMixin, viewsets.ReadOnlyModelViewSet):
    queryset = ClearanceTask.objects.select_related(
        "hospital",
        "discharge_case__admission__patient",
        "discharge_case__admission__ward",
        "discharge_case__admission__bed",
        "department",
        "assigned_to",
    ).all()
    serializer_class = ClearanceTaskSerializer
    permission_classes = [ClearancePermission]
    filterset_fields = ["hospital", "discharge_case", "department", "task_type", "status", "assigned_to"]
    search_fields = [
        "discharge_case__case_number",
        "discharge_case__admission__patient__first_name",
        "discharge_case__admission__patient__last_name",
        "discharge_case__admission__patient__mrn",
    ]
    ordering_fields = ["due_at", "status", "task_type", "created_at"]

    @action(detail=True, methods=["post"], url_path="update-status")
    def update_status(self, request, pk=None):
        task = self.get_object()
        serializer = UpdateClearanceTaskSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = ClearanceService.update_task_status(
            task_id=task.id,
            actor=request.user,
            new_status=serializer.validated_data["status"],
            delay_reason=serializer.validated_data.get("delay_reason"),
            notes=serializer.validated_data.get("notes"),
            assigned_to_id=serializer.validated_data.get("assigned_to"),
            request=request,
        )
        return Response(ClearanceTaskSerializer(updated).data)

    @action(detail=True, methods=["post"])
    def claim(self, request, pk=None):
        task = self.get_object()
        updated = ClearanceService.claim_task(task_id=task.id, actor=request.user, request=request)
        return Response(ClearanceTaskSerializer(updated).data)

    @action(detail=False, methods=["post"], url_path="check-overdue")
    def check_overdue(self, request):
        hospital_id = self.get_active_hospital_id()
        count = ClearanceService.flag_overdue_tasks(hospital_id=hospital_id)
        return Response({"flagged_overdue": count})

    @action(detail=False, methods=["post"], url_path="bulk-escalate")
    def bulk_escalate(self, request):
        from apps.audit.services import AuditService
        from apps.core.permissions import ROLE_HOSPITAL_ADMIN, ROLE_SUPER_ADMIN, get_user_role_name
        from apps.discharges.services import TASK_ROLE_MAP
        from apps.notifications.models import Notification
        from apps.notifications.services import NotificationService
        from django.utils import timezone
        from rest_framework.exceptions import PermissionDenied

        if get_user_role_name(request.user) not in (ROLE_SUPER_ADMIN, ROLE_HOSPITAL_ADMIN):
            raise PermissionDenied("Only Admins can trigger bulk supervisor escalations.")

        hospital_id = self.get_active_hospital_id()
        ClearanceService.flag_overdue_tasks(hospital_id=hospital_id)
        now = timezone.now()
        overdue_qs = ClearanceTask.objects.filter(
            status=ClearanceTask.Status.OVERDUE
        ).select_related("discharge_case__admission__patient")
        if hospital_id:
            overdue_qs = overdue_qs.filter(hospital_id=hospital_id)

        escalated = 0
        for task in overdue_qs:
            task.escalation_level += 1
            task.save(update_fields=["escalation_level", "updated_at"])
            escalated += 1
            NotificationService.notify_department_roles(
                hospital_id=task.hospital_id,
                role_names=[TASK_ROLE_MAP[task.task_type], ROLE_HOSPITAL_ADMIN],
                title=f"Supervisor Escalation L{task.escalation_level}: {task.task_type}",
                message=f"Urgent supervisor review requested for {task.discharge_case.case_number} ({task.discharge_case.admission.patient.full_name}).",
                notification_type=Notification.NotificationType.TASK_OVERDUE,
                severity=Notification.Severity.CRITICAL,
                related_model="ClearanceTask",
                related_id=task.id,
            )

        AuditService.log(
            action="ESCALATE",
            resource_type="ClearanceTask",
            description=f"Triggered supervisor escalation for {escalated} overdue clearance task(s).",
            actor=request.user,
            hospital_id=hospital_id,
            request=request,
        )
        return Response({"escalated_count": escalated, "timestamp": now.isoformat()})
