import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, HeartPulse } from "lucide-react";
import { clearanceApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, EmptyState, LoadingState, Modal, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { formatDateTime } from "@/utils/format";
import type { NursingRecord } from "@/types";

export function NursingClearancePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canEdit = ["SUPER_ADMIN", "NURSE"].includes(user?.role_name || "");

  const [selected, setSelected] = useState<NursingRecord | null>(null);
  const [ivRemoved, setIvRemoved] = useState(false);
  const [vitalsStable, setVitalsStable] = useState(false);
  const [instructions, setInstructions] = useState(false);
  const [belongings, setBelongings] = useState(false);
  const [woundCare, setWoundCare] = useState(true);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["nursing"],
    queryFn: () => clearanceApi.nursingList(),
  });

  const openModal = (rec: NursingRecord) => {
    setSelected(rec);
    setIvRemoved(rec.iv_lines_removed);
    setVitalsStable(rec.vitals_stable);
    setInstructions(rec.discharge_instructions_given);
    setBelongings(rec.belongings_returned);
    setWoundCare(rec.wound_care_reviewed);
    setNotes(rec.handover_notes || "");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await clearanceApi.updateNursing(selected.id, {
        iv_lines_removed: ivRemoved,
        vitals_stable: vitalsStable,
        discharge_instructions_given: instructions,
        belongings_returned: belongings,
        wound_care_reviewed: woundCare,
        handover_notes: notes,
      });
      queryClient.invalidateQueries({ queryKey: ["nursing"] });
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
        title="Nursing Clearance & Patient Preparation"
        description="Verify final vitals, IV line removal, discharge education, and belongings return."
      />

      <Card>
        {isLoading ? (
          <LoadingState />
        ) : !data?.results.length ? (
          <div className="p-6"><EmptyState title="No nursing clearance tasks" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Case #</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Ward / Bed</th>
                  <th className="px-4 py-3">Preparation Status</th>
                  <th className="px-4 py-3">Task Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.results.map((rec) => (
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
                    <td className="px-4 py-3 text-xs text-slate-600">{rec.ward_name} • {rec.bed_number || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      IV: {rec.iv_lines_removed ? "Done" : "Pending"} • Vitals: {rec.vitals_stable ? "Stable" : "Check"} • Teach:{" "}
                      {rec.discharge_instructions_given ? "Done" : "Pending"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={rec.task_status} />
                      <div className="mt-1 text-[11px] text-slate-400">Due {formatDateTime(rec.due_at)}</div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canEdit ? (
                        <Button size="sm" onClick={() => openModal(rec)}>
                          <HeartPulse className="h-3.5 w-3.5" />
                          Prepare Patient
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">Nurse Only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Nursing Prep — ${selected?.case_number || ""}`}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="rounded bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
          <div className="space-y-2.5 rounded-lg border border-slate-200 p-4">
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked={ivRemoved} onChange={(e) => setIvRemoved(e.target.checked)} className="h-4 w-4 rounded text-teal-600" />
              IV / Peripheral Lines Removed
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked={vitalsStable} onChange={(e) => setVitalsStable(e.target.checked)} className="h-4 w-4 rounded text-teal-600" />
              Final Discharge Vitals Recorded & Stable
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked={instructions} onChange={(e) => setInstructions(e.target.checked)} className="h-4 w-4 rounded text-teal-600" />
              Discharge Instructions & Red-Flag Signs Reviewed
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked={belongings} onChange={(e) => setBelongings(e.target.checked)} className="h-4 w-4 rounded text-teal-600" />
              Patient Valuables & Belongings Returned
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked={woundCare} onChange={(e) => setWoundCare(e.target.checked)} className="h-4 w-4 rounded text-teal-600" />
              Wound / Mobility Care Verified
            </label>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Handover Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>
              <CheckCircle2 className="h-4 w-4" />
              Save Nursing Clearance
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
