from rest_framework import viewsets
from apps.core.mixins import HospitalScopedMixin
from apps.core.permissions import ROLE_SUPER_ADMIN, get_user_role_name
from apps.hospitals.models import Hospital, Ward
from apps.hospitals.permissions import HospitalPermission
from apps.hospitals.serializers import HospitalSerializer, WardSerializer


class HospitalViewSet(viewsets.ModelViewSet):
    serializer_class = HospitalSerializer
    permission_classes = [HospitalPermission]
    search_fields = ["name", "code", "city"]
    filterset_fields = ["is_active", "city", "state"]

    def get_queryset(self):
        user = self.request.user
        if get_user_role_name(user) == ROLE_SUPER_ADMIN:
            return Hospital.objects.all()
        if getattr(user, "hospital_id", None):
            return Hospital.objects.filter(id=user.hospital_id)
        return Hospital.objects.none()


class WardViewSet(HospitalScopedMixin, viewsets.ModelViewSet):
    queryset = Ward.objects.select_related("hospital").all()
    serializer_class = WardSerializer
    permission_classes = [HospitalPermission]
    filterset_fields = ["hospital", "ward_type", "is_active"]
    search_fields = ["name", "code", "floor"]

    def perform_create(self, serializer):
        hospital_id = self.resolve_hospital_id_for_write(serializer)
        serializer.save(hospital_id=hospital_id)
