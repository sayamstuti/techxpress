from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.audit.services import AuditService
from apps.core.mixins import HospitalScopedMixin
from apps.patients.models import Patient
from apps.patients.permissions import PatientPermission
from apps.patients.serializers import PatientSerializer


class PatientViewSet(HospitalScopedMixin, viewsets.ModelViewSet):
    queryset = Patient.objects.select_related("hospital").prefetch_related("admissions").all()
    serializer_class = PatientSerializer
    permission_classes = [PatientPermission]
    filterset_fields = ["hospital", "gender", "blood_group"]
    search_fields = ["mrn", "first_name", "last_name", "phone", "email", "insurance_policy_number"]
    ordering_fields = ["created_at", "last_name", "date_of_birth"]

    def perform_create(self, serializer):
        hospital_id = self.resolve_hospital_id_for_write(serializer)
        patient = serializer.save(hospital_id=hospital_id)
        AuditService.log(
            action="CREATE",
            resource_type="Patient",
            resource_id=str(patient.id),
            description=f"Registered patient {patient.full_name} ({patient.mrn}).",
            actor=self.request.user,
            hospital_id=hospital_id,
            request=self.request,
        )

    def perform_update(self, serializer):
        patient = serializer.save()
        AuditService.log(
            action="UPDATE",
            resource_type="Patient",
            resource_id=str(patient.id),
            description=f"Updated patient {patient.full_name} ({patient.mrn}).",
            actor=self.request.user,
            hospital_id=patient.hospital_id,
            request=self.request,
        )

    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        patient = self.get_object()
        admissions = patient.admissions.select_related(
            "ward", "bed", "attending_doctor", "discharge_case"
        ).order_by("-admitted_at")
        data = [
            {
                "id": str(a.id),
                "admission_number": a.admission_number,
                "status": a.status,
                "ward": a.ward.name if a.ward else None,
                "bed": a.bed.bed_number if a.bed else None,
                "attending_doctor": a.attending_doctor.full_name if a.attending_doctor else None,
                "discharge_case_id": str(dc.id) if (dc := getattr(a, "discharge_case", None)) else None,
                "diagnosis": a.diagnosis,
                "admitted_at": a.admitted_at,
                "actual_discharge_at": a.actual_discharge_at,
            }
            for a in admissions
        ]
        return Response({"patient": PatientSerializer(patient).data, "admissions": data})
