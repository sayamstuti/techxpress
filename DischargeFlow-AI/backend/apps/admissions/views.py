from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.admissions.models import Admission
from apps.admissions.permissions import AdmissionPermission
from apps.admissions.serializers import AdmissionSerializer
from apps.admissions.services import AdmissionService
from apps.core.mixins import HospitalScopedMixin


class AdmissionViewSet(HospitalScopedMixin, viewsets.ModelViewSet):
    queryset = Admission.objects.select_related(
        "hospital", "patient", "ward", "bed", "attending_doctor", "admitting_department", "discharge_case"
    ).all()
    serializer_class = AdmissionSerializer
    permission_classes = [AdmissionPermission]
    filterset_fields = ["hospital", "status", "ward", "acuity_level", "admission_type", "attending_doctor"]
    search_fields = ["admission_number", "patient__first_name", "patient__last_name", "patient__mrn", "diagnosis"]
    ordering_fields = ["admitted_at", "expected_discharge_at", "acuity_level"]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        hospital_id = self.resolve_hospital_id_for_write(serializer)
        admission = AdmissionService.create_admission(
            hospital_id=hospital_id,
            data=serializer.validated_data,
            actor=request.user,
            request=request,
        )
        return Response(AdmissionSerializer(admission).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="transfer-bed")
    def transfer_bed(self, request, pk=None):
        admission = self.get_object()
        new_bed_id = request.data.get("bed_id")
        if not new_bed_id:
            return Response({"error": {"message": "bed_id is required."}}, status=status.HTTP_400_BAD_REQUEST)
        updated = AdmissionService.transfer_bed(
            admission_id=admission.id,
            new_bed_id=new_bed_id,
            actor=request.user,
            request=request,
        )
        return Response(AdmissionSerializer(updated).data)
