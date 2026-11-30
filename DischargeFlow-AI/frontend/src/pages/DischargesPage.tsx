import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BrainCircuit, ClipboardCheck, Search, ShieldAlert } from "lucide-react";
import { dischargeApi } from "@/services/endpoints";
import { Button, Card, EmptyState, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { ShiftHandoff3DModal } from "@/components/ShiftHandoff3DModal";
import { formatDateTime, formatMinutes } from "@/utils/format";

export function DischargesPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [handoffOpen, setHandoffOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["discharges", search, statusFilter],
    queryFn: () =>
      dischargeApi.list({
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discharge Management Queue"
        description="Monitor active discharge cases, department clearance progress, clinical holds, and AI delay risk."
        actions={
          <>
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

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search case #, patient name, or MRN..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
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
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full bg-teal-600 transition-all" style={{ width: `${dc.completion_progress}%` }} />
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
