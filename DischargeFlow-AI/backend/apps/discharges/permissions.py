from rest_framework.permissions import BasePermission, SAFE_METHODS
from apps.core.permissions import (
    ROLE_DOCTOR,
    ROLE_HOSPITAL_ADMIN,
    ROLE_NURSE,
    ROLE_SUPER_ADMIN,
    ROLE_TRANSPORT_STAFF,
    get_user_role_name,
)


class DischargePermission(BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True
        action = getattr(view, "action", None)
        role = get_user_role_name(request.user)
        if action in ("create", "initiate", "place_hold", "release_hold"):
            return role in (ROLE_SUPER_ADMIN, ROLE_DOCTOR)
        if action == "confirm_departure":
            return role in (ROLE_SUPER_ADMIN, ROLE_HOSPITAL_ADMIN, ROLE_DOCTOR, ROLE_NURSE, ROLE_TRANSPORT_STAFF)
        if action == "release_bed":
            return role in (ROLE_SUPER_ADMIN, ROLE_HOSPITAL_ADMIN, ROLE_NURSE)
        return role in (ROLE_SUPER_ADMIN, ROLE_HOSPITAL_ADMIN, ROLE_DOCTOR)
