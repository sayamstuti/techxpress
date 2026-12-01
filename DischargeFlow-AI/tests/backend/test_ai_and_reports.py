import pytest
from conftest import auth_client  # noqa: E402
from apps.ai_engine.models import PredictionRecord  # noqa: E402


@pytest.mark.django_db
def test_ai_prediction_shap_analytics_and_reports(hospital_fixture):
    doc_c = auth_client(hospital_fixture["users"]["doctor"])
    admin_c = auth_client(hospital_fixture["users"]["admin"])
    bill_c = auth_client(hospital_fixture["users"]["billing"])
    other_doc_c = auth_client(hospital_fixture["users"]["other_doctor"])

    # Admit + Initiate discharge (auto-refreshes initial AI intelligence)
    adm_res = doc_c.post(
        "/api/v1/admissions/",
        {
            "patient": str(hospital_fixture["patient"].id),
            "ward": str(hospital_fixture["ward1"].id),
            "bed": str(hospital_fixture["bed1"].id),
            "attending_doctor": str(hospital_fixture["users"]["doctor"].id),
            "diagnosis": "CHF Monitoring",
            "acuity_level": "HIGH",
        },
        format="json",
    )
    assert adm_res.status_code == 201
    dc_res = doc_c.post(
        "/api/v1/discharges/initiate/",
        {"admission_id": adm_res.data["id"], "discharge_destination": "REHAB"},
        format="json",
    )
    assert dc_res.status_code == 201
    dc_id = dc_res.data["id"]

    # Non-admin cannot retrain models
    assert doc_c.post("/api/ai/model-performance/").status_code == 403

    # Admin trains & registers models
    train_res = admin_c.post("/api/ai/model-performance/")
    assert train_res.status_code == 200
    assert "classification" in train_res.data
    assert "regression" in train_res.data

    # Invalid/missing input handling
    assert doc_c.post("/api/ai/predict-delay/", {}, format="json").status_code == 400
    assert doc_c.post("/api/ai/predict-delay/", {"discharge_case_id": "00000000-0000-0000-0000-000000000000"}, format="json").status_code == 400

    # Hospital isolation: other hospital doctor cannot predict this case
    assert other_doc_c.post("/api/ai/predict-delay/", {"discharge_case_id": dc_id}, format="json").status_code == 400

    # Predict delay with SHAP, uncertainty, remaining time & recommendations
    pred_res = doc_c.post("/api/ai/predict-delay/", {"discharge_case_id": dc_id}, format="json")
    assert pred_res.status_code == 201
    assert 0.0 <= pred_res.data["delay_probability"] <= 1.0
    assert pred_res.data["predicted_delay_minutes"] >= 0.0
    assert pred_res.data["estimated_clearance_minutes"] >= 15.0
    assert pred_res.data["confidence_score"] > 0.0
    assert pred_res.data["uncertainty_minutes"] > 0.0
    assert len(pred_res.data["shap_explanations"]) > 0
    assert "Operational estimate only" in pred_res.data["disclaimer"]

    # Live workflow integration: billing clear automatically creates refreshed PredictionRecord
    before_preds = PredictionRecord.objects.filter(discharge_case_id=dc_id).count()
    billing_id = bill_c.get("/api/v1/billing/").data["results"][0]["id"]
    assert bill_c.post(f"/api/v1/billing/{billing_id}/clear/", {}, format="json").status_code == 200
    after_preds = PredictionRecord.objects.filter(discharge_case_id=dc_id).count()
    assert after_preds == before_preds + 1

    # Clinical hold safeguard: recommendations note physician hold and never bypass discharge
    doc_c.post(f"/api/v1/discharges/{dc_id}/place-hold/", {"reason": "Lab review pending"}, format="json")
    hold_recs = doc_c.get(f"/api/ai/recommendations/?discharge_case_id={dc_id}")
    assert hold_recs.status_code == 200
    assert any("Clinical Hold" in r["title"] for r in hold_recs.data["recommendations"])

    # Verify all 5 AI endpoints + overview + dashboard + reports
    bottlenecks = doc_c.get("/api/ai/bottlenecks/")
    assert bottlenecks.status_code == 200
    assert len(bottlenecks.data["department_bottlenecks"]) == 4

    est_comp = doc_c.get(f"/api/ai/estimated-completion/?discharge_case_id={dc_id}")
    assert est_comp.status_code == 200
    assert est_comp.data["is_completed"] is False
    assert est_comp.data["completed_task_count"] == 1

    hosp_recs = doc_c.get("/api/ai/recommendations/")
    assert hosp_recs.status_code == 200
    assert "recommendations" in hosp_recs.data

    perf = doc_c.get("/api/ai/model-performance/")
    assert perf.status_code == 200
    assert len(perf.data["active_models"]) == 2
    assert perf.data["evaluation_report"]["split_strategy"] == "chronological_80_20"

    ai_ov = doc_c.get("/api/v1/ai/overview/")
    assert ai_ov.status_code == 200
    assert "bed_turnover_forecast" in ai_ov.data

    sim_res = doc_c.post(
        "/api/ai/simulate/",
        {"extra_transport_escorts": 3, "billing_speedup_pct": 25, "pharmacy_speedup_pct": 25, "surge_load_pct": 0},
        format="json",
    )
    assert sim_res.status_code == 200
    assert "baseline" in sim_res.data and "simulated" in sim_res.data
    assert "delta" in sim_res.data

    dash = doc_c.get("/api/v1/analytics/dashboard/")
    assert dash.status_code == 200
    assert dash.data["kpis"]["total_admitted_patients"] == 1

    handoff = doc_c.get("/api/v1/analytics/shift-handoff/")
    assert handoff.status_code == 200
    assert "shift_readiness_score" in handoff.data
    assert "summary_counts" in handoff.data

    lb = doc_c.get("/api/v1/analytics/leaderboard/")
    assert lb.status_code == 200
    assert "hourly_wave" in lb.data
    assert "top_staff" in lb.data

    # Bulk escalation is admin-only; physician must receive 403
    doc_esc = doc_c.post("/api/v1/clearances/bulk-escalate/", {}, format="json")
    assert doc_esc.status_code == 403

    admin_esc = admin_c.post("/api/v1/clearances/bulk-escalate/", {}, format="json")
    assert admin_esc.status_code == 200
    assert "escalated_count" in admin_esc.data

    # Batch AI triage (clinical/admin allowed; billing role rejected)
    assert bill_c.post("/api/ai/batch-triage/", {}, format="json").status_code == 403
    triage_res = doc_c.post("/api/ai/batch-triage/", {}, format="json")
    assert triage_res.status_code == 200
    assert triage_res.data["rescored_count"] == 1
    assert "risk_distribution" in triage_res.data
    assert len(triage_res.data["priority_queue"]) == 1

    # Chronological workflow timeline
    tl_res = doc_c.get(f"/api/v1/discharges/{dc_id}/timeline/")
    assert tl_res.status_code == 200
    titles = [e["title"] for e in tl_res.data["events"]]
    assert "Patient Admitted" in titles
    assert "Medical Ready Authorized" in titles
    assert "Billing Cleared" in titles

    # Task self-claim (pharmacy user claims PHARMACY task; doctor rejected with 403)
    pharm_c = auth_client(hospital_fixture["users"]["pharmacy"])
    pharm_task_id = next(t["id"] for t in doc_c.get(f"/api/v1/clearances/?discharge_case={dc_id}").data["results"] if t["task_type"] == "PHARMACY")
    assert doc_c.post(f"/api/v1/clearances/{pharm_task_id}/claim/", {}, format="json").status_code == 403
    claim_res = pharm_c.post(f"/api/v1/clearances/{pharm_task_id}/claim/", {}, format="json")
    assert claim_res.status_code == 200
    assert claim_res.data["status"] == "IN_PROGRESS"

    # Enriched 3D bed telemetry includes discharge clearances & AI score
    beds_res = doc_c.get("/api/v1/beds/")
    assert beds_res.status_code == 200
    occ_bed = next(b for b in beds_res.data["results"] if b["id"] == str(hospital_fixture["bed1"].id))
    assert occ_bed["current_patient"]["discharge_case_id"] == dc_id
    assert occ_bed["current_patient"]["clinical_hold"] is True
    assert len(occ_bed["current_patient"]["clearances"]) == 4

    csv_res = admin_c.get("/api/v1/reports/export/discharges.csv")
    assert csv_res.status_code == 200
    assert "Case Number" in csv_res.content.decode("utf-8")

    pdf_res = admin_c.get("/api/v1/reports/export/executive.pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.content.startswith(b"%PDF")
