import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowRightLeft, CheckCircle, Plus, Search } from "lucide-react";
import { admissionApi, authApi, bedApi, dischargeApi, hospitalApi, patientApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, EmptyState, LoadingState, Modal, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { AnimatedFilterTabs, Glass3DHero } from "@/components/ui/MotionPrimitives";
import { formatDateTime } from "@/utils/format";
import type { Admission } from "@/types";

export function AdmissionsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isDoctorOrSuper = user?.role_name === "DOCTOR" || user?.role_name === "SUPER_ADMIN";
  const canAdmit = ["SUPER_ADMIN", "HOSPITAL_ADMIN", "DOCTOR", "NURSE"].includes(user?.role_name || "");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [admitOpen, setAdmitOpen] = useState(false);
  const [initiateTarget, setInitiateTarget] = useState<Admission | null>(null);
  const [transferTarget, setTransferTarget] = useState<Admission | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Admit form state
  const [patientId, setPatientId] = useState("");
  const [wardId, setWardId] = useState("");
  const [bedId, setBedId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [admissionType, setAdmissionType] = useState("ELECTIVE");
  const [acuity, setAcuity] = useState("MEDIUM");
  const [diagnosis, setDiagnosis] = useState("");

  // Discharge initiate form
  const [destination, setDestination] = useState("HOME");
  const [summaryNotes, setSummaryNotes] = useState("");
  const [newBedId, setNewBedId] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admissions", search, statusFilter],
    queryFn: () =>
      admissionApi.list({
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      }),
  });

  const { data: patients } = useQuery({ queryKey: ["patients-all"], queryFn: () => patientApi.list({ page_size: "100" }) });
  const { data: wards } = useQuery({ queryKey: ["wards"], queryFn: () => hospitalApi.wards({ page_size: "50" }) });
  const { data: beds } = useQuery({ queryKey: ["beds-avail"], queryFn: () => bedApi.list({ status: "AVAILABLE", page_size: "100" }) });
  const { data: doctors } = useQuery({ queryKey: ["doctors"], queryFn: () => authApi.staff({ role__name: "DOCTOR" }) });

  const handleAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await admissionApi.create({
        patient: patientId,
        ward: wardId,
        bed: bedId || null,
        attending_doctor: doctorId,
        admission_type: admissionType,
        acuity_level: acuity,
        diagnosis,
      });
      queryClient.invalidateQueries({ queryKey: ["admissions"] });
      queryClient.invalidateQueries({ queryKey: ["beds"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setAdmitOpen(false);
      setDiagnosis("");
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleInitiateDischarge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!initiateTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      const dc = await dischargeApi.initiate({
        admission_id: initiateTarget.id,
        discharge_destination: destination,
        discharge_summary_notes: summaryNotes,
      });
      queryClient.invalidateQueries({ queryKey: ["admissions"] });
      queryClient.invalidateQueries({ queryKey: ["discharges"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setInitiateTarget(null);
      navigate(`/discharges/${dc.id}`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransferBed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget || !newBedId) return;
    setSubmitting(true);
    setError(null);
    try {
      await admissionApi.transferBed(transferTarget.id, newBedId);
      queryClient.invalidateQueries({ queryKey: ["admissions"] });
      queryClient.invalidateQueries({ queryKey: ["beds"] });
      setTransferTarget(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const availableBedsForWard = (beds?.results || []).filter((b) => !wardId || b.ward === wardId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admission Management"
        description="Track active inpatient admissions, bed assignments, and initiate authorized medical-ready discharges."
        actions={
          canAdmit && (
            <Button onClick={() => { setError(null); setAdmitOpen(true); }}>
              <Plus className="h-4 w-4" />
              New Admission
            </Button>
          )
        }
      />

      <Glass3DHero
        imageSrc="/images/icu-suite-3d.jpg"
        imageAlt="Inpatient ICU and Ward Bed Occupancy"
        badge="Inpatient Capacity & Discharge Intake"
        title="Active Inpatient Admissions & Readiness Gate"
        description="Transfer beds atomically, monitor acuity across wards, and authorize medical readiness to trigger parallel clearances."
        metrics={[
          { label: "Total Shown", value: data?.results.length ?? 0 },
          { label: "Admitted", value: (data?.results || []).filter((a) => a.status === "ADMITTED").length, accent: "text-sky-300" },
          { label: "Clearing Exit", value: (data?.results || []).filter((a) => a.status === "DISCHARGE_IN_PROGRESS").length, accent: "text-teal-300" },
          { label: "Free Beds", value: beds?.results?.length ?? 0, accent: "text-emerald-300" },
        ]}
      />

      <AnimatedFilterTabs
        layoutId="admissions-filter"
        active={statusFilter}
        onChange={setStatusFilter}
        tabs={[
          { id: "", label: "All Admissions" },
          { id: "ADMITTED", label: "Admitted" },
          { id: "DISCHARGE_IN_PROGRESS", label: "Discharge In Progress" },
          { id: "DISCHARGED", label: "Discharged" },
        ]}
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search admission #, patient name, MRN, or diagnosis..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="ADMITTED">Admitted</option>
            <option value="DISCHARGE_IN_PROGRESS">Discharge In Progress</option>
            <option value="DISCHARGED">Discharged</option>
          </select>
        </div>
      </Card>

      <Card>
        {isLoading ? (
          <LoadingState />
        ) : !data?.results.length ? (
          <div className="p-6"><EmptyState title="No admissions found" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Admission #</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Ward / Bed</th>
                  <th className="px-4 py-3">Diagnosis</th>
                  <th className="px-4 py-3">Acuity</th>
                  <th className="px-4 py-3">Doctor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.results.map((adm) => (
                  <tr key={adm.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-navy-800">{adm.admission_number}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${adm.patient}`)}
                        className="text-left font-medium text-navy-900 hover:text-teal-700 hover:underline"
                      >
                        {adm.patient_name}
                      </button>
                      <div className="text-xs text-slate-500">{adm.patient_mrn}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {adm.ward_name} • <span className="font-semibold">{adm.bed_number || "Unassigned"}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{adm.diagnosis}</td>
                    <td className="px-4 py-3"><StatusBadge status={adm.acuity_level} /></td>
                    <td className="px-4 py-3 text-xs text-slate-600">Dr. {adm.attending_doctor_name}</td>
                    <td className="px-4 py-3"><StatusBadge status={adm.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        {adm.status === "ADMITTED" && canAdmit && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => { setError(null); setTransferTarget(adm); setNewBedId(""); }}
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                            Transfer Bed
                          </Button>
                        )}
                        {adm.status === "ADMITTED" && isDoctorOrSuper && (
                          <Button
                            size="sm"
                            onClick={() => { setError(null); setInitiateTarget(adm); }}
                          >
                            <CheckCircle className="h-3.5 w-3.5" />
                            Medical Ready
                          </Button>
                        )}
                        {adm.discharge_case_id && (
                          <Button size="sm" variant="secondary" onClick={() => navigate(`/discharges/${adm.discharge_case_id}`)}>
                            Track Discharge
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* New Admission Modal */}
      <Modal open={admitOpen} onClose={() => setAdmitOpen(false)} title="Admit Patient">
        <form onSubmit={handleAdmit} className="space-y-4">
          {error && <div className="rounded bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Patient *</label>
            <select required value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Select patient...</option>
              {(patients?.results || []).filter((p) => !p.active_admission_id).map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.mrn})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Ward *</label>
              <select required value={wardId} onChange={(e) => { setWardId(e.target.value); setBedId(""); }} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="">Select ward...</option>
                {(wards?.results || []).map((w) => (
                  <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Available Bed</label>
              <select value={bedId} onChange={(e) => setBedId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="">Select bed...</option>
                {availableBedsForWard.map((b) => (
                  <option key={b.id} value={b.id}>{b.bed_number} ({b.bed_type})</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Attending Doctor *</label>
            <select required value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Select attending physician...</option>
              {(doctors || []).map((d) => (
                <option key={d.id} value={d.id}>Dr. {d.full_name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Admission Type</label>
              <select value={admissionType} onChange={(e) => setAdmissionType(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="ELECTIVE">Elective</option>
                <option value="EMERGENCY">Emergency</option>
                <option value="TRANSFER">Transfer</option>
                <option value="OBSERVATION">Observation</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Acuity Level</label>
              <select value={acuity} onChange={(e) => setAcuity(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Primary Diagnosis *</label>
            <input required value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAdmitOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Confirm Admission</Button>
          </div>
        </form>
      </Modal>

      {/* Medical Ready Initiation Modal */}
      <Modal
        open={Boolean(initiateTarget)}
        onClose={() => setInitiateTarget(null)}
        title={`Authorize Medical Ready — ${initiateTarget?.patient_name || ""}`}
      >
        <form onSubmit={handleInitiateDischarge} className="space-y-4">
          {error && <div className="rounded bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
          <p className="text-xs text-slate-600">
            Authorizing medical readiness will create a Discharge Case and automatically spawn clearance tasks for
            Billing, Pharmacy, Nursing, and Transport.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Discharge Destination</label>
            <select value={destination} onChange={(e) => setDestination(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="HOME">Home</option>
              <option value="REHAB">Rehabilitation Facility</option>
              <option value="SNF">Skilled Nursing Facility</option>
              <option value="TRANSFER">Hospital Transfer</option>
              <option value="AMA">Against Medical Advice</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Physician Discharge Notes</label>
            <textarea rows={3} value={summaryNotes} onChange={(e) => setSummaryNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Clinical instructions, follow-up plan..." />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setInitiateTarget(null)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Certify & Launch Clearances</Button>
          </div>
        </form>
      </Modal>

      {/* Transfer Bed Modal */}
      <Modal open={Boolean(transferTarget)} onClose={() => setTransferTarget(null)} title="Transfer Patient Bed">
        <form onSubmit={handleTransferBed} className="space-y-4">
          {error && <div className="rounded bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Target Available Bed *</label>
            <select required value={newBedId} onChange={(e) => setNewBedId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Select available bed...</option>
              {(beds?.results || []).map((b) => (
                <option key={b.id} value={b.id}>{b.ward_name} — {b.bed_number} ({b.bed_type})</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTransferTarget(null)}>Cancel</Button>
            <Button type="submit" loading={submitting}>Confirm Transfer</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
