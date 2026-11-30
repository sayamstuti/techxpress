from datetime import date, timedelta
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.accounts.services import AccountService
from apps.admissions.models import Admission
from apps.admissions.services import AdmissionService
from apps.ai_engine.services import AIEngineService
from apps.beds.models import Bed
from apps.billing.services import BillingService
from apps.clearances.models import ClearanceTask
from apps.core.models import SystemSetting
from apps.departments.services import DepartmentService
from apps.discharges.models import DischargeCase
from apps.discharges.services import DischargeWorkflowService
from apps.hospitals.models import Hospital, Ward
from apps.nursing.services import NursingService
from apps.patients.models import Patient
from apps.pharmacy.services import PharmacyService
from apps.transport.services import TransportService


class Command(BaseCommand):
    help = "Seed synthetic hospital data, roles, users, beds, admissions, discharge workflows, and ML models."

    @transaction.atomic
    def handle(self, *args, **options):
        import os
        os.environ["DISABLE_WS_BROADCAST"] = "True"
        self.stdout.write("Seeding DischargeFlow AI synthetic dataset...")
        roles = AccountService.ensure_default_roles()

        hospital, _ = Hospital.objects.get_or_create(
            code="DF-METRO",
            defaults={
                "name": "Metro General Medical Center",
                "address": "450 Healthcare Blvd",
                "city": "Boston",
                "state": "MA",
                "phone": "+1-555-0140",
                "email": "ops@metrogeneral.org",
                "timezone": "America/New_York",
            },
        )
        departments = DepartmentService.ensure_core_departments(hospital)

        # Create demo users for all 8 roles (synthetic credentials for dev/test only)
        users_spec = [
            ("superadmin@dischargeflow.ai", "Aria", "Vance", "SUPER_ADMIN", None, None, "EMP-0001", True),
            ("admin@dischargeflow.ai", "Marcus", "Chen", "HOSPITAL_ADMIN", hospital, departments["MEDICAL"], "EMP-1001", True),
            ("doctor@dischargeflow.ai", "Elena", "Rostova", "DOCTOR", hospital, departments["MEDICAL"], "EMP-2001", False),
            ("billing@dischargeflow.ai", "David", "Kim", "BILLING_STAFF", hospital, departments["BILLING"], "EMP-3001", False),
            ("pharmacy@dischargeflow.ai", "Priya", "Patel", "PHARMACIST", hospital, departments["PHARMACY"], "EMP-4001", False),
            ("nurse@dischargeflow.ai", "Sarah", "Jenkins", "NURSE", hospital, departments["NURSING"], "EMP-5001", False),
            ("transport@dischargeflow.ai", "Carlos", "Mendez", "TRANSPORT_STAFF", hospital, departments["TRANSPORT"], "EMP-6001", False),
            ("auditor@dischargeflow.ai", "Rachel", "Brooks", "AUDITOR", hospital, None, "EMP-7001", False),
        ]

        users = {}
        for email, first, last, role_key, hosp, dept, emp_id, is_staff in users_spec:
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    "first_name": first,
                    "last_name": last,
                    "role": roles[role_key],
                    "hospital": hosp,
                    "department": dept,
                    "employee_id": emp_id,
                    "is_staff": is_staff,
                    "is_superuser": role_key == "SUPER_ADMIN",
                },
            )
            if created:
                user.set_password("DischargeFlow#2026")
                user.save()
            users[role_key] = user

        # Wards & Beds
        wards_spec = [
            ("Med-Surg North", "MSN", "3rd Floor", Ward.WardType.GENERAL, 10),
            ("Cardiac Step-Down", "CSD", "4th Floor", Ward.WardType.STEP_DOWN, 8),
            ("Surgical Recovery", "SUR", "2nd Floor", Ward.WardType.SURGICAL, 8),
            ("Medical ICU", "ICU", "5th Floor", Ward.WardType.ICU, 6),
        ]
        wards = []
        beds = []
        for w_name, w_code, floor, w_type, count in wards_spec:
            ward, _ = Ward.objects.get_or_create(
                hospital=hospital,
                code=w_code,
                defaults={"name": w_name, "floor": floor, "ward_type": w_type, "capacity": count},
            )
            wards.append(ward)
            for idx in range(1, count + 1):
                bed_num = f"{w_code}-{idx:02d}"
                bed_type = Bed.BedType.ICU if w_type == Ward.WardType.ICU else Bed.BedType.STANDARD
                bed, _ = Bed.objects.get_or_create(
                    hospital=hospital,
                    ward=ward,
                    bed_number=bed_num,
                    defaults={"bed_type": bed_type, "status": Bed.Status.AVAILABLE},
                )
                beds.append(bed)

        # System Settings
        SystemSetting.objects.get_or_create(
            hospital=hospital,
            key="sla_thresholds",
            defaults={
                "value": {"BILLING": 45, "PHARMACY": 45, "NURSING": 40, "TRANSPORT": 30},
                "description": "Default department SLA thresholds in minutes",
                "updated_by": users["HOSPITAL_ADMIN"],
            },
        )

        if Patient.objects.filter(hospital=hospital).exists():
            self.stdout.write(self.style.SUCCESS("Demo data already present; skipping duplicate creation."))
            return

        # Synthetic Patients
        patients_spec = [
            ("MRN-10001", "James", "Miller", date(1958, 4, 12), "M", "O+", "BlueCross PPO", "BC-99210", "Penicillin", "Hypertension"),
            ("MRN-10002", "Sophia", "Anderson", date(1972, 9, 23), "F", "A+", "Aetna Choice", "AE-44120", "None", "Type 2 Diabetes"),
            ("MRN-10003", "Liam", "O'Connor", date(1949, 1, 8), "M", "B+", "Medicare Part A", "MC-88102", "Sulfa", "COPD, CHF"),
            ("MRN-10004", "Olivia", "Martinez", date(1986, 11, 15), "F", "AB+", "UnitedHealth", "UH-31094", "Latex", "Post-op Appendectomy"),
            ("MRN-10005", "Noah", "Thompson", date(1965, 6, 30), "M", "O-", "Cigna Open", "CG-77211", "None", "Atrial Fibrillation"),
            ("MRN-10006", "Ava", "Robinson", date(1991, 2, 19), "F", "A-", "Kaiser Health", "KH-55201", "Aspirin", "Asthma"),
            ("MRN-10007", "Ethan", "Wright", date(1954, 12, 3), "M", "B-", "Medicare Plus", "MP-11904", "None", "Hip Replacement"),
            ("MRN-10008", "Isabella", "Lopez", date(1979, 7, 27), "F", "O+", "Humana Gold", "HG-66320", "Codeine", "Pneumonia Recovery"),
        ]

        patients = []
        for mrn, fn, ln, dob, gen, bg, ins_p, ins_n, allerg, chron in patients_spec:
            p = Patient.objects.create(
                hospital=hospital,
                mrn=mrn,
                first_name=fn,
                last_name=ln,
                date_of_birth=dob,
                gender=gen,
                blood_group=bg,
                phone="+1-555-0199",
                email=f"{fn.lower()}.{ln.lower()}@example.org",
                address="123 Clinical Way, Boston, MA",
                emergency_contact_name="Emergency Contact",
                emergency_contact_phone="+1-555-0100",
                insurance_provider=ins_p,
                insurance_policy_number=ins_n,
                allergies=allerg,
                chronic_conditions=chron,
            )
            patients.append(p)

        # Train AI models first
        AIEngineService.train_and_register_models()

        # Create Admissions and Discharge Cases in realistic states
        # Case 1 & 2: Completed Discharges (historical analytics + process mining)
        for idx in range(2):
            adm = AdmissionService.create_admission(
                hospital_id=hospital.id,
                data={
                    "patient": patients[idx],
                    "ward": wards[0],
                    "bed": beds[idx],
                    "attending_doctor": users["DOCTOR"],
                    "admitting_department": departments["MEDICAL"],
                    "admission_type": Admission.AdmissionType.ELECTIVE,
                    "diagnosis": "Community-Acquired Pneumonia (Resolved)" if idx == 0 else "Laparoscopic Cholecystectomy",
                    "acuity_level": Admission.AcuityLevel.MEDIUM,
                },
                actor=users["DOCTOR"],
            )
            dc = DischargeWorkflowService.initiate_discharge_case(
                admission_id=adm.id,
                doctor=users["DOCTOR"],
                discharge_destination=DischargeCase.Destination.HOME,
                discharge_summary_notes="Vitals stable on room air. Follow up in 7 days.",
            )
            # Complete all 4 tasks via department services
            for task in dc.clearance_tasks.all():
                if task.task_type == ClearanceTask.TaskType.BILLING:
                    BillingService.update_billing_record(
                        task.billing_record.id,
                        {"total_amount": Decimal("4200.00"), "insurance_covered": Decimal("3800.00"), "paid_amount": Decimal("400.00"), "payment_status": "CLEARED"},
                        actor=users["BILLING_STAFF"],
                    )
                elif task.task_type == ClearanceTask.TaskType.PHARMACY:
                    PharmacyService.update_pharmacy_record(
                        task.pharmacy_record.id,
                        {"medications_reconciled": True, "discharge_meds_dispensed": True, "patient_counseled": True, "prescription_count": 3},
                        actor=users["PHARMACIST"],
                    )
                elif task.task_type == ClearanceTask.TaskType.NURSING:
                    NursingService.update_nursing_record(
                        task.nursing_record.id,
                        {"iv_lines_removed": True, "vitals_stable": True, "discharge_instructions_given": True, "belongings_returned": True, "wound_care_reviewed": True},
                        actor=users["NURSE"],
                    )
                elif task.task_type == ClearanceTask.TaskType.TRANSPORT:
                    TransportService.update_transport_request(
                        task.transport_request.id,
                        {"status": "COMPLETED", "transport_mode": "WHEELCHAIR"},
                        actor=users["TRANSPORT_STAFF"],
                    )
            DischargeWorkflowService.confirm_departure(case_id=dc.id, actor=users["NURSE"])
            DischargeWorkflowService.release_bed(case_id=dc.id, actor=users["NURSE"], target_bed_status=Bed.Status.AVAILABLE)
            AIEngineService.predict_discharge_case(dc)

        # Case 3: Ready for departure (all 4 tasks completed, waiting departure confirmation)
        adm3 = AdmissionService.create_admission(
            hospital_id=hospital.id,
            data={
                "patient": patients[2],
                "ward": wards[1],
                "bed": beds[10],
                "attending_doctor": users["DOCTOR"],
                "admitting_department": departments["MEDICAL"],
                "admission_type": Admission.AdmissionType.EMERGENCY,
                "diagnosis": "CHF Exacerbation (Compensated)",
                "acuity_level": Admission.AcuityLevel.HIGH,
            },
            actor=users["DOCTOR"],
        )
        dc3 = DischargeWorkflowService.initiate_discharge_case(
            admission_id=adm3.id,
            doctor=users["DOCTOR"],
            discharge_destination=DischargeCase.Destination.REHAB,
            discharge_summary_notes="Transfer to cardiac rehab approved.",
        )
        for task in dc3.clearance_tasks.all():
            if task.task_type == ClearanceTask.TaskType.BILLING:
                BillingService.update_billing_record(task.billing_record.id, {"total_amount": Decimal("8500.00"), "insurance_covered": Decimal("8000.00"), "payment_status": "CLEARED"}, actor=users["BILLING_STAFF"])
            elif task.task_type == ClearanceTask.TaskType.PHARMACY:
                PharmacyService.update_pharmacy_record(task.pharmacy_record.id, {"medications_reconciled": True, "discharge_meds_dispensed": True, "patient_counseled": True, "prescription_count": 5}, actor=users["PHARMACIST"])
            elif task.task_type == ClearanceTask.TaskType.NURSING:
                NursingService.update_nursing_record(task.nursing_record.id, {"iv_lines_removed": True, "vitals_stable": True, "discharge_instructions_given": True, "belongings_returned": True, "wound_care_reviewed": True}, actor=users["NURSE"])
            elif task.task_type == ClearanceTask.TaskType.TRANSPORT:
                TransportService.update_transport_request(task.transport_request.id, {"status": "COMPLETED", "transport_mode": "AMBULANCE"}, actor=users["TRANSPORT_STAFF"])
        AIEngineService.predict_discharge_case(dc3)

        # Case 4: In-progress with overdue Pharmacy task
        adm4 = AdmissionService.create_admission(
            hospital_id=hospital.id,
            data={
                "patient": patients[3],
                "ward": wards[2],
                "bed": beds[18],
                "attending_doctor": users["DOCTOR"],
                "admitting_department": departments["MEDICAL"],
                "admission_type": Admission.AdmissionType.ELECTIVE,
                "diagnosis": "Post-op Appendectomy",
                "acuity_level": Admission.AcuityLevel.LOW,
            },
            actor=users["DOCTOR"],
        )
        dc4 = DischargeWorkflowService.initiate_discharge_case(
            admission_id=adm4.id,
            doctor=users["DOCTOR"],
            discharge_destination=DischargeCase.Destination.HOME,
            discharge_summary_notes="Surgical site clean, oral analgesics prescribed.",
        )
        # Backdate pharmacy due_at so it flags overdue
        pharm_task = dc4.clearance_tasks.get(task_type=ClearanceTask.TaskType.PHARMACY)
        pharm_task.due_at = timezone.now() - timedelta(minutes=25)
        pharm_task.delay_reason = "Awaiting controlled-substance verification"
        pharm_task.save(update_fields=["due_at", "delay_reason"])
        ClearanceService_flag = __import__("apps.clearances.services", fromlist=["ClearanceService"]).ClearanceService
        ClearanceService_flag.flag_overdue_tasks(hospital_id=hospital.id)
        AIEngineService.predict_discharge_case(dc4)

        # Case 5: Clinical Hold placed by Doctor
        adm5 = AdmissionService.create_admission(
            hospital_id=hospital.id,
            data={
                "patient": patients[4],
                "ward": wards[1],
                "bed": beds[11],
                "attending_doctor": users["DOCTOR"],
                "admitting_department": departments["MEDICAL"],
                "admission_type": Admission.AdmissionType.EMERGENCY,
                "diagnosis": "Atrial Fibrillation RVR",
                "acuity_level": Admission.AcuityLevel.HIGH,
            },
            actor=users["DOCTOR"],
        )
        dc5 = DischargeWorkflowService.initiate_discharge_case(
            admission_id=adm5.id,
            doctor=users["DOCTOR"],
            discharge_destination=DischargeCase.Destination.HOME,
        )
        DischargeWorkflowService.place_clinical_hold(
            case_id=dc5.id,
            doctor=users["DOCTOR"],
            reason="Transient tachycardia observed on morning telemetry; repeat ECG ordered.",
        )
        AIEngineService.predict_discharge_case(dc5)

        # Patients 6, 7, 8: Active Inpatients (not yet medically ready)
        for idx, bed_idx, ward_idx, diag, acuity in [
            (5, 2, 0, "Acute Asthma Exacerbation", Admission.AcuityLevel.MEDIUM),
            (6, 19, 2, "Total Hip Arthroplasty", Admission.AcuityLevel.HIGH),
            (7, 26, 3, "Sepsis Monitoring", Admission.AcuityLevel.CRITICAL),
        ]:
            AdmissionService.create_admission(
                hospital_id=hospital.id,
                data={
                    "patient": patients[idx],
                    "ward": wards[ward_idx],
                    "bed": beds[bed_idx],
                    "attending_doctor": users["DOCTOR"],
                    "admitting_department": departments["MEDICAL"],
                    "admission_type": Admission.AdmissionType.EMERGENCY if acuity == Admission.AcuityLevel.CRITICAL else Admission.AdmissionType.ELECTIVE,
                    "diagnosis": diag,
                    "acuity_level": acuity,
                },
                actor=users["DOCTOR"],
            )

        self.stdout.write(self.style.SUCCESS("Successfully seeded DischargeFlow AI demo environment!"))
