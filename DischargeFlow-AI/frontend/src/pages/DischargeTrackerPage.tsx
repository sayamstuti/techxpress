import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  BrainCircuit,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DoorOpen,
  Hand,
  Printer,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analyticsApi, clearanceApi, dischargeApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, CardHeader, LoadingState, Modal, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { Discharge3DOrbTracker } from "@/components/Discharge3DOrbTracker";
import { formatDateTime, formatMinutes } from "@/utils/format";
import type { PredictionRecord } from "@/types";

const DEPT_ROUTES: Record<string, string> = {
  BILLING: "/clearances/billing",
  PHARMACY: "/clearances/pharmacy",
  NURSING: "/clearances/nursing",
  TRANSPORT: "/clearances/transport",
};

const TASK_ROLE_MAP: Record<string, string> = {
  BILLING: "BILLING_STAFF",
  PHARMACY: "PHARMACIST",
  NURSING: "NURSE",
  TRANSPORT: "TRANSPORT_STAFF",
};

export function DischargeTrackerPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const role = user?.role_name || "";

  const isDoctor = role === "DOCTOR" || role === "SUPER_ADMIN";
  const canConfirmDeparture = ["SUPER_ADMIN", "HOSPITAL_ADMIN", "DOCTOR", "NURSE", "TRANSPORT_STAFF"].includes(role);
  const canReleaseBed = ["SUPER_ADMIN", "HOSPITAL_ADMIN", "NURSE"].includes(role);

  const [holdModalOpen, setHoldModalOpen] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [copiedPassport, setCopiedPassport] = useState(false);
  const [delayTaskId, setDelayTaskId] = useState<string | null>(null);
  const [delayReasonInput, setDelayReasonInput] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [prediction, setPrediction] = useState<PredictionRecord | null>(null);

  const { data: dc, isLoading } = useQuery({
    queryKey: ["discharges", id],
    queryFn: () => dischargeApi.get(id!),
    enabled: Boolean(id),
    refetchInterval: 15000,
  });

  const { data: latestPreds } = useQuery({
    queryKey: ["ai", "predictions", id],
    queryFn: () => analyticsApi.predictions({ discharge_case: id! }),
    enabled: Boolean(id),
  });

  const { data: timelineData } = useQuery({
    queryKey: ["discharges", id, "timeline"],
    queryFn: () => dischargeApi.timeline(id!),
    enabled: Boolean(id),
  });

  const activePrediction = prediction || latestPreds?.results?.[0] || null;

  if (isLoading || !dc) return <LoadingState message="Loading discharge workflow tracker..." />;

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["discharges"] });
    queryClient.invalidateQueries({ queryKey: ["discharges", id] });
    queryClient.invalidateQueries({ queryKey: ["discharges", id, "timeline"] });
    queryClient.invalidateQueries({ queryKey: ["clearances"] });
    queryClient.invalidateQueries({ queryKey: ["ai"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["beds"] });
  };

  const handleInlineTaskAction = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      refreshAll();
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePlaceHold = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setActionError(null);
    try {
      await dischargeApi.placeHold(dc.id, holdReason);
      setHoldModalOpen(false);
      setHoldReason("");
      refreshAll();
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseHold = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await dischargeApi.releaseHold(dc.id, "Clinical hold cleared by physician.");
      refreshAll();
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeparture = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await dischargeApi.confirmDeparture(dc.id);
      refreshAll();
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseBed = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await dischargeApi.releaseBed(dc.id, "CLEANING");
      refreshAll();
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRunAI = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const pred = await analyticsApi.predictCase(dc.id);
      setPrediction(pred);
      refreshAll();
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const allClearancesComplete = dc.clearance_tasks.every((t) => t.status === "COMPLETED");

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Discharge Tracker — ${dc.case_number}`}
        description={`${dc.patient_name} (${dc.patient_mrn}) • ${dc.ward_name} Bed ${dc.bed_number || "—"}`}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/discharges")}>
              <ArrowLeft className="h-4 w-4" />
              Queue
            </Button>
            <Button variant="outline" onClick={() => setPassportOpen(true)}>
              <Printer className="h-4 w-4 text-navy-700" />
              Clinical Passport
            </Button>
            <Button variant="outline" onClick={handleRunAI} loading={busy}>
              <BrainCircuit className="h-4 w-4 text-teal-600" />
              Run AI Risk Score
            </Button>
            {isDoctor && !dc.departed_at && !dc.clinical_hold && (
              <Button variant="danger" onClick={() => setHoldModalOpen(true)}>
                <ShieldAlert className="h-4 w-4" />
                Place Clinical Hold
              </Button>
            )}
            {isDoctor && dc.clinical_hold && (
              <Button variant="secondary" onClick={handleReleaseHold} loading={busy}>
                <ShieldCheck className="h-4 w-4" />
                Release Clinical Hold
              </Button>
            )}
          </>
        }
      />

      {actionError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {actionError}
        </div>
      )}

      {dc.clinical_hold && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-900">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <div className="text-sm font-bold">ACTIVE PHYSICIAN CLINICAL HOLD — DEPARTURE BLOCKED</div>
            <div className="mt-1 text-sm">{dc.clinical_hold_reason}</div>
            <div className="mt-1 text-xs text-rose-700">
              Placed by Dr. {dc.clinical_hold_by_name} at {formatDateTime(dc.clinical_hold_at)}
            </div>
          </div>
        </div>
      )}

      {/* 3D Orbital Clearance Visualizer */}
      <Discharge3DOrbTracker dc={dc} />

      {/* Workflow Progress Stepper */}
      <Card className="p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-3">
            <div className="text-xs font-semibold uppercase text-teal-700">Step 1: Medical Ready</div>
            <div className="mt-1 text-sm font-bold text-navy-900">Dr. {dc.authorized_by_doctor_name}</div>
            <div className="text-xs text-slate-600">{formatDateTime(dc.medical_ready_at)}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs font-semibold uppercase text-slate-600">Step 2: Dept Clearances</div>
            <div className="mt-1 text-sm font-bold text-navy-900">{dc.completion_progress}% Complete</div>
            <div className="text-xs text-slate-600">
              {dc.clearance_tasks.filter((t) => t.status === "COMPLETED").length} / {dc.clearance_tasks.length} cleared
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs font-semibold uppercase text-slate-600">Step 3: Departure Gate</div>
            <div className="mt-1 text-sm font-bold text-navy-900">
              {dc.departed_at ? "Confirmed Departed" : dc.clinical_hold ? "Held by MD" : allClearancesComplete ? "Ready" : "Waiting Clearances"}
            </div>
            <div className="text-xs text-slate-600">{formatDateTime(dc.departed_at)}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs font-semibold uppercase text-slate-600">Step 4: Bed Release</div>
            <div className="mt-1 text-sm font-bold text-navy-900">
              {dc.bed_released_at ? `Released (${dc.bed_status})` : `Bed ${dc.bed_number || "N/A"} (${dc.bed_status || "—"})`}
            </div>
            <div className="text-xs text-slate-600">{formatDateTime(dc.bed_released_at)}</div>
          </div>
        </div>

        {/* Final Departure & Bed Release Action Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold uppercase text-slate-500">Current Case Status:</span>
            <StatusBadge status={dc.status} />
          </div>
          <div className="flex flex-wrap gap-2.5">
            {!dc.departed_at && canConfirmDeparture && (
              <Button
                onClick={handleConfirmDeparture}
                loading={busy}
                disabled={dc.clinical_hold || !allClearancesComplete}
              >
                <DoorOpen className="h-4 w-4" />
                Confirm Physical Departure
              </Button>
            )}
            {dc.departed_at && !dc.bed_released_at && canReleaseBed && (
              <Button variant="secondary" onClick={handleReleaseBed} loading={busy}>
                <BedDouble className="h-4 w-4" />
                Release Bed to Cleaning
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* 4 Department Clearance Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {dc.clearance_tasks.map((task) => {
          const canModifyTask =
            (role === "SUPER_ADMIN" || role === TASK_ROLE_MAP[task.task_type]) &&
            !["COMPLETED", "BED_RELEASED", "CANCELLED"].includes(dc.status);
          return (
            <Card key={task.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {task.department_name}
                  </div>
                  <h4 className="mt-0.5 text-base font-bold text-navy-900">{task.task_type} Clearance</h4>
                </div>
                <StatusBadge status={task.status} />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-600">
                <div>SLA Target: <span className="font-semibold text-navy-900">{task.sla_minutes}m</span></div>
                <div>Due At: <span className="font-semibold text-navy-900">{formatDateTime(task.due_at)}</span></div>
                <div>Assigned: <span className="font-semibold text-navy-900">{task.assigned_to_name || "Department Pool"}</span></div>
                <div>Completed: <span className="font-semibold text-navy-900">{formatDateTime(task.completed_at)}</span></div>
              </div>

              {task.delay_reason && (
                <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Delay Reason: {task.delay_reason}
                </div>
              )}

              {canModifyTask && delayTaskId === task.id && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!delayReasonInput.trim()) return;
                    await handleInlineTaskAction(() =>
                      clearanceApi.updateStatus(task.id, {
                        status: "ON_HOLD",
                        delay_reason: delayReasonInput.trim(),
                      })
                    );
                    setDelayTaskId(null);
                    setDelayReasonInput("");
                  }}
                  className="mt-3 space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3"
                >
                  <input
                    required
                    value={delayReasonInput}
                    onChange={(e) => setDelayReasonInput(e.target.value)}
                    placeholder="Reason for delay (e.g., Prior auth pending, ride delayed)..."
                    className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setDelayTaskId(null);
                        setDelayReasonInput("");
                      }}
                    >
                      Cancel
                    </Button>
                    <Button size="sm" type="submit" disabled={busy}>
                      Save Delay Flag
                    </Button>
                  </div>
                </form>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                {canModifyTask && task.status === "PENDING" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => handleInlineTaskAction(() => clearanceApi.claim(task.id))}
                  >
                    <Hand className="h-3.5 w-3.5" />
                    Claim
                  </Button>
                )}
                {canModifyTask && task.status !== "COMPLETED" && task.status !== "ON_HOLD" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setDelayTaskId(task.id);
                      setDelayReasonInput(task.delay_reason || "");
                    }}
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    Flag Delay
                  </Button>
                )}
                {canModifyTask && task.status !== "COMPLETED" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      handleInlineTaskAction(() => clearanceApi.updateStatus(task.id, { status: "COMPLETED" }))
                    }
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Complete Task
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => navigate(DEPT_ROUTES[task.task_type])}>
                  Open {task.task_type} Desk
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* AI Risk & SHAP Explanation + Clinical Decision Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="AI Operational Delay Prediction (SHAP)"
            subtitle="Operational estimate only — does not authorize medical discharge"
          />
          <div className="p-5">
            {activePrediction ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-lg bg-navy-50 p-4 sm:grid-cols-4">
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-slate-500">Delay Risk</div>
                    <div className="text-xl font-bold text-navy-900">
                      {Math.round(activePrediction.delay_probability * 100)}%
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Conf: {Math.round((activePrediction.confidence_score || 0) * 100)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-slate-500">Predicted Delay</div>
                    <div className="text-xl font-bold text-rose-700">
                      +{formatMinutes(activePrediction.predicted_delay_minutes)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      ±{activePrediction.uncertainty_minutes || 9}m uncertainty
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-slate-500">Est. Remaining</div>
                    <div className="text-xl font-bold text-teal-700">
                      {formatMinutes(activePrediction.estimated_remaining_minutes || activePrediction.estimated_clearance_minutes)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {activePrediction.predicted_completion_at ? formatDateTime(activePrediction.predicted_completion_at) : "Active"}
                    </div>
                  </div>
                  <div className="flex flex-col items-start justify-between">
                    <div className="text-[11px] font-semibold uppercase text-slate-500">Risk Level</div>
                    <StatusBadge status={activePrediction.risk_level} />
                  </div>
                </div>
                <div className="text-xs font-medium text-slate-600">
                  Predicted Bottleneck Department:{" "}
                  <span className="font-bold text-navy-900">{activePrediction.predicted_bottleneck_department}</span>
                </div>
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase text-slate-500">Top SHAP Feature Drivers</div>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={activePrediction.shap_explanations}
                        layout="vertical"
                        margin={{ left: 30, right: 16, top: 4, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" tick={{ fontSize: 10 }} />
                        <YAxis dataKey="feature" type="category" width={135} tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="shap_value" name="SHAP Impact" radius={[0, 4, 4, 0]}>
                          {activePrediction.shap_explanations.map((entry, idx) => (
                            <Cell key={idx} fill={entry.shap_value >= 0 ? "#e11d48" : "#0d9488"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                {activePrediction.recommended_actions?.length > 0 && (
                  <div className="space-y-1.5 border-t border-slate-100 pt-3">
                    <div className="text-xs font-semibold uppercase text-slate-500">Case Operational Recommendations</div>
                    {activePrediction.recommended_actions.map((rec, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 rounded-lg border border-teal-100 bg-teal-50/50 px-3 py-2 text-xs">
                        <div>
                          <span className="font-bold text-navy-900">{rec.title}: </span>
                          <span className="text-slate-700">{rec.action}</span>
                        </div>
                        {rec.route && (
                          <Button size="sm" variant="outline" onClick={() => navigate(rec.route)}>
                            Open
                            <ArrowRight className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-slate-500">
                Current Risk Score: {dc.ai_risk_score !== null ? `${dc.ai_risk_score}%` : "Not scored yet"}. Click{" "}
                <span className="font-semibold text-navy-900">Run AI Risk Score</span> above for full SHAP attribution.
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Clinical Decision Log & Case Timeline" subtitle="Chronological workflow telemetry & holds" />
          <div className="divide-y divide-slate-100">
            {dc.clinical_decisions.map((dec) => (
              <div key={dec.id} className="px-5 py-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900">
                    <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                    {dec.decision_type.replace(/_/g, " ")}
                  </span>
                  <span className="text-xs text-slate-400">{formatDateTime(dec.created_at)}</span>
                </div>
                <div className="mt-1 text-xs text-slate-700">{dec.notes}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Dr. {dec.doctor_name}</div>
              </div>
            ))}
          </div>

          {timelineData?.events?.length ? (
            <div className="border-t border-slate-100 px-5 py-4">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                <Clock className="h-3.5 w-3.5 text-teal-600" />
                Live Workflow Chronology ({timelineData.events.length} events)
              </div>
              <div className="relative space-y-3 border-l-2 border-teal-200 pl-4">
                {timelineData.events.map((ev, idx) => (
                  <motion.div
                    key={ev.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    className="relative rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-xs"
                  >
                    <span
                      className={`absolute -left-[22px] top-3 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                        ev.severity === "danger"
                          ? "bg-rose-500"
                          : ev.severity === "success"
                            ? "bg-emerald-500"
                            : "bg-teal-500"
                      }`}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-navy-900">{ev.title}</span>
                      <span className="text-[11px] text-slate-400">{formatDateTime(ev.timestamp)}</span>
                    </div>
                    <div className="mt-0.5 text-slate-600">{ev.detail}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">Actor: {ev.actor}</div>
                  </motion.div>
                ))}
              </div>
            </div>
          ) : null}
        </Card>
      </div>

      <Modal open={holdModalOpen} onClose={() => setHoldModalOpen(false)} title="Place Physician Clinical Hold">
        <form onSubmit={handlePlaceHold} className="space-y-4">
          <p className="text-xs text-slate-600">
            Placing a clinical hold immediately blocks patient departure and bed release until cleared by a physician.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Clinical Reason *</label>
            <textarea
              required
              rows={3}
              value={holdReason}
              onChange={(e) => setHoldReason(e.target.value)}
              placeholder="e.g., Abnormal repeat labs, unstable vitals, awaiting consult..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setHoldModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={busy}>Confirm Clinical Hold</Button>
          </div>
        </form>
      </Modal>

      <Modal open={passportOpen} onClose={() => setPassportOpen(false)} title={`Discharge Readiness Passport — ${dc.case_number}`} maxWidth="max-w-2xl">
        <div className="space-y-4 text-sm">
          <div className="rounded-xl border border-navy-800 bg-gradient-to-br from-navy-950 to-navy-900 p-4 text-white">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-teal-300">Patient Discharge Clearance Summary</div>
                <div className="mt-1 text-lg font-extrabold">{dc.patient_name}</div>
                <div className="text-xs text-slate-300">
                  {dc.patient_mrn} • {dc.ward_name} Bed {dc.bed_number || "—"} • Dest: {dc.discharge_destination}
                </div>
              </div>
              <div className="rounded-xl border border-teal-400/30 bg-teal-500/15 px-3 py-2 text-center">
                <div className="text-xl font-extrabold text-teal-300">{dc.completion_progress}%</div>
                <div className="text-[10px] uppercase text-slate-300">Cleared</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {dc.clearance_tasks.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <div className="font-bold text-navy-900">{t.task_type}</div>
                  <div className="text-slate-500">{t.assigned_to_name || "Department Queue"}</div>
                </div>
                <StatusBadge status={t.status} />
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <div><span className="font-bold text-navy-900">Medical Ready Certified By:</span> Dr. {dc.authorized_by_doctor_name} ({formatDateTime(dc.medical_ready_at)})</div>
            <div className="mt-1"><span className="font-bold text-navy-900">Clinical Hold Gate:</span> {dc.clinical_hold ? `BLOCKED — ${dc.clinical_hold_reason}` : "No active hold"}</div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setPassportOpen(false)}>Close</Button>
            <Button
              variant="outline"
              onClick={async () => {
                const lines = [
                  `Discharge Passport — ${dc.case_number}`,
                  `Patient: ${dc.patient_name} (${dc.patient_mrn})`,
                  `Unit/Bed: ${dc.ward_name} Bed ${dc.bed_number || "—"} • Dest: ${dc.discharge_destination}`,
                  `Progress: ${dc.completion_progress}% Cleared`,
                  `Hold Gate: ${dc.clinical_hold ? `BLOCKED — ${dc.clinical_hold_reason}` : "Clear"}`,
                  ...dc.clearance_tasks.map((t) => `- ${t.task_type}: ${t.status}`),
                ];
                await navigator.clipboard?.writeText(lines.join("\n"));
                setCopiedPassport(true);
                setTimeout(() => setCopiedPassport(false), 2000);
              }}
            >
              {copiedPassport ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copiedPassport ? "Copied" : "Copy Summary"}
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print Summary
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
