from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.ai_engine.views import (
    AIRecommendationsView,
    BatchTriageView,
    BottleneckAnalysisView,
    BottleneckOverviewView,
    CapacitySimulationView,
    EstimatedCompletionView,
    MLModelVersionViewSet,
    ModelPerformanceView,
    PredictDelayView,
    PredictionRecordViewSet,
    TrainModelsView,
)

router = DefaultRouter()
router.register("predictions", PredictionRecordViewSet, basename="prediction")
router.register("models", MLModelVersionViewSet, basename="ml-model")

urlpatterns = [
    path("overview/", BottleneckOverviewView.as_view(), name="ai-overview"),
    path("train/", TrainModelsView.as_view(), name="ai-train"),
    path("simulate/", CapacitySimulationView.as_view(), name="ai-simulate"),
    path("batch-triage/", BatchTriageView.as_view(), name="ai-batch-triage"),
    path("predict-delay/", PredictDelayView.as_view(), name="ai-predict-delay"),
    path("bottlenecks/", BottleneckAnalysisView.as_view(), name="ai-bottlenecks"),
    path("estimated-completion/", EstimatedCompletionView.as_view(), name="ai-estimated-completion"),
    path("recommendations/", AIRecommendationsView.as_view(), name="ai-recommendations"),
    path("model-performance/", ModelPerformanceView.as_view(), name="ai-model-performance"),
    path("", include(router.urls)),
]
