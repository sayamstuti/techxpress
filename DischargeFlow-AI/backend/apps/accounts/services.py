from apps.accounts.models import Role


DEFAULT_ROLES = [
    ("SUPER_ADMIN", "Super Admin", "Full platform access across all hospitals.", {"*": ["*"]}),
    ("HOSPITAL_ADMIN", "Hospital Admin", "Manage hospital operations, departments, beds, and staff.", {"hospital": ["manage"]}),
    ("DOCTOR", "Doctor", "Authorize medical readiness and manage clinical holds.", {"discharge": ["authorize_medical_ready", "clinical_hold"]}),
    ("BILLING_STAFF", "Billing Staff", "Manage billing invoices, insurance checks, and billing clearance.", {"clearance": ["BILLING"]}),
    ("PHARMACIST", "Pharmacist", "Manage medication reconciliation and pharmacy clearance.", {"clearance": ["PHARMACY"]}),
    ("NURSE", "Nurse", "Manage nursing preparation, vitals, and nursing clearance.", {"clearance": ["NURSING"]}),
    ("TRANSPORT_STAFF", "Transport Staff", "Manage patient transport and departure coordination.", {"clearance": ["TRANSPORT"]}),
    ("AUDITOR", "Auditor", "Read-only access to audit trails, compliance, and analytics reports.", {"audit": ["read"], "reports": ["read"]}),
]


class AccountService:
    @staticmethod
    def ensure_default_roles():
        roles = {}
        for name, display, desc, matrix in DEFAULT_ROLES:
            role, _ = Role.objects.get_or_create(
                name=name,
                defaults={
                    "display_name": display,
                    "description": desc,
                    "permissions_matrix": matrix,
                    "is_system_role": True,
                },
            )
            roles[name] = role
        return roles
