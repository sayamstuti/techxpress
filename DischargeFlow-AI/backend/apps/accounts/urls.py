from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView
from apps.accounts.views import (
    ChangePasswordView,
    LoginView,
    LogoutView,
    MeView,
    RegisterView,
    RoleViewSet,
    SignupOptionsView,
    StaffDirectoryView,
    UserViewSet,
)

router = DefaultRouter()
router.register("roles", RoleViewSet, basename="role")
router.register("users", UserViewSet, basename="user")

urlpatterns = [
    path("login/", LoginView.as_view(), name="token-obtain-pair"),
    path("register/", RegisterView.as_view(), name="auth-register"),
    path("signup-options/", SignupOptionsView.as_view(), name="auth-signup-options"),
    path("refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("me/", MeView.as_view(), name="auth-me"),
    path("change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
    path("staff/", StaffDirectoryView.as_view(), name="staff-directory"),
    path("", include(router.urls)),
]
