from django.db import models
from apps.core.models import TimeStampedModel


class TransportRequest(TimeStampedModel):
    class TransportMode(models.TextChoices):
        WHEELCHAIR = "WHEELCHAIR", "Wheelchair"
        STRETCHER = "STRETCHER", "Stretcher"
        AMBULANCE = "AMBULANCE", "Ambulance"
        AMBULATORY = "AMBULATORY", "Ambulatory Escort"

    class Status(models.TextChoices):
        REQUESTED = "REQUESTED", "Requested"
        DISPATCHED = "DISPATCHED", "Dispatched"
        IN_TRANSIT = "IN_TRANSIT", "In Transit"
        ARRIVED_EXIT = "ARRIVED_EXIT", "Arrived at Exit"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="transport_requests")
    clearance_task = models.OneToOneField(
        "clearances.ClearanceTask",
        on_delete=models.CASCADE,
        related_name="transport_request",
    )
    transport_mode = models.CharField(max_length=24, choices=TransportMode.choices, default=TransportMode.WHEELCHAIR)
    pickup_location = models.CharField(max_length=150, blank=True)
    destination = models.CharField(max_length=150, default="Main Discharge Lobby")
    assigned_escort = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_transports",
    )
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.REQUESTED)
    dispatched_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "transport_transport_request"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Transport({self.transport_mode} - {self.status})"
