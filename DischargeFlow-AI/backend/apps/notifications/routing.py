from django.urls import re_path
from apps.notifications.consumers import HospitalUpdatesConsumer

websocket_urlpatterns = [
    re_path(r"ws/hospital-updates/$", HospitalUpdatesConsumer.as_asgi()),
]
