import os
from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")
django_asgi_app = get_asgi_application()

# Preload scientific/ML stack and cached pipelines on main ASGI thread so
# asgiref worker threads never hit lazy Cython/polars/scipy import races.
try:
    import joblib  # noqa: F401
    import narwhals  # noqa: F401
    import numpy  # noqa: F401
    import pandas  # noqa: F401
    import polars  # noqa: F401
    import scipy.linalg  # noqa: F401
    import scipy.special  # noqa: F401
    import shap  # noqa: F401
    import sklearn  # noqa: F401
    import xgboost  # noqa: F401
    from apps.ai_engine.services import ModelManagementService

    ModelManagementService.load_models()
except Exception:
    pass

from channels.routing import ProtocolTypeRouter, URLRouter
from apps.notifications.middleware import JWTAuthMiddlewareStack
from apps.notifications.routing import websocket_urlpatterns

application = ProtocolTypeRouter(
    {
        "http": django_asgi_app,
        "websocket": JWTAuthMiddlewareStack(URLRouter(websocket_urlpatterns)),
    }
)
