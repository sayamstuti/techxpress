from django.urls import path
from apps.analytics.views import AnalyticsLeaderboardView, DashboardAnalyticsView, ShiftHandoffBriefingView

urlpatterns = [
    path("dashboard/", DashboardAnalyticsView.as_view(), name="analytics-dashboard"),
    path("shift-handoff/", ShiftHandoffBriefingView.as_view(), name="analytics-shift-handoff"),
    path("leaderboard/", AnalyticsLeaderboardView.as_view(), name="analytics-leaderboard"),
]
