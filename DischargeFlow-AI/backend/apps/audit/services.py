from apps.audit.models import AuditLog
from apps.core.permissions import get_user_role_name


class AuditService:
    @staticmethod
    def _extract_client_ip(request):
        if not request:
            return None
        xff = request.META.get("HTTP_X_FORWARDED_FOR")
        if xff:
            return xff.split(",")[0].strip()
        return request.META.get("REMOTE_ADDR")

    @staticmethod
    def log(
        *,
        action: str,
        resource_type: str,
        description: str,
        actor=None,
        hospital_id=None,
        resource_id: str = "",
        changes: dict | None = None,
        request=None,
    ) -> AuditLog:
        actor_email = getattr(actor, "email", "") if actor else "system"
        actor_role = get_user_role_name(actor) if actor else "SYSTEM"
        if hospital_id is None and actor is not None:
            hospital_id = getattr(actor, "hospital_id", None)
        user_agent = request.META.get("HTTP_USER_AGENT", "")[:500] if request else ""
        return AuditLog.objects.create(
            hospital_id=hospital_id,
            actor=actor if getattr(actor, "is_authenticated", False) else None,
            actor_email=actor_email,
            actor_role=actor_role,
            action=action,
            resource_type=resource_type,
            resource_id=str(resource_id or ""),
            description=description,
            changes=changes or {},
            ip_address=AuditService._extract_client_ip(request),
            user_agent=user_agent,
        )
