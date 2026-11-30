from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.mixins import HospitalScopedMixin
from apps.transport.models import TransportRequest
from apps.transport.permissions import TransportPermission
from apps.transport.serializers import TransportRequestSerializer
from apps.transport.services import TransportService


class TransportRequestViewSet(HospitalScopedMixin, viewsets.ModelViewSet):
    queryset = TransportRequest.objects.select_related(
        "hospital",
        "clearance_task__discharge_case__admission__patient",
        "assigned_escort",
    ).all()
    serializer_class = TransportRequestSerializer
    permission_classes = [TransportPermission]
    http_method_names = ["get", "patch", "put", "post", "head", "options"]
    filterset_fields = ["hospital", "status", "transport_mode"]
    search_fields = [
        "clearance_task__discharge_case__case_number",
        "clearance_task__discharge_case__admission__patient__first_name",
        "clearance_task__discharge_case__admission__patient__last_name",
        "pickup_location",
        "destination",
    ]

    def update(self, request, *args, **kwargs):
        record = self.get_object()
        serializer = self.get_serializer(record, data=request.data, partial=kwargs.get("partial", False))
        serializer.is_valid(raise_exception=True)
        updated = TransportService.update_transport_request(
            record.id, {**serializer.validated_data, "delay_reason": request.data.get("delay_reason")}, actor=request.user, request=request
        )
        return Response(TransportRequestSerializer(updated).data)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        record = self.get_object()
        payload = {**request.data, "status": TransportRequest.Status.COMPLETED}
        updated = TransportService.update_transport_request(record.id, payload, actor=request.user, request=request)
        return Response(TransportRequestSerializer(updated).data)
