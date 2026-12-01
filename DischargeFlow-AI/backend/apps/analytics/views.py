from drf_spectacular.utils import extend_schema
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.analytics.services import AnalyticsService
from apps.core.permissions import ROLE_SUPER_ADMIN, get_user_role_name


class DashboardAnalyticsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: serializers.DictField()})
    def get(self, request):
        user = request.user
        role = get_user_role_name(user)
        hospital_id = user.hospital_id
        if role == ROLE_SUPER_ADMIN and request.query_params.get("hospital"):
            hospital_id = request.query_params.get("hospital")
        data = AnalyticsService.get_dashboard_metrics(hospital_id=hospital_id)
        return Response(data)


class ShiftHandoffBriefingView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: serializers.DictField()})
    def get(self, request):
        user = request.user
        role = get_user_role_name(user)
        hospital_id = user.hospital_id
        if role == ROLE_SUPER_ADMIN and request.query_params.get("hospital"):
            hospital_id = request.query_params.get("hospital")
        return Response(AnalyticsService.get_shift_handoff_briefing(hospital_id=hospital_id))


class AnalyticsLeaderboardView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: serializers.DictField()})
    def get(self, request):
        user = request.user
        role = get_user_role_name(user)
        hospital_id = user.hospital_id
        if role == ROLE_SUPER_ADMIN and request.query_params.get("hospital"):
            hospital_id = request.query_params.get("hospital")
        return Response(AnalyticsService.get_operational_leaderboard(hospital_id=hospital_id))
