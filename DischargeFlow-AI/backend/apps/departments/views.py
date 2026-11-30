from rest_framework import viewsets
from apps.core.mixins import HospitalScopedMixin
from apps.departments.models import Department
from apps.departments.permissions import DepartmentPermission
from apps.departments.serializers import DepartmentSerializer


class DepartmentViewSet(HospitalScopedMixin, viewsets.ModelViewSet):
    queryset = Department.objects.select_related("hospital", "head").all()
    serializer_class = DepartmentSerializer
    permission_classes = [DepartmentPermission]
    filterset_fields = ["hospital", "department_type", "is_active"]
    search_fields = ["name", "code"]

    def perform_create(self, serializer):
        hospital_id = self.resolve_hospital_id_for_write(serializer)
        serializer.save(hospital_id=hospital_id)
