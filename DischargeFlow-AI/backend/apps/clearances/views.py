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

    @action(detail=False, methods=["post"], url_path="check-overdue")
    def check_overdue(self, request):
        hospital_id = self.get_active_hospital_id()
        count = ClearanceService.flag_overdue_tasks(hospital_id=hospital_id)
        return Response({"flagged_overdue": count})
