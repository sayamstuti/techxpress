from decimal import Decimal
from django.db import models
from apps.core.models import TimeStampedModel


class BillingRecord(TimeStampedModel):
    class PaymentStatus(models.TextChoices):
        PENDING = "PENDING", "Pending Review"
        PARTIAL = "PARTIAL", "Partial Payment"
        INSURANCE_PENDING = "INSURANCE_PENDING", "Insurance Pending"
        CLEARED = "CLEARED", "Cleared"
        WAIVED = "WAIVED", "Waived"

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="billing_records")
    clearance_task = models.OneToOneField(
        "clearances.ClearanceTask",
        on_delete=models.CASCADE,
        related_name="billing_record",
    )
    invoice_number = models.CharField(max_length=64, db_index=True)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    insurance_covered = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    patient_payable = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    paid_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    payment_status = models.CharField(max_length=24, choices=PaymentStatus.choices, default=PaymentStatus.PENDING)
    cleared_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="cleared_bills",
    )
    cleared_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "billing_billing_record"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.invoice_number} ({self.payment_status})"
