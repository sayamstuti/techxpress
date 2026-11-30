from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.billing.models import BillingRecord
from apps.billing.permissions import BillingPermission
from apps.billing.serializers import BillingRecordSerializer
from apps.billing.services import BillingService
from apps.core.mixins import HospitalScopedMixin


class BillingRecordViewSet(HospitalScopedMixin, viewsets.ModelViewSet):
    queryset = BillingRecord.objects.select_related(
        "hospital",
        "clearance_task__discharge_case__admission__patient",
        "cleared_by",
    ).all()
    serializer_class = BillingRecordSerializer
    permission_classes = [BillingPermission]
    http_method_names = ["get", "patch", "put", "post", "head", "options"]
    filterset_fields = ["hospital", "payment_status"]
    search_fields = [
        "invoice_number",
        "clearance_task__discharge_case__case_number",
        "clearance_task__discharge_case__admission__patient__first_name",
        "clearance_task__discharge_case__admission__patient__last_name",
    ]

    def update(self, request, *args, **kwargs):
        record = self.get_object()
        serializer = self.get_serializer(record, data=request.data, partial=kwargs.get("partial", False))
        serializer.is_valid(raise_exception=True)
        updated = BillingService.update_billing_record(
            record.id, {**serializer.validated_data, "delay_reason": request.data.get("delay_reason")}, actor=request.user, request=request
        )
        return Response(BillingRecordSerializer(updated).data)

    @action(detail=True, methods=["post"])
    def clear(self, request, pk=None):
        record = self.get_object()
        serializer = self.get_serializer(record, data={**request.data, "payment_status": BillingRecord.PaymentStatus.CLEARED}, partial=True)
        serializer.is_valid(raise_exception=True)
        payload = {**serializer.validated_data, "payment_status": BillingRecord.PaymentStatus.CLEARED, "delay_reason": request.data.get("delay_reason")}
        updated = BillingService.update_billing_record(record.id, payload, actor=request.user, request=request)
        return Response(BillingRecordSerializer(updated).data)
