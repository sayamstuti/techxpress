from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.mixins import HospitalScopedMixin
from apps.nursing.models import NursingRecord
from apps.nursing.permissions import NursingPermission
from apps.nursing.serializers import NursingRecordSerializer
from apps.nursing.services import NursingService


class NursingRecordViewSet(HospitalScopedMixin, viewsets.ModelViewSet):
    queryset = NursingRecord.objects.select_related(
        "hospital",
        "clearance_task__discharge_case__admission__patient",
        "clearance_task__discharge_case__admission__ward",
        "clearance_task__discharge_case__admission__bed",
        "prepared_by",
    ).all()
    serializer_class = NursingRecordSerializer
    permission_classes = [NursingPermission]
    http_method_names = ["get", "patch", "put", "post", "head", "options"]
    filterset_fields = ["hospital", "vitals_stable", "iv_lines_removed"]
    search_fields = [
        "clearance_task__discharge_case__case_number",
        "clearance_task__discharge_case__admission__patient__first_name",
        "clearance_task__discharge_case__admission__patient__last_name",
    ]

    def update(self, request, *args, **kwargs):
        record = self.get_object()
        serializer = self.get_serializer(record, data=request.data, partial=kwargs.get("partial", False))
        serializer.is_valid(raise_exception=True)
        updated = NursingService.update_nursing_record(
            record.id, {**serializer.validated_data, "delay_reason": request.data.get("delay_reason")}, actor=request.user, request=request
        )
        return Response(NursingRecordSerializer(updated).data)

    @action(detail=True, methods=["post"])
    def clear(self, request, pk=None):
        record = self.get_object()
        payload = {
            **request.data,
            "iv_lines_removed": True,
            "vitals_stable": True,
            "discharge_instructions_given": True,
            "belongings_returned": True,
            "wound_care_reviewed": True,
        }
        updated = NursingService.update_nursing_record(record.id, payload, actor=request.user, request=request)
        return Response(NursingRecordSerializer(updated).data)
