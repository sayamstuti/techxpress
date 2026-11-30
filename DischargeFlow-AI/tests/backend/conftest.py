import os
import sys
from datetime import date
from pathlib import Path
import pytest
from rest_framework.test import APIClient

os.environ.setdefault("DISABLE_WS_BROADCAST", "True")
os.environ.setdefault("USE_SQLITE_FALLBACK", "True")
os.environ.setdefault("USE_INMEMORY_CHANNELS", "True")

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = PROJECT_ROOT / "backend"
for p in (str(PROJECT_ROOT), str(BACKEND_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from apps.accounts.models import User  # noqa: E402
from apps.accounts.services import AccountService  # noqa: E402
from apps.beds.models import Bed  # noqa: E402
from apps.departments.services import DepartmentService  # noqa: E402
from apps.hospitals.models import Hospital, Ward  # noqa: E402
from apps.patients.models import Patient  # noqa: E402


@pytest.fixture
def hospital_fixture(db):
    roles = AccountService.ensure_default_roles()
    h1 = Hospital.objects.create(name="North Metro", code="NM-01")
    h2 = Hospital.objects.create(name="South Valley", code="SV-02")
    depts1 = DepartmentService.ensure_core_departments(h1)
    depts2 = DepartmentService.ensure_core_departments(h2)
    ward1 = Ward.objects.create(hospital=h1, name="Med Ward", code="MW1", ward_type="GENERAL", capacity=10)
    bed1 = Bed.objects.create(hospital=h1, ward=ward1, bed_number="MW1-01", status=Bed.Status.AVAILABLE)
    bed2 = Bed.objects.create(hospital=h1, ward=ward1, bed_number="MW1-02", status=Bed.Status.AVAILABLE)

    def make_user(email, role_key, hospital=h1, dept=None):
        return User.objects.create_user(
            email=email,
            password="TestPassword#2026",
            first_name=role_key.title(),
            last_name="Tester",
            role=roles[role_key],
            hospital=hospital,
            department=dept,
        )

    users = {
        "admin": make_user("admin1@test.org", "HOSPITAL_ADMIN"),
        "doctor": make_user("doc1@test.org", "DOCTOR", dept=depts1["MEDICAL"]),
        "billing": make_user("bill1@test.org", "BILLING_STAFF", dept=depts1["BILLING"]),
        "pharmacy": make_user("pharm1@test.org", "PHARMACIST", dept=depts1["PHARMACY"]),
        "nurse": make_user("nurse1@test.org", "NURSE", dept=depts1["NURSING"]),
        "transport": make_user("trans1@test.org", "TRANSPORT_STAFF", dept=depts1["TRANSPORT"]),
        "auditor": make_user("audit1@test.org", "AUDITOR"),
        "other_doctor": make_user("doc2@test.org", "DOCTOR", hospital=h2, dept=depts2["MEDICAL"]),
    }

    patient = Patient.objects.create(
        hospital=h1,
        mrn="MRN-TEST-01",
        first_name="Alice",
        last_name="Walker",
        date_of_birth=date(1975, 5, 10),
        gender="F",
    )

    return {"h1": h1, "h2": h2, "ward1": ward1, "bed1": bed1, "bed2": bed2, "users": users, "patient": patient}


def auth_client(user: User) -> APIClient:
    client = APIClient()
    res = client.post("/api/v1/auth/login/", {"email": user.email, "password": "TestPassword#2026"}, format="json")
    assert res.status_code == 200, res.data
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
    return client
