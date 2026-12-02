import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BedDouble, ClipboardCheck, Edit3 } from "lucide-react";
import { patientApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { Button, Card, CardHeader, LoadingState, Modal, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { Glass3DHero, MotionFadeIn, Tilt3DCard } from "@/components/ui/MotionPrimitives";
import { formatDate, formatDateTime } from "@/utils/format";

export function PatientProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [allergies, setAllergies] = useState("");
  const [chronic, setChronic] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["patient", id],
    queryFn: () => patientApi.history(id!),
    enabled: Boolean(id),
  });

  if (isLoading || !data) return <LoadingState message="Loading patient chart..." />;

  const { patient, admissions } = data;

  const openEdit = () => {
    setAllergies(patient.allergies || "");
    setChronic(patient.chronic_conditions || "");
    setPhone(patient.phone || "");
    setEditOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await patientApi.update(patient.id, { allergies, chronic_conditions: chronic, phone });
      queryClient.invalidateQueries({ queryKey: ["patient", id] });
      setEditOpen(false);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={patient.full_name}
        description={`MRN: ${patient.mrn} • DOB: ${formatDate(patient.date_of_birth)} (${patient.gender})`}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/patients")}>
              <ArrowLeft className="h-4 w-4" />
              Directory
            </Button>
            <Button variant="outline" onClick={openEdit}>
              <Edit3 className="h-4 w-4" />
              Edit Chart
            </Button>
            {!patient.active_admission_id ? (
              <Button onClick={() => navigate("/admissions")}>
                <BedDouble className="h-4 w-4" />
                Admit Patient
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => navigate("/admissions")}>
                <ClipboardCheck className="h-4 w-4 text-teal-300" />
                Manage Active Admission
              </Button>
            )}
          </>
        }
      />

      <Glass3DHero
        imageSrc="/images/nursing-station-3d.jpg"
        imageAlt="Patient Clinical Record Chart"
        badge="Longitudinal Patient EHR"
        title={`${patient.full_name} — Inpatient & Discharge History`}
        description="Inspect documented allergies, insurance coverage, blood type, and active or historical inpatient episodes."
        metrics={[
          { label: "MRN", value: patient.mrn },
          { label: "Encounters", value: admissions.length, accent: "text-teal-300" },
          { label: "Blood Type", value: patient.blood_group || "—", accent: "text-sky-300" },
          { label: "Status", value: patient.active_admission_id ? "Admitted" : "Outpatient", accent: "text-emerald-300" },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <MotionFadeIn className="lg:col-span-1">
          <Tilt3DCard className="p-5" intensity={4}>
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Clinical & Contact Details</h3>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Blood Group</dt>
                <dd className="font-medium text-navy-900">{patient.blood_group || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Phone / Email</dt>
                <dd className="font-medium text-navy-900">{patient.phone || "—"} • {patient.email || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Insurance</dt>
                <dd className="font-medium text-navy-900">
                  {patient.insurance_provider || "Self-Pay"} ({patient.insurance_policy_number || "N/A"})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Allergies</dt>
                <dd className="font-medium text-rose-700">{patient.allergies || "None documented"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Chronic Conditions</dt>
                <dd className="font-medium text-navy-900">{patient.chronic_conditions || "None documented"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Emergency Contact</dt>
                <dd className="font-medium text-navy-900">
                  {patient.emergency_contact_name || "—"} ({patient.emergency_contact_phone || "—"})
                </dd>
              </div>
            </dl>
          </Tilt3DCard>
        </MotionFadeIn>

        <Card className="lg:col-span-2">
          <CardHeader title="Admission History" subtitle="All inpatient encounters for this patient" />
          <div className="divide-y divide-slate-100">
            {admissions.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">No admissions recorded yet.</div>
            ) : (
              admissions.map((adm: any) => (
                <div key={adm.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold text-navy-800">{adm.admission_number}</span>
                      <StatusBadge status={adm.status} />
                    </div>
                    <div className="mt-1 text-sm font-medium text-navy-900">{adm.diagnosis}</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      Ward: {adm.ward || "—"} • Bed: {adm.bed || "—"}
                      {adm.attending_doctor ? ` • Dr. ${adm.attending_doctor}` : ""} • Admitted:{" "}
                      {formatDateTime(adm.admitted_at)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {adm.actual_discharge_at && (
                      <div className="text-xs text-slate-500">Discharged: {formatDateTime(adm.actual_discharge_at)}</div>
                    )}
                    {adm.discharge_case_id && (
                      <Button size="sm" onClick={() => navigate(`/discharges/${adm.discharge_case_id}`)}>
                        Open Tracker
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Update Patient Chart">
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="rounded bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Allergies</label>
            <textarea rows={2} value={allergies} onChange={(e) => setAllergies(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Chronic Conditions</label>
            <textarea rows={2} value={chronic} onChange={(e) => setChronic(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Changes</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
