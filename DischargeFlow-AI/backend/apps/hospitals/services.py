from apps.hospitals.models import Hospital, Ward


class HospitalService:
    @staticmethod
    def get_hospital_summary(hospital: Hospital) -> dict:
        return {
            "id": str(hospital.id),
            "name": hospital.name,
            "code": hospital.code,
            "wards": Ward.objects.filter(hospital=hospital, is_active=True).count(),
        }
