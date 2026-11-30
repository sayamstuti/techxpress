from django.contrib.auth.password_validation import validate_password
from drf_spectacular.utils import extend_schema
from rest_framework import generics, permissions, serializers as drf_serializers, status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from apps.accounts.models import Role, User
from apps.accounts.permissions import RolePermission, UserManagementPermission
from apps.accounts.serializers import (
    ChangePasswordSerializer,
    CustomTokenObtainPairSerializer,
    PublicRegisterSerializer,
    RoleSerializer,
    SELF_REGISTER_ALLOWED_ROLES,
    StaffDirectorySerializer,
    UserSerializer,
)
from apps.audit.services import AuditService
from apps.core.mixins import HospitalScopedMixin
from apps.core.permissions import ROLE_SUPER_ADMIN, get_user_role_name


class LoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    permission_classes = [permissions.AllowAny]

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            email = request.data.get("email", "")
            user = User.objects.filter(email=email).first()
            if user:
                AuditService.log(
                    action="LOGIN",
                    resource_type="User",
                    resource_id=str(user.id),
                    description=f"User {user.email} logged in.",
                    actor=user,
                    hospital_id=user.hospital_id,
                    request=request,
                )
        return response


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(request=drf_serializers.DictField(), responses={200: drf_serializers.DictField()})
    def post(self, request):
        refresh = request.data.get("refresh")
        if refresh:
            try:
                token = RefreshToken(refresh)
                token.blacklist()
            except Exception:
                pass
        AuditService.log(
            action="LOGOUT",
            resource_type="User",
            resource_id=str(request.user.id),
            description=f"User {request.user.email} logged out.",
            actor=request.user,
            request=request,
        )
        return Response({"detail": "Successfully logged out."}, status=status.HTTP_200_OK)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(request=ChangePasswordSerializer, responses={200: drf_serializers.DictField()})
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(serializer.validated_data["old_password"]):
            raise ValidationError({"old_password": "Current password is incorrect."})
        validate_password(serializer.validated_data["new_password"], user=user)
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
        AuditService.log(
            action="UPDATE",
            resource_type="User",
            resource_id=str(user.id),
            description="User changed password.",
            actor=user,
            request=request,
        )
        return Response({"detail": "Password updated successfully."})


class RoleViewSet(viewsets.ModelViewSet):
    queryset = Role.objects.all()
    serializer_class = RoleSerializer
    permission_classes = [RolePermission]
    pagination_class = None


class UserViewSet(HospitalScopedMixin, viewsets.ModelViewSet):
    queryset = User.objects.select_related("role", "hospital", "department").all()
    serializer_class = UserSerializer
    permission_classes = [UserManagementPermission]
    filterset_fields = ["hospital", "role", "department", "is_active"]
    search_fields = ["email", "first_name", "last_name", "employee_id"]

    def perform_create(self, serializer):
        hospital_id = self.resolve_hospital_id_for_write(serializer)
        user = serializer.save(hospital_id=hospital_id)
        AuditService.log(
            action="CREATE",
            resource_type="User",
            resource_id=str(user.id),
            description=f"Created user {user.email} with role {get_user_role_name(user)}.",
            actor=self.request.user,
            hospital_id=hospital_id,
            request=self.request,
        )

    def perform_update(self, serializer):
        user = serializer.save()
        AuditService.log(
            action="UPDATE",
            resource_type="User",
            resource_id=str(user.id),
            description=f"Updated user {user.email}.",
            actor=self.request.user,
            hospital_id=user.hospital_id,
            request=self.request,
        )

    def perform_destroy(self, instance):
        if instance.id == self.request.user.id:
            raise ValidationError({"detail": "You cannot delete your own account."})
        instance.delete()
        AuditService.log(
            action="DELETE",
            resource_type="User",
            resource_id=str(instance.id),
            description=f"Soft-deleted user {instance.email}.",
            actor=self.request.user,
            hospital_id=instance.hospital_id,
            request=self.request,
        )


class SignupOptionsView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    @extend_schema(responses={200: drf_serializers.DictField()})
    def get(self, request):
        from apps.accounts.services import AccountService
        from apps.departments.models import Department
        from apps.hospitals.models import Hospital

        AccountService.ensure_default_roles()
        roles = Role.objects.filter(name__in=SELF_REGISTER_ALLOWED_ROLES).values("id", "name", "display_name", "description")
        hospitals = Hospital.objects.filter(is_active=True).values("id", "name", "code", "city")
        departments = Department.objects.filter(is_active=True).values("id", "hospital_id", "name", "department_type")
        return Response(
            {
                "roles": list(roles),
                "hospitals": list(hospitals),
                "departments": list(departments),
            }
        )


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    @extend_schema(request=PublicRegisterSerializer, responses={201: drf_serializers.DictField()})
    def post(self, request):
        from apps.departments.models import Department

        serializer = PublicRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        hospital = data["hospital"]
        role = data["role"]

        department = None
        if data.get("department"):
            department = Department.objects.filter(id=data["department"], hospital=hospital).first()

        validate_password(data["password"])
        user = User.objects.create_user(
            email=data["email"],
            password=data["password"],
            first_name=data["first_name"],
            last_name=data["last_name"],
            phone=data.get("phone", ""),
            employee_id=data.get("employee_id", ""),
            role=role,
            hospital=hospital,
            department=department,
            is_active=True,
        )

        refresh = CustomTokenObtainPairSerializer.get_token(user)
        AuditService.log(
            action="CREATE",
            resource_type="User",
            resource_id=str(user.id),
            description=f"Self-registered staff user {user.email} ({role.name}) at {hospital.code}.",
            actor=user,
            hospital_id=hospital.id,
            request=request,
        )
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class StaffDirectoryView(HospitalScopedMixin, generics.ListAPIView):
    queryset = User.objects.select_related("role", "department").filter(is_active=True)
    serializer_class = StaffDirectorySerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None
    filterset_fields = ["department", "role__name"]
    search_fields = ["first_name", "last_name", "email", "employee_id"]
