import logging
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.core.mail import send_mail
from django.conf import settings
from django.utils import timezone

from apps.accounts.models import User
from apps.notifications.models import Notification

logger = logging.getLogger(__name__)


class RealtimeBroadcastService:
    @staticmethod
    def _should_broadcast() -> bool:
        import os
        if os.getenv("DISABLE_WS_BROADCAST", "False").lower() == "true":
            return False
        if getattr(settings, "DISABLE_WS_BROADCAST", False):
            return False
        return True

    @staticmethod
    def broadcast_hospital_event(hospital_id, event_type: str, payload: dict):
        if not hospital_id or not RealtimeBroadcastService._should_broadcast():
            return
        try:
            channel_layer = get_channel_layer()
            if channel_layer is None:
                return
            async_to_sync(channel_layer.group_send)(
                f"hospital_{hospital_id}",
                {
                    "type": "hospital.event",
                    "event_type": event_type,
                    "payload": payload,
                    "timestamp": timezone.now().isoformat(),
                },
            )
        except Exception as exc:
            logger.warning("WebSocket hospital broadcast skipped: %s", exc)

    @staticmethod
    def broadcast_user_notification(user_id, notification_data: dict):
        if not RealtimeBroadcastService._should_broadcast():
            return
        try:
            channel_layer = get_channel_layer()
            if channel_layer is None:
                return
            async_to_sync(channel_layer.group_send)(
                f"user_{user_id}",
                {
                    "type": "user.notification",
                    "notification": notification_data,
                },
            )
        except Exception as exc:
            logger.warning("WebSocket user notification skipped: %s", exc)


class NotificationService:
    @staticmethod
    def notify_user(
        *,
        hospital_id,
        recipient: User,
        title: str,
        message: str,
        notification_type: str = Notification.NotificationType.SYSTEM_ALERT,
        severity: str = Notification.Severity.INFO,
        related_model: str = "",
        related_id=None,
        send_email: bool = False,
    ) -> Notification:
        notif = Notification.objects.create(
            hospital_id=hospital_id,
            recipient=recipient,
            title=title,
            message=message,
            notification_type=notification_type,
            severity=severity,
            related_model=related_model,
            related_id=related_id,
        )
        if send_email and recipient.email:
            try:
                send_mail(
                    subject=f"[DischargeFlow AI] {title}",
                    message=message,
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[recipient.email],
                    fail_silently=True,
                )
                notif.email_sent = True
                notif.save(update_fields=["email_sent"])
            except Exception as exc:
                logger.warning("Failed to send notification email to %s: %s", recipient.email, exc)

        RealtimeBroadcastService.broadcast_user_notification(
            recipient.id,
            {
                "id": str(notif.id),
                "title": notif.title,
                "message": notif.message,
                "notification_type": notif.notification_type,
                "severity": notif.severity,
                "is_read": notif.is_read,
                "created_at": notif.created_at.isoformat(),
            },
        )
        return notif

    @staticmethod
    def notify_department_roles(
        *,
        hospital_id,
        role_names: list[str],
        title: str,
        message: str,
        notification_type: str,
        severity: str = Notification.Severity.INFO,
        related_model: str = "",
        related_id=None,
        send_email: bool = False,
    ):
        users = User.objects.filter(
            hospital_id=hospital_id,
            role__name__in=role_names,
            is_active=True,
        )
        created = []
        for u in users:
            created.append(
                NotificationService.notify_user(
                    hospital_id=hospital_id,
                    recipient=u,
                    title=title,
                    message=message,
                    notification_type=notification_type,
                    severity=severity,
                    related_model=related_model,
                    related_id=related_id,
                    send_email=send_email,
                )
            )
        return created
