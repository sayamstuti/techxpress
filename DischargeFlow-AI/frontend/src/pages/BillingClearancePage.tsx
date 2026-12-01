import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, CreditCard, Hand } from "lucide-react";
import { clearanceApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, EmptyState, LoadingState, Modal, PageHeader, SearchInput, StatusBadge } from "@/components/ui/Primitives";
import { AnimatedFilterTabs, Glass3DHero, Tilt3DCard } from "@/components/ui/MotionPrimitives";
import { formatDateTime, matchesSearchQuery } from "@/utils/format";
import type { BillingRecord } from "@/types";

export function BillingClearancePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canEdit = ["SUPER_ADMIN", "BILLING_STAFF"].includes(user?.role_name || "");

  const [statusTab, setStatusTab] = useState("ALL");
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [selected, setSelected] = useState<BillingRecord | null>(null);
  const [totalAmount, setTotalAmount] = useState("");
  const [insuranceCovered, setInsuranceCovered] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("CLEARED");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["billing"],
    queryFn: () => clearanceApi.billingList({ page_size: "100" }),
  });

  const rows = data?.results || [];
  const filteredRows = useMemo(
    () =>
      rows.filter(
        (r) =>
          (statusTab === "ALL" || r.task_status === statusTab) &&
          matchesSearchQuery(search, [r.patient_name, r.patient_mrn, r.case_number, r.invoice_number])
      ),
    [rows, statusTab, search]
  );

  const stats = useMemo(() => {
    const pending = rows.filter((r) => ["PENDING", "IN_PROGRESS"].includes(r.task_status)).length;
    const overdue = rows.filter((r) => r.task_status === "OVERDUE").length;
    const completed = rows.filter((r) => r.task_status === "COMPLETED").length;
    const totalVal = rows.reduce((acc, r) => acc + Number(r.total_amount || 0), 0);
    return { total: rows.length, pending, overdue, completed, totalVal: Math.round(totalVal) };
  }, [rows]);

  const handleClaim = async (taskId: string) => {
    setActionError(null);
    try {
      await clearanceApi.claim(taskId);
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      queryClient.invalidateQueries({ queryKey: ["discharges"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    }
  };

  const handleQuickClear = async (id: string) => {
    setActionError(null);
    try {
      await clearanceApi.clearBilling(id);
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      queryClient.invalidateQueries({ queryKey: ["discharges"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["ai"] });
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    }
  };

  const openModal = (rec: BillingRecord) => {
    setSelected(rec);
    setTotalAmount(rec.total_amount);
    setInsuranceCovered(rec.insurance_covered);
    setPaidAmount(rec.paid_amount);
    setPaymentStatus(rec.payment_status === "PENDING" ? "CLEARED" : rec.payment_status);
    setNotes(rec.notes || "");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await clearanceApi.updateBilling(selected.id, {
        total_amount: totalAmount,
        insurance_covered: insuranceCovered,
        paid_amount: paidAmount,
        payment_status: paymentStatus,
        notes,
      });
      queryClient.invalidateQueries({ queryKey: ["billing"] });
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
        title="Billing & Revenue Clearance"
        description="Review hospital invoices, insurance coverage, co-pays, and authorize billing discharge clearance."
      />

      <Glass3DHero
        imageSrc="/images/billing-pharmacy-3d.jpg"
        imageAlt="Billing Clearance Command Suite"
        badge="Revenue Cycle Telemetry Desk"
        title="Financial Clearance & Insurance Verification"
        description="Claim pending accounts, reconcile insurance co-pays, and eliminate billing bottlenecks before patient exit."
        metrics={[
          { label: "Invoices", value: stats.total },
          { label: "Open Queue", value: stats.pending, accent: "text-amber-300" },
          { label: "Overdue SLA", value: stats.overdue, accent: stats.overdue > 0 ? "text-rose-300" : "text-teal-300" },
          { label: "Cleared", value: stats.completed, accent: "text-emerald-300" },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AnimatedFilterTabs
          layoutId="billing-filter"
          active={statusTab}
          onChange={setStatusTab}
          tabs={[
            { id: "ALL", label: "All Invoices", count: rows.length },
            { id: "PENDING", label: "Pending", count: rows.filter((r) => r.task_status === "PENDING").length },
            { id: "IN_PROGRESS", label: "In Progress", count: rows.filter((r) => r.task_status === "IN_PROGRESS").length },
            { id: "OVERDUE", label: "Overdue", count: stats.overdue },
            { id: "COMPLETED", label: "Completed", count: stats.completed },
          ]}
        />
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Filter patient, MRN, case #, invoice..."
            className="w-64"
          />
          <Tilt3DCard className="px-4 py-2 text-xs">
            <span className="text-slate-500">Gross Billed Volume: </span>
            <span className="font-extrabold text-navy-900">${stats.totalVal.toLocaleString()}</span>
          </Tilt3DCard>
        </div>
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
          <div className="p-6"><EmptyState title="No billing clearance tasks in this filter" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Invoice / Case</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Total / Insurance</th>
                  <th className="px-4 py-3">Payment Status</th>
                  <th className="px-4 py-3">Task SLA</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="font-mono text-xs font-semibold text-navy-800">{rec.invoice_number}</div>
                      <button
                        type="button"
                        onClick={() => navigate(`/discharges/${rec.discharge_case_id}`)}
                        className="text-xs text-teal-700 hover:underline"
                      >
                        {rec.case_number}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-navy-900">{rec.patient_name}</div>
                      <div className="text-xs text-slate-500">{rec.patient_mrn}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div>Total: <span className="font-semibold">${rec.total_amount}</span></div>
                      <div className="text-slate-500">Ins: ${rec.insurance_covered} • Due: ${rec.patient_payable}</div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={rec.payment_status} /></td>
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
                            <CreditCard className="h-3.5 w-3.5" />
                            Process Bill
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Billing Staff Only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Process Billing — ${selected?.invoice_number || ""}`}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="rounded bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Total ($)</label>
              <input type="number" step="0.01" value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Insurance ($)</label>
              <input type="number" step="0.01" value={insuranceCovered} onChange={(e) => setInsuranceCovered(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Paid ($)</label>
              <input type="number" step="0.01" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Payment Status</label>
            <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="PENDING">Pending Review</option>
              <option value="PARTIAL">Partial Payment</option>
              <option value="INSURANCE_PENDING">Insurance Pending (Hold)</option>
              <option value="CLEARED">Cleared (Complete Task)</option>
              <option value="WAIVED">Waived (Complete Task)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>
              <CheckCircle2 className="h-4 w-4" />
              Save & Update Clearance
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
