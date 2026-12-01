from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.beds.models import Bed
from apps.beds.permissions import BedPermission
from apps.beds.serializers import BedSerializer
from apps.beds.services import BedService
from apps.core.mixins import HospitalScopedMixin


class BedViewSet(HospitalScopedMixin, viewsets.ModelViewSet):
    queryset = (
        Bed.objects.select_related("hospital", "ward")
        .prefetch_related("admissions__patient", "admissions__discharge_case__clearance_tasks")
        .all()
    )
    serializer_class = BedSerializer
    permission_classes = [BedPermission]
    filterset_fields = ["hospital", "ward", "bed_type", "status", "is_active"]
    search_fields = ["bed_number", "ward__name", "ward__code"]

    def perform_create(self, serializer):
        hospital_id = self.resolve_hospital_id_for_write(serializer)
        serializer.save(hospital_id=hospital_id)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        hospital_id = self.get_active_hospital_id()
        return Response(BedService.get_summary(hospital_id=hospital_id))

    @action(detail=True, methods=["post"], url_path="transition-status")
    def transition_status(self, request, pk=None):
        bed = self.get_object()
        new_status = request.data.get("status")
        updated = BedService.transition_status(
            bed.id, new_status, actor=request.user, request=request
        )
        return Response(BedSerializer(updated).data)
