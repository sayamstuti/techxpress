from rest_framework.permissions import BasePermission
from apps.core.permissions import (
    ROLE_BILLING_STAFF,
    ROLE_HOSPITAL_ADMIN,
    ROLE_NURSE,
    ROLE_PHARMACIST,
    ROLE_SUPER_ADMIN,
    ROLE_TRANSPORT_STAFF,
    get_user_role_name,
)


class ClearancePermission(BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        return get_user_role_name(request.user) in (
            ROLE_SUPER_ADMIN,
            ROLE_HOSPITAL_ADMIN,
            ROLE_BILLING_STAFF,
            ROLE_PHARMACIST,
            ROLE_NURSE,
            ROLE_TRANSPORT_STAFF,
        )
