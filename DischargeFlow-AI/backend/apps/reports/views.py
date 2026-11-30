from drf_spectacular.utils import extend_schema
from rest_framework import permissions, serializers, viewsets
from rest_framework.views import APIView

from apps.core.mixins import HospitalScopedMixin
from apps.core.permissions import ROLE_SUPER_ADMIN, get_user_role_name
from apps.reports.models import ReportExportLog
from apps.reports.services import ReportService


class ReportExportLogSerializer(serializers.ModelSerializer):
    generated_by_name = serializers.SerializerMethodField()

    class Meta:
        model = ReportExportLog
        fields = ["id", "hospital", "generated_by", "generated_by_name", "report_type", "export_format", "row_count", "created_at"]

    def get_generated_by_name(self, obj):
        return obj.generated_by.full_name if obj.generated_by else None


class ReportExportLogViewSet(HospitalScopedMixin, viewsets.ReadOnlyModelViewSet):
    queryset = ReportExportLog.objects.select_related("generated_by").all()
    serializer_class = ReportExportLogSerializer
    permission_classes = [permissions.IsAuthenticated]


class ExportDischargesCSVView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: bytes})
    def get(self, request):
        hospital_id = request.user.hospital_id
        if get_user_role_name(request.user) == ROLE_SUPER_ADMIN and request.query_params.get("hospital"):
            hospital_id = request.query_params.get("hospital")
        return ReportService.export_discharges_csv(hospital_id=hospital_id, user=request.user, request=request)


class ExportExecutivePDFView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: bytes})
    def get(self, request):
        hospital_id = request.user.hospital_id
        if get_user_role_name(request.user) == ROLE_SUPER_ADMIN and request.query_params.get("hospital"):
            hospital_id = request.query_params.get("hospital")
        return ReportService.export_executive_pdf(hospital_id=hospital_id, user=request.user, request=request)
