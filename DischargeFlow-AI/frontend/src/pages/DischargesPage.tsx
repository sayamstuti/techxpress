import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BrainCircuit, ClipboardCheck, ShieldAlert, Zap } from "lucide-react";
import { analyticsApi, dischargeApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, EmptyState, LoadingState, PageHeader, SearchInput, StatusBadge } from "@/components/ui/Primitives";
import { AnimatedFilterTabs, AnimatedProgressBar, Glass3DHero } from "@/components/ui/MotionPrimitives";
import { ShiftHandoff3DModal } from "@/components/ShiftHandoff3DModal";
import { formatDateTime, formatMinutes } from "@/utils/format";

export function DischargesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canTriage = ["SUPER_ADMIN", "HOSPITAL_ADMIN", "DOCTOR", "NURSE"].includes(user?.role_name || "");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [triaging, setTriaging] = useState(false);
  const [triageError, setTriageError] = useState<string | null>(null);
  const [triageSummary, setTriageSummary] = useState<Record<string, any> | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["discharges", search, statusFilter],
    queryFn: () =>
      dischargeApi.list({
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      }),
  });

  const handleBatchTriage = async () => {
    setTriaging(true);
    setTriageError(null);
    try {
      const res = await analyticsApi.batchTriage();
      setTriageSummary(res);
      queryClient.invalidateQueries({ queryKey: ["discharges"] });
      queryClient.invalidateQueries({ queryKey: ["ai"] });
    } catch (err) {
      setTriageError(getApiErrorMessage(err));
    } finally {
      setTriaging(false);
    }
  };

  const list = data?.results || [];
  const activeCount = list.filter((c) => !["COMPLETED", "CANCELLED"].includes(c.status)).length;
  const holdCount = list.filter((c) => c.clinical_hold).length;
  const readyCount = list.filter((c) => c.status === "READY_FOR_DEPARTURE").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discharge Management Queue"
        description="Monitor active discharge cases, department clearance progress, clinical holds, and AI delay risk."
        actions={
          <>
            {canTriage && (
              <Button variant="outline" onClick={handleBatchTriage} loading={triaging}>
                <Zap className="h-4 w-4 text-teal-600" />
                Batch AI Triage
              </Button>
            )}
            <Button variant="secondary" onClick={() => setHandoffOpen(true)}>
              <ClipboardCheck className="h-4 w-4 text-teal-300" />
              Shift Handoff Briefing
            </Button>
            <Button variant="outline" onClick={() => navigate("/admissions")}>
              Initiate from Admissions
            </Button>
          </>
        }
      />

      <Glass3DHero
        imageSrc="/images/hero-hospital-3d.jpg"
        imageAlt="Discharge Command Pipeline"
        badge="Live Discharge Queue Telemetry"
        title="Multi-Department Discharge Orchestration"
        description="Track every patient from medical readiness through Billing, Pharmacy, Nursing, Transport, departure exit, and EVS bed release."
        metrics={[
          { label: "Total Shown", value: list.length },
          { label: "Active Clearances", value: activeCount, accent: "text-teal-300" },
          { label: "Ready for Exit", value: readyCount, accent: "text-emerald-300" },
          { label: "Clinical Holds", value: holdCount, accent: holdCount > 0 ? "text-rose-300" : "text-slate-200" },
        ]}
      />

      {triageError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {triageError}
        </div>
      )}

      {triageSummary && (
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-navy-900">
              Batch AI Triage Complete — {triageSummary.rescored_count} Active Case(s) Rescored
            </span>
            <div className="flex items-center gap-2">
              <span className="rounded bg-rose-100 px-2 py-0.5 font-semibold text-rose-700">
                Critical: {triageSummary.risk_distribution?.CRITICAL ?? 0}
              </span>
              <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                High: {triageSummary.risk_distribution?.HIGH ?? 0}
              </span>
              <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                Low/Med: {(triageSummary.risk_distribution?.LOW ?? 0) + (triageSummary.risk_distribution?.MEDIUM ?? 0)}
              </span>
            </div>
          </div>
        </div>
      )}

      <AnimatedFilterTabs
        layoutId="discharges-status-filter"
        active={statusFilter}
        onChange={setStatusFilter}
        tabs={[
          { id: "", label: "All Cases" },
          { id: "CLEARANCE_IN_PROGRESS", label: "Clearing" },
          { id: "CLINICAL_HOLD", label: "Clinical Hold" },
          { id: "READY_FOR_DEPARTURE", label: "Ready Exit" },
          { id: "DEPARTED", label: "Departed" },
          { id: "COMPLETED", label: "Completed" },
        ]}
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search case #, patient name, or MRN..."
            className="min-w-[240px] flex-1"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Workflow Statuses</option>
            <option value="CLEARANCE_IN_PROGRESS">Clearance In Progress</option>
            <option value="CLINICAL_HOLD">Clinical Hold</option>
            <option value="READY_FOR_DEPARTURE">Ready For Departure</option>
            <option value="DEPARTED">Departed</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
      </Card>

      <Card>
        {isLoading ? (
          <LoadingState />
        ) : !data?.results.length ? (
          <div className="p-6"><EmptyState title="No discharge cases found" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Case #</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Ward / Bed</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">AI Delay Risk</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Medical Ready</th>
                  <th className="px-4 py-3 text-right">Tracker</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.results.map((dc) => (
                  <tr key={dc.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-navy-800">{dc.case_number}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-navy-900">{dc.patient_name}</div>
                      <div className="text-xs text-slate-500">{dc.patient_mrn}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {dc.ward_name} • {dc.bed_number || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-24">
                          <AnimatedProgressBar pct={dc.completion_progress} />
                        </div>
                        <span className="text-xs font-semibold text-navy-800">{dc.completion_progress}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {dc.ai_risk_score !== null ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800">
                          <BrainCircuit className="h-3.5 w-3.5 text-teal-600" />
                          {dc.ai_risk_score}% ({formatMinutes(dc.ai_estimated_minutes)})
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Not scored</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={dc.status} />
                        {dc.clinical_hold && (
                          <span title={dc.clinical_hold_reason}>
                            <ShieldAlert className="h-4 w-4 text-rose-600" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(dc.medical_ready_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" onClick={() => navigate(`/discharges/${dc.id}`)}>
                        Open Tracker
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <ShiftHandoff3DModal open={handoffOpen} onClose={() => setHandoffOpen(false)} />
    </div>
  );
}
