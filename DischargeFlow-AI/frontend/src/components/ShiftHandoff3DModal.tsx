import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, BedDouble, BrainCircuit, Check, CheckCircle2, Copy, DoorOpen, RefreshCw, ShieldAlert } from "lucide-react";
import { analyticsApi } from "@/services/endpoints";
import { Button, LoadingState, Modal, StatusBadge } from "@/components/ui/Primitives";
import { formatDateTime } from "@/utils/format";

export function ShiftHandoff3DModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["shift-handoff"],
    queryFn: analyticsApi.shiftHandoff,
    enabled: open,
  });

  const handleCopyBriefing = async () => {
    if (!data) return;
    const summaryLines = [
      `DischargeFlow AI Shift Handoff (${formatDateTime(data.generated_at)})`,
      `Operational Readiness Index: ${data.shift_readiness_score}/100`,
      `Active Cases: ${data.summary_counts.active_cases} | Ready Exit: ${data.summary_counts.ready_for_departure} | MD Holds: ${data.summary_counts.clinical_holds} | Overdue SLAs: ${data.summary_counts.overdue_tasks} | Cleaning Beds: ${data.summary_counts.beds_in_cleaning}`,
    ];
    if (data.clinical_holds?.length) {
      summaryLines.push(
        `Clinical Holds: ${data.clinical_holds.map((c: any) => `${c.case_number} (${c.patient_name})`).join(", ")}`
      );
    }
    if (data.overdue_tasks?.length) {
      summaryLines.push(
        `Overdue SLAs: ${data.overdue_tasks.map((t: any) => `${t.task_type} for ${t.patient_name} (${t.minutes_overdue}m)`).join(", ")}`
      );
    }
    const summary = summaryLines.join("\n");
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const score = data?.shift_readiness_score ?? 0;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (score / 100) * circumference;

  return (
    <Modal open={open} onClose={onClose} title="Live Shift Handoff & Operational Briefing" maxWidth="max-w-4xl">
      {isLoading || !data ? (
        <LoadingState message="Compiling live shift handoff briefing..." />
      ) : (
        <div className="space-y-5">
          {/* 3D Glass Readiness Banner */}
          <div className="relative overflow-hidden rounded-2xl border border-navy-800 bg-gradient-to-br from-navy-950 via-navy-900 to-teal-950 p-5 text-white shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative flex h-24 w-24 items-center justify-center">
                  <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
                    <circle cx="48" cy="48" r={radius} stroke="rgba(255,255,255,0.12)" strokeWidth="8" fill="none" />
                    <motion.circle
                      cx="48"
                      cy="48"
                      r={radius}
                      stroke="#14b8a6"
                      strokeWidth="8"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={circumference}
                      initial={{ strokeDashoffset: circumference }}
                      animate={{ strokeDashoffset: dashOffset }}
                      transition={{ duration: 0.9, ease: "easeOut" }}
                    />
                  </svg>
                  <div className="absolute text-center">
                    <div className="text-xl font-extrabold text-teal-300">{score}</div>
                    <div className="text-[9px] uppercase tracking-wider text-slate-300">Health</div>
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                    Shift Operational Readiness Index
                  </div>
                  <h4 className="mt-0.5 text-lg font-bold">
                    {data.summary_counts.active_cases} Active Discharge Workflow(s)
                  </h4>
                  <p className="text-xs text-slate-300">
                    Snapshot generated at {formatDateTime(data.generated_at)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  { label: "Ready Exit", val: data.summary_counts.ready_for_departure, cls: "text-teal-300" },
                  { label: "MD Holds", val: data.summary_counts.clinical_holds, cls: "text-rose-300" },
                  { label: "Overdue SLAs", val: data.summary_counts.overdue_tasks, cls: "text-amber-300" },
                ].map((pill) => (
                  <div key={pill.label} className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-center backdrop-blur">
                    <div className={`text-lg font-extrabold ${pill.cls}`}>{pill.val}</div>
                    <div className="text-[10px] text-slate-300">{pill.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Ready for Departure */}
            <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-teal-800">
                <DoorOpen className="h-4 w-4" />
                Ready for Departure ({data.ready_for_departure.length})
              </div>
              <div className="space-y-2">
                {data.ready_for_departure.length === 0 ? (
                  <p className="text-xs text-slate-500">No cases waiting at exit gate.</p>
                ) : (
                  data.ready_for_departure.map((c: any) => (
                    <div key={c.id} className="flex items-center justify-between rounded-lg bg-white p-2.5 text-xs shadow-sm">
                      <div>
                        <span className="font-bold text-navy-900">{c.patient_name}</span>
                        <div className="text-slate-500">{c.case_number} • {c.ward_bed}</div>
                      </div>
                      <Button size="sm" onClick={() => { onClose(); navigate(`/discharges/${c.id}`); }}>
                        Depart
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Clinical Holds */}
            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-rose-800">
                <ShieldAlert className="h-4 w-4" />
                Active Physician Clinical Holds ({data.clinical_holds.length})
              </div>
              <div className="space-y-2">
                {data.clinical_holds.length === 0 ? (
                  <p className="text-xs text-slate-500">No active clinical holds.</p>
                ) : (
                  data.clinical_holds.map((c: any) => (
                    <div key={c.id} className="rounded-lg bg-white p-2.5 text-xs shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-navy-900">{c.patient_name}</span>
                        <button
                          type="button"
                          onClick={() => { onClose(); navigate(`/discharges/${c.id}`); }}
                          className="font-semibold text-teal-700 hover:underline"
                        >
                          {c.case_number} →
                        </button>
                      </div>
                      <div className="mt-1 text-rose-700">{c.reason}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">Dr. {c.doctor}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Overdue SLA Tasks */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-amber-800">
                <AlertTriangle className="h-4 w-4" />
                Overdue Clearance Tasks ({data.overdue_tasks.length})
              </div>
              <div className="space-y-2">
                {data.overdue_tasks.length === 0 ? (
                  <p className="flex items-center gap-1.5 text-xs text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Zero overdue SLA tasks.
                  </p>
                ) : (
                  data.overdue_tasks.map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between rounded-lg bg-white p-2.5 text-xs shadow-sm">
                      <div>
                        <span className="font-bold text-navy-900">{t.task_type}</span> — {t.patient_name}
                        <div className="text-rose-600">{t.minutes_overdue}m overdue (L{t.escalation_level})</div>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => { onClose(); navigate(`/discharges/${t.discharge_case_id}`); }}>
                        Review
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* High Risk + Beds in Cleaning */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-navy-800">
                <BrainCircuit className="h-4 w-4 text-teal-600" />
                High AI Delay Risk & Bed Turnover
              </div>
              <div className="space-y-2">
                {data.high_risk_cases.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between rounded-lg bg-white p-2.5 text-xs shadow-sm">
                    <div>
                      <span className="font-bold text-navy-900">{c.patient_name}</span>
                      <div className="text-slate-500">
                        <button
                          type="button"
                          onClick={() => { onClose(); navigate(`/discharges/${c.id}`); }}
                          className="font-semibold text-teal-700 hover:underline"
                        >
                          {c.case_number}
                        </button>{" "}
                        • Est {c.ai_estimated_minutes}m
                      </div>
                    </div>
                    <StatusBadge status="HIGH" label={`${c.ai_risk_score}%`} />
                  </div>
                ))}
                {data.cleaning_beds.length > 0 && (
                  <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-amber-900">
                      <BedDouble className="h-3.5 w-3.5" />
                      {data.cleaning_beds.length} bed(s) in EVS cleaning
                    </span>
                    <button
                      type="button"
                      onClick={() => { onClose(); navigate("/beds"); }}
                      className="font-semibold text-teal-700 hover:underline"
                    >
                      Open 3D Beds →
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
            <Button size="sm" variant="outline" loading={isFetching} onClick={() => refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Snapshot
            </Button>
            <Button size="sm" variant="outline" onClick={handleCopyBriefing}>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Briefing Copied" : "Copy Shift Summary"}
            </Button>
            <Button size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
