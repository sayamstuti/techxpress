from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.beds.models import Bed
from apps.core.mixins import HospitalScopedMixin
from apps.discharges.models import DischargeCase
from apps.discharges.permissions import DischargePermission
from apps.discharges.serializers import DischargeCaseSerializer, InitiateDischargeSerializer
from apps.discharges.services import DischargeWorkflowService


class DischargeCaseViewSet(HospitalScopedMixin, viewsets.ReadOnlyModelViewSet):
    queryset = (
        DischargeCase.objects.select_related(
            "hospital",
            "admission__patient",
            "admission__ward",
            "admission__bed",
            "authorized_by_doctor",
            "clinical_hold_by",
            "departure_confirmed_by",
        )
        .prefetch_related("clearance_tasks__department", "clearance_tasks__assigned_to", "clinical_decisions__doctor")
        .all()
    )
    serializer_class = DischargeCaseSerializer
    permission_classes = [DischargePermission]
    filterset_fields = ["hospital", "status", "clinical_hold", "discharge_destination"]
    search_fields = [
        "case_number",
        "admission__admission_number",
        "admission__patient__first_name",
        "admission__patient__last_name",
        "admission__patient__mrn",
    ]
    ordering_fields = ["medical_ready_at", "status", "ai_risk_score"]

    @action(detail=False, methods=["post"])
    def initiate(self, request):
        serializer = InitiateDischargeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        case = DischargeWorkflowService.initiate_discharge_case(
            admission_id=serializer.validated_data["admission_id"],
            doctor=request.user,
            discharge_destination=serializer.validated_data["discharge_destination"],
            discharge_summary_notes=serializer.validated_data["discharge_summary_notes"],
            request=request,
        )
        return Response(DischargeCaseSerializer(case).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="place-hold")
    def place_hold(self, request, pk=None):
        case = self.get_object()
        updated = DischargeWorkflowService.place_clinical_hold(
            case_id=case.id,
            doctor=request.user,
            reason=request.data.get("reason", ""),
            request=request,
        )
        return Response(DischargeCaseSerializer(updated).data)

    @action(detail=True, methods=["post"], url_path="release-hold")
    def release_hold(self, request, pk=None):
        case = self.get_object()
        updated = DischargeWorkflowService.release_clinical_hold(
            case_id=case.id,
            doctor=request.user,
            notes=request.data.get("notes", ""),
            request=request,
        )
        return Response(DischargeCaseSerializer(updated).data)

    @action(detail=True, methods=["post"], url_path="confirm-departure")
    def confirm_departure(self, request, pk=None):
        case = self.get_object()
        updated = DischargeWorkflowService.confirm_departure(
            case_id=case.id,
            actor=request.user,
            request=request,
        )
        return Response(DischargeCaseSerializer(updated).data)

    @action(detail=True, methods=["post"], url_path="release-bed")
    def release_bed(self, request, pk=None):
        case = self.get_object()
        target_status = request.data.get("target_bed_status", Bed.Status.CLEANING)
        updated = DischargeWorkflowService.release_bed(
            case_id=case.id,
            actor=request.user,
            target_bed_status=target_status,
            request=request,
        )
        return Response(DischargeCaseSerializer(updated).data)

    @action(detail=True, methods=["get"])
    def timeline(self, request, pk=None):
        case = self.get_object()
        return Response({"case_number": case.case_number, "events": DischargeWorkflowService.get_case_timeline(case)})
