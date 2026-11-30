from rest_framework.permissions import BasePermission, SAFE_METHODS
from apps.core.permissions import (
    ROLE_HOSPITAL_ADMIN,
    ROLE_NURSE,
    ROLE_SUPER_ADMIN,
    get_user_role_name,
)


class BedPermission(BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True
        if getattr(view, "action", None) == "transition_status":
            return get_user_role_name(request.user) in (
                ROLE_SUPER_ADMIN,
                ROLE_HOSPITAL_ADMIN,
                ROLE_NURSE,
            )
        return get_user_role_name(request.user) in (ROLE_SUPER_ADMIN, ROLE_HOSPITAL_ADMIN)
