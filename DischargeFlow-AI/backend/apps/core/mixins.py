from rest_framework.exceptions import ValidationError
from apps.core.permissions import ROLE_SUPER_ADMIN, get_user_role_name


class HospitalScopedMixin:
    """Filters querysets by user's hospital and assigns hospital on create."""

    hospital_field = "hospital"

    def get_active_hospital_id(self):
        user = self.request.user
        role_name = get_user_role_name(user)
        requested_hospital = self.request.headers.get("X-Hospital-Id") or self.request.query_params.get("hospital")
        if role_name == ROLE_SUPER_ADMIN and requested_hospital:
            return requested_hospital
        return getattr(user, "hospital_id", None)

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        role_name = get_user_role_name(user)
        if role_name == ROLE_SUPER_ADMIN:
            hospital_id = self.request.query_params.get("hospital")
            if hospital_id:
                return qs.filter(**{f"{self.hospital_field}_id": hospital_id})
            return qs
        if not getattr(user, "hospital_id", None):
            return qs.none()
        return qs.filter(**{f"{self.hospital_field}_id": user.hospital_id})

    def resolve_hospital_id_for_write(self, serializer):
        user = self.request.user
        role_name = get_user_role_name(user)
        hospital = serializer.validated_data.get(self.hospital_field)
        if role_name == ROLE_SUPER_ADMIN:
            if hospital:
                return hospital.id
            active_id = self.get_active_hospital_id()
            if active_id:
                return active_id
            raise ValidationError({self.hospital_field: "Hospital is required."})
        if not getattr(user, "hospital_id", None):
            raise ValidationError({self.hospital_field: "User is not assigned to a hospital."})
        return user.hospital_id
