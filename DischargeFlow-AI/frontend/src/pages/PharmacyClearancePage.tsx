import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Hand, Pill } from "lucide-react";
import { clearanceApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, EmptyState, LoadingState, Modal, PageHeader, SearchInput, StatusBadge } from "@/components/ui/Primitives";
import { AnimatedFilterTabs, Glass3DHero } from "@/components/ui/MotionPrimitives";
import { formatDateTime, matchesSearchQuery } from "@/utils/format";
import type { PharmacyRecord } from "@/types";

export function PharmacyClearancePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canEdit = ["SUPER_ADMIN", "PHARMACIST"].includes(user?.role_name || "");

  const [statusTab, setStatusTab] = useState("ALL");
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PharmacyRecord | null>(null);
  const [reconciled, setReconciled] = useState(false);
  const [dispensed, setDispensed] = useState(false);
  const [counseled, setCounseled] = useState(false);
  const [rxCount, setRxCount] = useState(0);
  const [notes, setNotes] = useState("");
  const [delayReason, setDelayReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["pharmacy"],
    queryFn: () => clearanceApi.pharmacyList({ page_size: "100" }),
  });

  const rows = data?.results || [];
  const filteredRows = useMemo(
    () =>
      rows.filter(
        (r) =>
          (statusTab === "ALL" || r.task_status === statusTab) &&
          matchesSearchQuery(search, [r.patient_name, r.patient_mrn, r.case_number])
      ),
    [rows, statusTab, search]
  );

  const stats = useMemo(() => {
    const unreconciled = rows.filter((r) => !r.medications_reconciled).length;
    const overdue = rows.filter((r) => r.task_status === "OVERDUE").length;
    const completed = rows.filter((r) => r.task_status === "COMPLETED").length;
    return { total: rows.length, unreconciled, overdue, completed };
  }, [rows]);

  const handleClaim = async (taskId: string) => {
    setActionError(null);
    try {
      await clearanceApi.claim(taskId);
      queryClient.invalidateQueries({ queryKey: ["pharmacy"] });
      queryClient.invalidateQueries({ queryKey: ["discharges"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    }
  };

  const handleQuickClear = async (id: string) => {
    setActionError(null);
    try {
      await clearanceApi.clearPharmacy(id);
      queryClient.invalidateQueries({ queryKey: ["pharmacy"] });
      queryClient.invalidateQueries({ queryKey: ["discharges"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["ai"] });
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    }
  };

  const openModal = (rec: PharmacyRecord) => {
    setSelected(rec);
    setReconciled(rec.medications_reconciled);
    setDispensed(rec.discharge_meds_dispensed);
    setCounseled(rec.patient_counseled);
    setRxCount(rec.prescription_count);
    setNotes(rec.reconciliation_notes || "");
    setDelayReason("");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await clearanceApi.updatePharmacy(selected.id, {
        medications_reconciled: reconciled,
        discharge_meds_dispensed: dispensed,
        patient_counseled: counseled,
        prescription_count: rxCount,
        reconciliation_notes: notes,
        delay_reason: delayReason,
      });
      queryClient.invalidateQueries({ queryKey: ["pharmacy"] });
      queryClient.invalidateQueries({ queryKey: ["discharges"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setSelected(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pharmacy & Medication Reconciliation"
        description="Complete medication reconciliation, discharge dispensing, and patient counseling."
      />

      <Glass3DHero
        imageSrc="/images/billing-pharmacy-3d.jpg"
        imageAlt="Pharmacy Robotics Telemetry"
        badge="Clinical Pharmacy Verification Hub"
        title="Medication Reconciliation & Rx Dispensing"
        description="Verify MAR vs discharge prescriptions, log counseling completion, and claim active pharmacy cases."
        metrics={[
          { label: "Total Rx Cases", value: stats.total },
          { label: "MAR Pending", value: stats.unreconciled, accent: "text-amber-300" },
          { label: "Overdue SLA", value: stats.overdue, accent: stats.overdue > 0 ? "text-rose-300" : "text-teal-300" },
          { label: "Cleared", value: stats.completed, accent: "text-emerald-300" },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AnimatedFilterTabs
          layoutId="pharmacy-filter"
          active={statusTab}
          onChange={setStatusTab}
          tabs={[
            { id: "ALL", label: "All Rx Cases", count: rows.length },
            { id: "PENDING", label: "Pending", count: rows.filter((r) => r.task_status === "PENDING").length },
            { id: "IN_PROGRESS", label: "In Progress", count: rows.filter((r) => r.task_status === "IN_PROGRESS").length },
            { id: "OVERDUE", label: "Overdue", count: stats.overdue },
            { id: "COMPLETED", label: "Completed", count: stats.completed },
          ]}
        />
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Filter patient, MRN, or case #..."
          className="w-64"
        />
      </div>

      {actionError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {actionError}
        </div>
      )}

      <Card>
        {isLoading ? (
          <LoadingState />
        ) : !filteredRows.length ? (
          <div className="p-6"><EmptyState title="No pharmacy clearance tasks in this filter" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Case #</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Safety Checklist</th>
                  <th className="px-4 py-3">Rx Count</th>
                  <th className="px-4 py-3">Task Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/discharges/${rec.discharge_case_id}`)}
                        className="font-mono text-xs font-semibold text-teal-700 hover:underline"
                      >
                        {rec.case_number}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-navy-900">{rec.patient_name}</div>
                      <div className="text-xs text-slate-500">{rec.patient_mrn}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        <span className={`rounded px-1.5 py-0.5 font-semibold ${rec.medications_reconciled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                          MAR {rec.medications_reconciled ? "✓" : "•"}
                        </span>
                        <span className={`rounded px-1.5 py-0.5 font-semibold ${rec.discharge_meds_dispensed ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                          Dispensed {rec.discharge_meds_dispensed ? "✓" : "•"}
                        </span>
                        <span className={`rounded px-1.5 py-0.5 font-semibold ${rec.patient_counseled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                          Counseled {rec.patient_counseled ? "✓" : "•"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-navy-800">{rec.prescription_count}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={rec.task_status} />
                      <div className="mt-1 text-[11px] text-slate-400">Due {formatDateTime(rec.due_at)}</div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canEdit ? (
                        <div className="inline-flex items-center gap-2">
                          {rec.task_status === "PENDING" && (
                            <Button size="sm" variant="outline" onClick={() => handleClaim(rec.clearance_task)}>
                              <Hand className="h-3.5 w-3.5" />
                              Claim
                            </Button>
                          )}
                          {rec.task_status !== "COMPLETED" && (
                            <Button size="sm" variant="secondary" onClick={() => handleQuickClear(rec.id)}>
                              <CheckCircle2 className="h-3.5 w-3.5 text-teal-300" />
                              Quick Clear
                            </Button>
                          )}
                          <Button size="sm" onClick={() => openModal(rec)}>
                            <Pill className="h-3.5 w-3.5" />
                            Reconcile
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Pharmacist Only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Pharmacy Clearance — ${selected?.case_number || ""}`}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="rounded bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
          <div className="space-y-2.5 rounded-lg border border-slate-200 p-4">
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked={reconciled} onChange={(e) => setReconciled(e.target.checked)} className="h-4 w-4 rounded text-teal-600" />
              Medications Reconciled (MAR vs Discharge Rx)
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked={dispensed} onChange={(e) => setDispensed(e.target.checked)} className="h-4 w-4 rounded text-teal-600" />
              Discharge Medications Dispensed / Sent to Pharmacy
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked={counseled} onChange={(e) => setCounseled(e.target.checked)} className="h-4 w-4 rounded text-teal-600" />
              Patient / Caregiver Counseling Completed
            </label>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Prescription Count</label>
            <input type="number" min={0} value={rxCount} onChange={(e) => setRxCount(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Reconciliation Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Delay Reason (if applicable)</label>
            <input value={delayReason} onChange={(e) => setDelayReason(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>
              <CheckCircle2 className="h-4 w-4" />
              Save Pharmacy Clearance
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
