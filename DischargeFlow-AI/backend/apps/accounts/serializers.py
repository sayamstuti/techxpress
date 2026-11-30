from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from apps.accounts.models import Role, User
from apps.core.permissions import ROLE_HOSPITAL_ADMIN, ROLE_SUPER_ADMIN, get_user_role_name


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ["id", "name", "display_name", "description", "permissions_matrix", "is_system_role"]
        read_only_fields = ["id", "is_system_role"]


class UserSerializer(serializers.ModelSerializer):
    role_name = serializers.SerializerMethodField()
    role_display = serializers.SerializerMethodField()
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True)
    full_name = serializers.CharField(read_only=True)
    password = serializers.CharField(write_only=True, required=False, min_length=8)

    class Meta:
        model = User
        fields = [
            "id", "email", "username", "first_name", "last_name", "full_name",
            "phone", "employee_id", "role", "role_name", "role_display",
            "hospital", "hospital_name", "department", "department_name",
            "is_active", "date_joined", "last_login", "password",
        ]
        read_only_fields = ["id", "date_joined", "last_login"]
        extra_kwargs = {"username": {"required": False}}

    def get_role_name(self, obj):
        return get_user_role_name(obj)

    def get_role_display(self, obj):
        if obj.is_superuser and not obj.role:
            return "Super Admin"
        return obj.role.display_name if obj.role else "Unassigned"

    def validate(self, attrs):
        request = self.context.get("request")
        role = attrs.get("role")
        if request and request.user and request.user.is_authenticated:
            actor_role = get_user_role_name(request.user)
            if actor_role == ROLE_HOSPITAL_ADMIN and role and role.name == ROLE_SUPER_ADMIN:
                raise serializers.ValidationError({"role": "Hospital Admins cannot assign the Super Admin role."})
        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password", None)
        if not password:
            raise serializers.ValidationError({"password": "Password is required when creating a user."})
        return User.objects.create_user(password=password, **validated_data)

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class StaffDirectorySerializer(serializers.ModelSerializer):
    role_name = serializers.SerializerMethodField()
    department_name = serializers.CharField(source="department.name", read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "role_name", "department", "department_name", "employee_id"]

    def get_role_name(self, obj):
        return get_user_role_name(obj)


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["email"] = user.email
        token["role"] = get_user_role_name(user)
        token["hospital_id"] = str(user.hospital_id) if user.hospital_id else None
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, min_length=8)


SELF_REGISTER_ALLOWED_ROLES = {
    "DOCTOR",
    "NURSE",
    "BILLING_STAFF",
    "PHARMACIST",
    "TRANSPORT_STAFF",
    "AUDITOR",
}


class PublicRegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(min_length=8, write_only=True)
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")
    employee_id = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")
    role = serializers.UUIDField()
    hospital = serializers.UUIDField()
    department = serializers.UUIDField(required=False, allow_null=True)

    def validate_email(self, value):
        normalized = User.objects.normalize_email(value)
        if User.all_objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized

    def validate_role(self, role_id):
        role = Role.objects.filter(id=role_id).first()
        if not role:
            raise serializers.ValidationError("Selected role was not found.")
        if role.name not in SELF_REGISTER_ALLOWED_ROLES:
            raise serializers.ValidationError(
                "Self-registration is restricted to clinical and operational roles. Contact an Admin for administrative access."
            )
        return role

    def validate_hospital(self, hospital_id):
        from apps.hospitals.models import Hospital
        hospital = Hospital.objects.filter(id=hospital_id, is_active=True).first()
        if not hospital:
            raise serializers.ValidationError("Selected hospital is invalid or inactive.")
        return hospital

