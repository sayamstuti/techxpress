import pytest
from rest_framework.test import APIClient

from conftest import auth_client  # noqa: E402
from apps.admissions.models import Admission  # noqa: E402
from apps.beds.models import Bed  # noqa: E402


@pytest.mark.django_db
def test_health_and_jwt_auth_flow(hospital_fixture):
    client = APIClient()
    health = client.get("/api/v1/health/")
    assert health.status_code == 200
    assert health.data["status"] == "healthy"

    # Login
    doc = hospital_fixture["users"]["doctor"]
    login_res = client.post("/api/v1/auth/login/", {"email": doc.email, "password": "TestPassword#2026"}, format="json")
    assert login_res.status_code == 200
    assert "access" in login_res.data
    assert login_res.data["user"]["role_name"] == "DOCTOR"

    # Me
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_res.data['access']}")
    me_res = client.get("/api/v1/auth/me/")
    assert me_res.status_code == 200
    assert me_res.data["email"] == doc.email


@pytest.mark.django_db
def test_public_staff_registration_and_privilege_guard(hospital_fixture):
    client = APIClient()
    opts = client.get("/api/v1/auth/signup-options/")
    assert opts.status_code == 200
    role_names = {r["name"] for r in opts.data["roles"]}
    assert "DOCTOR" in role_names
    assert "SUPER_ADMIN" not in role_names
    assert "HOSPITAL_ADMIN" not in role_names

    doctor_role = next(r for r in opts.data["roles"] if r["name"] == "DOCTOR")
    h1_id = str(hospital_fixture["h1"].id)

    reg_res = client.post(
        "/api/v1/auth/register/",
        {
            "first_name": "New",
            "last_name": "Physician",
            "email": "new.md@test.org",
            "password": "StrongPass#2026",
            "role": doctor_role["id"],
            "hospital": h1_id,
        },
        format="json",
    )
    assert reg_res.status_code == 201, reg_res.data
    assert "access" in reg_res.data
    assert reg_res.data["user"]["role_name"] == "DOCTOR"

    # Attempt privilege escalation to SUPER_ADMIN via public register must fail
    from apps.accounts.models import Role
    super_role = Role.objects.get(name="SUPER_ADMIN")
    bad_reg = client.post(
        "/api/v1/auth/register/",
        {
            "first_name": "Bad",
            "last_name": "Admin",
            "email": "bad.admin@test.org",
            "password": "StrongPass#2026",
            "role": str(super_role.id),
            "hospital": h1_id,
        },
        format="json",
    )
    assert bad_reg.status_code == 400


@pytest.mark.django_db
def test_hospital_isolation_and_rbac_enforcement(hospital_fixture):
    h1_doc = auth_client(hospital_fixture["users"]["doctor"])
    h2_doc = auth_client(hospital_fixture["users"]["other_doctor"])
    billing_client = auth_client(hospital_fixture["users"]["billing"])
    auditor_client = auth_client(hospital_fixture["users"]["auditor"])

    # Hospital 2 doctor cannot see Hospital 1 patient
    p_res = h2_doc.get("/api/v1/patients/")
    assert p_res.status_code == 200
    assert p_res.data["count"] == 0

    # Hospital 1 doctor sees Hospital 1 patient
    p1_res = h1_doc.get("/api/v1/patients/")
    assert p1_res.data["count"] == 1

    # Auditor cannot create patients or read unauthorized write endpoints
    forbidden_patient = auditor_client.post(
        "/api/v1/patients/",
        {"first_name": "Bad", "last_name": "Actor", "date_of_birth": "1990-01-01", "gender": "M"},
        format="json",
    )
    assert forbidden_patient.status_code == 403

    # Doctor cannot view audit logs (only Admin / Auditor)
    assert h1_doc.get("/api/v1/audit/").status_code == 403
    assert auditor_client.get("/api/v1/audit/").status_code == 200

    # Admit patient
    adm_res = h1_doc.post(
        "/api/v1/admissions/",
        {
            "patient": str(hospital_fixture["patient"].id),
            "ward": str(hospital_fixture["ward1"].id),
            "bed": str(hospital_fixture["bed1"].id),
            "attending_doctor": str(hospital_fixture["users"]["doctor"].id),
            "diagnosis": "Pneumonia",
            "acuity_level": "MEDIUM",
        },
        format="json",
    )
    assert adm_res.status_code == 201, adm_res.data
    admission_id = adm_res.data["id"]

    # Billing staff cannot authorize medical-ready discharge
    bad_init = billing_client.post(
        "/api/v1/discharges/initiate/",
        {"admission_id": admission_id, "discharge_destination": "HOME"},
        format="json",
    )
    assert bad_init.status_code == 403


@pytest.mark.django_db
def test_complete_discharge_workflow_holds_and_bed_release_validation(hospital_fixture):
    doc_c = auth_client(hospital_fixture["users"]["doctor"])
    bill_c = auth_client(hospital_fixture["users"]["billing"])
    pharm_c = auth_client(hospital_fixture["users"]["pharmacy"])
    nurse_c = auth_client(hospital_fixture["users"]["nurse"])
    trans_c = auth_client(hospital_fixture["users"]["transport"])

    # 1. Admit patient to bed1
    adm_res = doc_c.post(
        "/api/v1/admissions/",
        {
            "patient": str(hospital_fixture["patient"].id),
            "ward": str(hospital_fixture["ward1"].id),
            "bed": str(hospital_fixture["bed1"].id),
            "attending_doctor": str(hospital_fixture["users"]["doctor"].id),
            "diagnosis": "Post-op Observation",
        },
        format="json",
    )
    assert adm_res.status_code == 201
    adm_id = adm_res.data["id"]

    # Bed1 must now be OCCUPIED and cannot be prematurely marked AVAILABLE
    bed1 = Bed.objects.get(id=hospital_fixture["bed1"].id)
    assert bed1.status == Bed.Status.OCCUPIED
    premature_bed = nurse_c.post(f"/api/v1/beds/{bed1.id}/transition-status/", {"status": "AVAILABLE"}, format="json")
    assert premature_bed.status_code == 400

    # 2. Doctor authorizes medical-ready & creates DischargeCase + 4 tasks
    dc_res = doc_c.post(
        "/api/v1/discharges/initiate/",
        {"admission_id": adm_id, "discharge_destination": "HOME", "discharge_summary_notes": "Stable"},
        format="json",
    )
    assert dc_res.status_code == 201
    dc_id = dc_res.data["id"]
    assert len(dc_res.data["clearance_tasks"]) == 4

    # 3. Cannot confirm departure before clearances are complete
    early_depart = nurse_c.post(f"/api/v1/discharges/{dc_id}/confirm-departure/")
    assert early_depart.status_code == 400

    # 4. Cross-role restriction: Nurse cannot clear Billing task
    billing_list = bill_c.get("/api/v1/billing/").data["results"]
    billing_id = billing_list[0]["id"]
    assert nurse_c.post(f"/api/v1/billing/{billing_id}/clear/").status_code == 403

    # 5. Complete all 4 clearances via respective roles
    assert bill_c.post(
        f"/api/v1/billing/{billing_id}/clear/",
        {"total_amount": "1500.00", "insurance_covered": "1200.00", "paid_amount": "300.00"},
        format="json",
    ).status_code == 200

    pharm_id = pharm_c.get("/api/v1/pharmacy/").data["results"][0]["id"]
    assert pharm_c.post(f"/api/v1/pharmacy/{pharm_id}/clear/", {"prescription_count": 2}, format="json").status_code == 200

    nurse_id = nurse_c.get("/api/v1/nursing/").data["results"][0]["id"]
    assert nurse_c.post(f"/api/v1/nursing/{nurse_id}/clear/", {}, format="json").status_code == 200

    trans_id = trans_c.get("/api/v1/transport/").data["results"][0]["id"]
    assert trans_c.post(f"/api/v1/transport/{trans_id}/complete/", {}, format="json").status_code == 200

    # Case should now be READY_FOR_DEPARTURE
    dc_state = doc_c.get(f"/api/v1/discharges/{dc_id}/").data
    assert dc_state["status"] == "READY_FOR_DEPARTURE"

    # 6. Doctor places clinical hold -> blocks departure & bed release!
    hold_res = doc_c.post(
        f"/api/v1/discharges/{dc_id}/place-hold/",
        {"reason": "Spiking fever prior to departure"},
        format="json",
    )
    assert hold_res.status_code == 200
    assert hold_res.data["status"] == "CLINICAL_HOLD"

    # Nurse/Admin cannot override clinical hold to depart or release bed
    blocked_depart = nurse_c.post(f"/api/v1/discharges/{dc_id}/confirm-departure/")
    assert blocked_depart.status_code == 400
    blocked_bed = nurse_c.post(f"/api/v1/discharges/{dc_id}/release-bed/")
    assert blocked_bed.status_code == 400

    # 7. Doctor releases clinical hold -> returns to READY_FOR_DEPARTURE
    rel_hold = doc_c.post(f"/api/v1/discharges/{dc_id}/release-hold/", {"notes": "Afebrile now"}, format="json")
    assert rel_hold.status_code == 200
    assert rel_hold.data["status"] == "READY_FOR_DEPARTURE"

    # 8. Confirm departure -> Admission DISCHARGED, bed still not released yet
    depart_res = nurse_c.post(f"/api/v1/discharges/{dc_id}/confirm-departure/")
    assert depart_res.status_code == 200
    assert depart_res.data["status"] == "DEPARTED"
    assert Admission.objects.get(id=adm_id).status == Admission.Status.DISCHARGED

    # 9. Release bed after confirmed departure
    bed_rel_res = nurse_c.post(f"/api/v1/discharges/{dc_id}/release-bed/", {"target_bed_status": "CLEANING"}, format="json")
    assert bed_rel_res.status_code == 200
    assert bed_rel_res.data["status"] == "COMPLETED"
    assert Bed.objects.get(id=bed1.id).status == Bed.Status.CLEANING
