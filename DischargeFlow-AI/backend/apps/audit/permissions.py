from rest_framework.permissions import BasePermission
from apps.core.permissions import ROLE_AUDITOR, ROLE_HOSPITAL_ADMIN, ROLE_SUPER_ADMIN, get_user_role_name


class AuditReadPermission(BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return get_user_role_name(request.user) in (
            ROLE_SUPER_ADMIN,
            ROLE_HOSPITAL_ADMIN,
            ROLE_AUDITOR,
        )
