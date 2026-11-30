import uuid
from apps.patients.models import Patient


class PatientService:
    @staticmethod
    def generate_mrn(hospital_id) -> str:
        return f"MRN-{uuid.uuid4().hex[:8].upper()}"
