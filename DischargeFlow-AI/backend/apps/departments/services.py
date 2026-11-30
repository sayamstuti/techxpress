from apps.departments.models import Department


class DepartmentService:
    @staticmethod
    def ensure_core_departments(hospital):
        defaults = [
            ("MEDICAL", "Medical Services", "MED", 30),
            ("BILLING", "Billing & Revenue Cycle", "BIL", 45),
            ("PHARMACY", "Clinical Pharmacy", "PHM", 45),
            ("NURSING", "Nursing Care & Discharge Prep", "NUR", 40),
            ("TRANSPORT", "Patient Transport & Escort", "TRN", 30),
        ]
        created = {}
        for dept_type, name, code, sla in defaults:
            dept, _ = Department.objects.get_or_create(
                hospital=hospital,
                code=code,
                defaults={
                    "name": name,
                    "department_type": dept_type,
                    "default_sla_minutes": sla,
                    "is_active": True,
                },
            )
            created[dept_type] = dept
        return created
