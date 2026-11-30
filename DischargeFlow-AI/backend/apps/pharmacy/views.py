from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.mixins import HospitalScopedMixin
from apps.pharmacy.models import PharmacyRecord
from apps.pharmacy.permissions import PharmacyPermission
from apps.pharmacy.serializers import PharmacyRecordSerializer
from apps.pharmacy.services import PharmacyService


class PharmacyRecordViewSet(HospitalScopedMixin, viewsets.ModelViewSet):
    queryset = PharmacyRecord.objects.select_related(
        "hospital",
        "clearance_task__discharge_case__admission__patient",
        "verified_by",
    ).all()
    serializer_class = PharmacyRecordSerializer
    permission_classes = [PharmacyPermission]
    http_method_names = ["get", "patch", "put", "post", "head", "options"]
    filterset_fields = ["hospital", "medications_reconciled", "discharge_meds_dispensed"]
    search_fields = [
        "clearance_task__discharge_case__case_number",
        "clearance_task__discharge_case__admission__patient__first_name",
        "clearance_task__discharge_case__admission__patient__last_name",
    ]

    def update(self, request, *args, **kwargs):
        record = self.get_object()
        serializer = self.get_serializer(record, data=request.data, partial=kwargs.get("partial", False))
        serializer.is_valid(raise_exception=True)
        updated = PharmacyService.update_pharmacy_record(
            record.id, {**serializer.validated_data, "delay_reason": request.data.get("delay_reason")}, actor=request.user, request=request
        )
        return Response(PharmacyRecordSerializer(updated).data)

    @action(detail=True, methods=["post"])
    def clear(self, request, pk=None):
        record = self.get_object()
        payload = {
            **request.data,
            "medications_reconciled": True,
            "discharge_meds_dispensed": True,
            "patient_counseled": True,
        }
        updated = PharmacyService.update_pharmacy_record(record.id, payload, actor=request.user, request=request)
        return Response(PharmacyRecordSerializer(updated).data)
