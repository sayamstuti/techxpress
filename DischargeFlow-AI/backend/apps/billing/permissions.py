from rest_framework.permissions import BasePermission, SAFE_METHODS
from apps.core.permissions import ROLE_BILLING_STAFF, ROLE_SUPER_ADMIN, get_user_role_name


class BillingPermission(BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True
        return get_user_role_name(request.user) in (ROLE_SUPER_ADMIN, ROLE_BILLING_STAFF)
