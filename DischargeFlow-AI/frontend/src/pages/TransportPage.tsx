import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Ambulance, CheckCircle2 } from "lucide-react";
import { clearanceApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, EmptyState, LoadingState, Modal, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { formatDateTime } from "@/utils/format";
import type { TransportRequest } from "@/types";

export function TransportPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canEdit = ["SUPER_ADMIN", "TRANSPORT_STAFF"].includes(user?.role_name || "");

  const [selected, setSelected] = useState<TransportRequest | null>(null);
  const [mode, setMode] = useState("WHEELCHAIR");
  const [status, setStatus] = useState("COMPLETED");
  const [destination, setDestination] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["transport"],
    queryFn: () => clearanceApi.transportList(),
  });

  const openModal = (rec: TransportRequest) => {
    setSelected(rec);
    setMode(rec.transport_mode);
    setStatus(rec.status === "REQUESTED" ? "DISPATCHED" : rec.status);
    setDestination(rec.destination);
    setNotes(rec.notes || "");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await clearanceApi.updateTransport(selected.id, {
        transport_mode: mode,
        status,
        destination,
        notes,
      });
      queryClient.invalidateQueries({ queryKey: ["transport"] });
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
        title="Patient Transport & Departure Coordination"
        description="Dispatch wheelchairs, stretchers, or ambulances and coordinate exit arrival."
      />

      <Card>
        {isLoading ? (
          <LoadingState />
        ) : !data?.results.length ? (
          <div className="p-6"><EmptyState title="No transport requests" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Case #</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Pickup → Destination</th>
                  <th className="px-4 py-3">Transport Status</th>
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
                    <td className="px-4 py-3 font-medium text-navy-800">{rec.transport_mode}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {rec.pickup_location || "Ward"} → {rec.destination}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={rec.status} />
                      <div className="mt-1 text-[11px] text-slate-400">Due {formatDateTime(rec.due_at)}</div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canEdit ? (
                        <Button size="sm" onClick={() => openModal(rec)}>
                          <Ambulance className="h-3.5 w-3.5" />
                          Update Dispatch
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">Transport Staff Only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Transport Dispatch — ${selected?.case_number || ""}`}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="rounded bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Transport Mode</label>
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="WHEELCHAIR">Wheelchair</option>
                <option value="STRETCHER">Stretcher</option>
                <option value="AMBULANCE">Ambulance</option>
                <option value="AMBULATORY">Ambulatory Escort</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Dispatch Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="REQUESTED">Requested</option>
                <option value="DISPATCHED">Dispatched</option>
                <option value="IN_TRANSIT">In Transit</option>
                <option value="ARRIVED_EXIT">Arrived at Exit</option>
                <option value="COMPLETED">Completed (Clear Task)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Destination</label>
            <input value={destination} onChange={(e) => setDestination(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>
              <CheckCircle2 className="h-4 w-4" />
              Update Transport
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
