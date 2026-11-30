from rest_framework.permissions import BasePermission


ROLE_SUPER_ADMIN = "SUPER_ADMIN"
ROLE_HOSPITAL_ADMIN = "HOSPITAL_ADMIN"
ROLE_DOCTOR = "DOCTOR"
ROLE_BILLING_STAFF = "BILLING_STAFF"
ROLE_PHARMACIST = "PHARMACIST"
ROLE_NURSE = "NURSE"
ROLE_TRANSPORT_STAFF = "TRANSPORT_STAFF"
ROLE_AUDITOR = "AUDITOR"


def get_user_role_name(user) -> str:
    if not user or not user.is_authenticated:
        return ""
    if getattr(user, "is_superuser", False):
        return ROLE_SUPER_ADMIN
    role = getattr(user, "role", None)
    return role.name if role else ""


class HasRole(BasePermission):
    allowed_roles: tuple[str, ...] = ()

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        role_name = get_user_role_name(request.user)
        if role_name == ROLE_SUPER_ADMIN:
            return True
        allowed = getattr(view, "allowed_roles", self.allowed_roles)
        if not allowed:
            return True
        return role_name in allowed


def roles_required(*roles: str):
    class _RolePerm(BasePermission):
        def has_permission(self, request, view):
            if not request.user or not request.user.is_authenticated:
                return False
            role_name = get_user_role_name(request.user)
            if role_name == ROLE_SUPER_ADMIN:
                return True
            return role_name in roles

    return _RolePerm


class IsSuperOrHospitalAdmin(BasePermission):
    def has_permission(self, request, view):
        role_name = get_user_role_name(request.user)
        return role_name in (ROLE_SUPER_ADMIN, ROLE_HOSPITAL_ADMIN)


class SameHospitalPermission(BasePermission):
    """Enforces strict hospital-level isolation on object access."""

    def has_object_permission(self, request, view, obj):
        role_name = get_user_role_name(request.user)
        if role_name == ROLE_SUPER_ADMIN:
            return True
        obj_hospital_id = getattr(obj, "hospital_id", None)
        if obj_hospital_id is None and hasattr(obj, "hospital"):
            obj_hospital_id = getattr(obj.hospital, "id", None)
        if obj_hospital_id is None:
            return True
        return str(obj_hospital_id) == str(getattr(request.user, "hospital_id", ""))
