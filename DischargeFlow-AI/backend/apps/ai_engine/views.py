from drf_spectacular.utils import extend_schema
from rest_framework import permissions, serializers as drf_serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.ai_engine.models import MLModelVersion, PredictionRecord
from apps.ai_engine.serializers import MLModelVersionSerializer, PredictionRecordSerializer
from apps.ai_engine.services import (
    AIEngineService,
    BottleneckAnalysisService,
    CompletionTimeService,
    ModelManagementService,
    RecommendationService,
    SimulationService,
)
from apps.core.mixins import HospitalScopedMixin
from apps.core.permissions import (
    IsSuperOrHospitalAdmin,
    ROLE_DOCTOR,
    ROLE_HOSPITAL_ADMIN,
    ROLE_NURSE,
    ROLE_SUPER_ADMIN,
    get_user_role_name,
)
from apps.discharges.models import DischargeCase


def _resolve_hospital_id(request):
    hospital_id = request.user.hospital_id
    if get_user_role_name(request.user) == ROLE_SUPER_ADMIN and request.query_params.get("hospital"):
        hospital_id = request.query_params.get("hospital")
    return hospital_id


def _get_scoped_case(request, case_id):
    if not case_id:
        raise ValidationError({"discharge_case_id": "discharge_case_id is required."})
    qs = DischargeCase.objects.select_related("admission__ward", "admission__patient").prefetch_related("clearance_tasks")
    if get_user_role_name(request.user) != ROLE_SUPER_ADMIN:
        qs = qs.filter(hospital_id=request.user.hospital_id)
    case = qs.filter(id=case_id).first()
    if not case:
        raise ValidationError({"discharge_case_id": "Discharge case not found in your hospital scope."})
    return case


class PredictionRecordViewSet(HospitalScopedMixin, viewsets.ReadOnlyModelViewSet):
    queryset = PredictionRecord.objects.select_related(
        "discharge_case__admission__patient", "model_version"
    ).all()
    serializer_class = PredictionRecordSerializer
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ["hospital", "discharge_case", "risk_level", "predicted_bottleneck_department"]

    @action(detail=False, methods=["post"], url_path="predict-case")
    def predict_case(self, request):
        case = _get_scoped_case(request, request.data.get("discharge_case_id"))
        prediction = AIEngineService.predict_discharge_case(case)
        return Response(PredictionRecordSerializer(prediction).data, status=status.HTTP_201_CREATED)


class PredictDelayView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: PredictionRecordSerializer(many=True)})
    def get(self, request):
        qs = PredictionRecord.objects.select_related("discharge_case__admission__patient", "model_version")
        hospital_id = _resolve_hospital_id(request)
        if hospital_id:
            qs = qs.filter(hospital_id=hospital_id)
        case_id = request.query_params.get("discharge_case_id")
        if case_id:
            qs = qs.filter(discharge_case_id=case_id)
        return Response({"results": PredictionRecordSerializer(qs[:25], many=True).data})

    @extend_schema(request=drf_serializers.DictField(), responses={201: PredictionRecordSerializer})
    def post(self, request):
        case = _get_scoped_case(request, request.data.get("discharge_case_id"))
        prediction = AIEngineService.predict_discharge_case(case)
        return Response(PredictionRecordSerializer(prediction).data, status=status.HTTP_201_CREATED)


class BottleneckAnalysisView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: drf_serializers.DictField()})
    def get(self, request):
        hospital_id = _resolve_hospital_id(request)
        bottlenecks = BottleneckAnalysisService.get_department_bottlenecks(hospital_id=hospital_id)
        process_mining = AIEngineService.run_process_mining(hospital_id=hospital_id)
        return Response(
            {
                "primary_bottleneck": bottlenecks[0] if bottlenecks else None,
                "department_bottlenecks": bottlenecks,
                "process_mining": process_mining,
                "disclaimer": "Operational estimate only. Does not authorize medical discharge.",
            }
        )


class EstimatedCompletionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: drf_serializers.DictField()})
    def get(self, request):
        case_id = request.query_params.get("discharge_case_id")
        if case_id:
            case = _get_scoped_case(request, case_id)
            return Response(CompletionTimeService.estimate_case_completion(case))
        hospital_id = _resolve_hospital_id(request)
        return Response(
            {
                "cases": CompletionTimeService.get_hospital_completion_estimates(hospital_id=hospital_id),
                "disclaimer": "Operational estimate only. Does not authorize medical discharge.",
            }
        )


class AIRecommendationsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: drf_serializers.DictField()})
    def get(self, request):
        case_id = request.query_params.get("discharge_case_id")
        if case_id:
            case = _get_scoped_case(request, case_id)
            pred = case.predictions.first()
            delay_prob = pred.delay_probability if pred else ((case.ai_risk_score or 0.0) / 100.0)
            bottleneck = pred.predicted_bottleneck_department if pred else "BILLING"
            recs = RecommendationService.generate_case_recommendations(case, delay_prob, bottleneck)
            return Response(
                {
                    "discharge_case_id": str(case.id),
                    "recommendations": recs,
                    "disclaimer": "Operational estimate only. Does not authorize medical discharge.",
                }
            )
        hospital_id = _resolve_hospital_id(request)
        return Response(RecommendationService.get_hospital_recommendations(hospital_id=hospital_id))


class ModelPerformanceView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [IsSuperOrHospitalAdmin()]
        return [permissions.IsAuthenticated()]

    @extend_schema(responses={200: drf_serializers.DictField()})
    def get(self, request):
        return Response(ModelManagementService.get_model_performance())

    @extend_schema(request=None, responses={200: drf_serializers.DictField()})
    def post(self, request):
        summary = AIEngineService.train_and_register_models()
        return Response(summary, status=status.HTTP_200_OK)


class BottleneckOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: drf_serializers.DictField()})
    def get(self, request):
        return Response(AIEngineService.get_bottleneck_and_forecast_overview(hospital_id=_resolve_hospital_id(request)))


class TrainModelsView(APIView):
    permission_classes = [IsSuperOrHospitalAdmin]

    @extend_schema(request=None, responses={200: drf_serializers.DictField()})
    def post(self, request):
        summary = AIEngineService.train_and_register_models()
        return Response(summary, status=status.HTTP_200_OK)


class CapacitySimulationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(request=drf_serializers.DictField(), responses={200: drf_serializers.DictField()})
    def post(self, request):
        def _clamp_int(key, lo, hi, default=0):
            try:
                val = int(request.data.get(key, default))
            except (TypeError, ValueError):
                raise ValidationError({key: "Must be an integer."})
            return max(lo, min(hi, val))

        result = SimulationService.simulate_capacity_scenario(
            hospital_id=_resolve_hospital_id(request),
            extra_transport_escorts=_clamp_int("extra_transport_escorts", 0, 10, 0),
            billing_speedup_pct=_clamp_int("billing_speedup_pct", 0, 50, 0),
            pharmacy_speedup_pct=_clamp_int("pharmacy_speedup_pct", 0, 50, 0),
            surge_load_pct=_clamp_int("surge_load_pct", -30, 60, 0),
        )
        return Response(result, status=status.HTTP_200_OK)


class BatchTriageView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(request=None, responses={200: drf_serializers.DictField()})
    def post(self, request):
        role = get_user_role_name(request.user)
        if role not in (ROLE_SUPER_ADMIN, ROLE_HOSPITAL_ADMIN, ROLE_DOCTOR, ROLE_NURSE):
            raise PermissionDenied("Only Clinical Staff or Admins can trigger hospital-wide AI batch triage.")
        return Response(
            AIEngineService.batch_triage_hospital(
                hospital_id=_resolve_hospital_id(request),
                actor=request.user,
                request=request,
            ),
            status=status.HTTP_200_OK,
        )


class MLModelVersionViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = MLModelVersion.objects.all()
    serializer_class = MLModelVersionSerializer
    permission_classes = [permissions.IsAuthenticated]
