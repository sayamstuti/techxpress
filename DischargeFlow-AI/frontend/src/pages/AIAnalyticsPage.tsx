import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, BrainCircuit, Clock, Cpu, Lightbulb, RefreshCw, Zap } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analyticsApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, CardHeader, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { AnimatedCounter, MotionFadeIn, PulseBeacon, Tilt3DCard } from "@/components/ui/MotionPrimitives";
import { ProcessMining3DFlow } from "@/components/ProcessMining3DFlow";
import { WhatIfSimulatorCard } from "@/components/WhatIfSimulatorCard";
import { formatDateTime, formatMinutes } from "@/utils/format";
import type { AIRecommendation, CompletionEstimate } from "@/types";

export function AIAnalyticsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = ["SUPER_ADMIN", "HOSPITAL_ADMIN"].includes(user?.role_name || "");
  const canTriage = ["SUPER_ADMIN", "HOSPITAL_ADMIN", "DOCTOR", "NURSE"].includes(user?.role_name || "");
  const [training, setTraining] = useState(false);
  const [triaging, setTriaging] = useState(false);
  const [triageResult, setTriageResult] = useState<Record<string, any> | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: overview, isLoading } = useQuery({
    queryKey: ["ai", "overview"],
    queryFn: analyticsApi.aiOverview,
    refetchInterval: 30000,
  });
  const { data: predictions } = useQuery({
    queryKey: ["ai", "predictions"],
    queryFn: () => analyticsApi.predictions(),
  });

  const handleRetrain = async () => {
    setTraining(true);
    setActionError(null);
    try {
      const res = await analyticsApi.trainModels();
      queryClient.invalidateQueries({ queryKey: ["ai"] });
      const count = res?.active_models?.length ?? 2;
      setActionBanner(`Benchmarked and refreshed ${count} active ML model(s).`);
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setTraining(false);
    }
  };

  const handleBatchTriage = async () => {
    setTriaging(true);
    setActionError(null);
    try {
      const res = await analyticsApi.batchTriage();
      setTriageResult(res);
      queryClient.invalidateQueries({ queryKey: ["ai"] });
      queryClient.invalidateQueries({ queryKey: ["discharges"] });
    } catch (err) {
      setActionError(getApiErrorMessage(err));
    } finally {
      setTriaging(false);
    }
  };

  if (isLoading || !overview) return <LoadingState message="Loading AI bottleneck & PM4Py process analytics..." />;

  const {
    department_bottlenecks = [],
    bed_turnover_forecast,
    process_mining,
    recommendations = [],
    completion_estimates = [],
    active_models = [],
    evaluation_report,
  } = overview;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Bottleneck Analyzer & Process Mining"
        description="Operational delay-risk prediction, SHAP feature attribution, estimated vs actual completion times, and live recommendations."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canTriage && (
              <Button onClick={handleBatchTriage} loading={triaging}>
                <Zap className="h-4 w-4" />
                Run Batch AI Triage
              </Button>
            )}
            {isAdmin && (
              <Button variant="outline" onClick={handleRetrain} loading={training}>
                <RefreshCw className="h-4 w-4" />
                Retrain & Benchmark ML Models
              </Button>
            )}
          </div>
        }
      />

      {actionError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {actionError}
        </div>
      )}

      {actionBanner && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">
          {actionBanner}
        </div>
      )}

      {triageResult && (
        <MotionFadeIn>
          <Card className="border-teal-200 bg-gradient-to-r from-navy-950 via-navy-900 to-teal-950 p-5 text-white">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                  Live AI Priority Triage Sweep
                </div>
                <div className="mt-0.5 text-base font-bold">
                  Rescored {triageResult.rescored_count} Active Discharge Case(s)
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg bg-rose-500/20 px-2.5 py-1 font-bold text-rose-200">
                  CRITICAL: {triageResult.risk_distribution?.CRITICAL ?? 0}
                </span>
                <span className="rounded-lg bg-amber-500/20 px-2.5 py-1 font-bold text-amber-200">
                  HIGH: {triageResult.risk_distribution?.HIGH ?? 0}
                </span>
                <span className="rounded-lg bg-teal-500/20 px-2.5 py-1 font-bold text-teal-200">
                  MED/LOW: {(triageResult.risk_distribution?.MEDIUM ?? 0) + (triageResult.risk_distribution?.LOW ?? 0)}
                </span>
              </div>
            </div>
            {triageResult.priority_queue?.length > 0 && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {triageResult.priority_queue.slice(0, 3).map((item: any) => (
                  <button
                    key={item.discharge_case_id}
                    type="button"
                    onClick={() => navigate(`/discharges/${item.discharge_case_id}`)}
                    className="flex items-center justify-between rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-left text-xs transition hover:bg-white/15"
                  >
                    <div>
                      <div className="font-bold text-white">{item.patient_name}</div>
                      <div className="text-[11px] text-slate-300">
                        {item.case_number} • {item.predicted_bottleneck_department}
                      </div>
                    </div>
                    <StatusBadge status={item.risk_level} label={`${Math.round(item.delay_probability * 100)}%`} />
                  </button>
                ))}
              </div>
            )}
          </Card>
        </MotionFadeIn>
      )}

      {/* 3D AI Neural Core Hero */}
      <MotionFadeIn>
        <div className="relative overflow-hidden rounded-2xl border border-navy-800 bg-navy-950 text-white shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="relative z-10 flex flex-col justify-between p-6 lg:col-span-7">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3 py-1 text-xs font-semibold text-teal-200">
                  <PulseBeacon color="teal" />
                  XGBoost + SHAP + PM4Py Process Engine
                </div>
                <h2 className="mt-3 text-2xl font-extrabold tracking-tight">
                  Explainable Bottleneck Intelligence
                </h2>
                <p className="mt-1.5 text-sm text-slate-300">
                  Chronologically validated (80/20 split) machine learning predicts department congestion, estimates
                  clearance completion windows, and generates live supervisor recommendations.
                </p>
              </div>
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-teal-400/30 bg-teal-950/60 px-4 py-2.5 text-xs text-teal-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-teal-400" />
                <span>{overview.disclaimer}</span>
              </div>
            </div>
            <div className="relative min-h-[200px] overflow-hidden lg:col-span-5">
              <motion.img
                src="/images/ai-brain-medical-3d.jpg"
                alt="3D Medical AI Neural Core"
                animate={{ scale: [1, 1.04, 1], y: [0, -4, 0] }}
                transition={{ repeat: Infinity, duration: 9, ease: "easeInOut" }}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/35 to-transparent" />
            </div>
          </div>
        </div>
      </MotionFadeIn>

      {/* Bed Turnover Forecast with 3D Tilt Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
        {[
          { label: "Available Now", val: bed_turnover_forecast.currently_available, color: "text-emerald-700" },
          { label: "In Cleaning", val: bed_turnover_forecast.in_cleaning_ready_soon, color: "text-amber-700" },
          { label: "Forecast Free ≤ 2h", val: bed_turnover_forecast.expected_free_within_2h, color: "text-navy-900" },
          { label: "Forecast Free ≤ 4h", val: bed_turnover_forecast.expected_free_within_4h, color: "text-navy-900" },
          { label: "Forecast Free ≤ 8h", val: bed_turnover_forecast.expected_free_within_8h, color: "text-teal-700" },
        ].map((item, idx) => (
          <MotionFadeIn key={item.label} delay={idx * 0.05}>
            <Tilt3DCard className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-slate-500">{item.label}</span>
                <Cpu className="h-3.5 w-3.5 text-teal-600" />
              </div>
              <div className={`mt-1.5 text-2xl font-extrabold ${item.color}`}>
                <AnimatedCounter value={item.val} />
              </div>
            </Tilt3DCard>
          </MotionFadeIn>
        ))}
      </div>

      {/* Interactive What-If ML Simulator */}
      <MotionFadeIn delay={0.1}>
        <WhatIfSimulatorCard />
      </MotionFadeIn>

      {/* Live AI Operational Recommendations + Department Bottleneck Ranking */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="AI Operational Recommendations"
            subtitle="Prioritized workflow interventions derived from live clearance queues"
          />
          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {recommendations.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">All department clearances are operating within target SLAs.</div>
            ) : (
              (recommendations as AIRecommendation[]).map((rec, idx) => (
                <div key={idx} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 rounded-lg bg-teal-50 p-2 text-teal-700">
                      <Lightbulb className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={rec.priority} />
                        <span className="text-xs font-bold text-navy-900">{rec.title}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{rec.action}</p>
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => navigate(rec.route)}>
                    Open
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Department Bottleneck Ranking"
            subtitle="Ranked by composite severity, SLA delay contribution %, and open backlog"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-3 py-3">Open</th>
                  <th className="px-3 py-3">Delayed</th>
                  <th className="px-3 py-3">Avg Time</th>
                  <th className="px-4 py-3">Delay Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {department_bottlenecks.map((b: any) => (
                  <tr key={b.department} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-navy-900">#{b.rank}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-navy-900">{b.label}</div>
                      {b.top_delay_reasons?.[0] && (
                        <div className="text-[11px] text-slate-500">Top reason: {b.top_delay_reasons[0]}</div>
                      )}
                    </td>
                    <td className="px-3 py-3 font-medium">{b.open_workload}</td>
                    <td className="px-3 py-3">
                      {b.frequently_delayed_count > 0 ? (
                        <StatusBadge status="OVERDUE" label={`${b.frequently_delayed_count}`} />
                      ) : (
                        "0"
                      )}
                    </td>
                    <td className="px-3 py-3">{b.avg_completion_minutes}m</td>
                    <td className="px-4 py-3 font-bold text-teal-700">{b.delay_contribution_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Estimated vs Actual Completion Time Tracker */}
      <Card>
        <CardHeader
          title="Estimated vs Actual Discharge Completion Times"
          subtitle="Dynamic remaining-time projections updated automatically as clearances complete"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Case #</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Pending Clearances</th>
                <th className="px-4 py-3">Predicted Completion</th>
                <th className="px-4 py-3">Actual Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(completion_estimates as CompletionEstimate[]).map((c) => (
                <tr key={c.discharge_case_id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/discharges/${c.discharge_case_id}`)}
                      className="font-mono text-xs font-semibold text-teal-700 hover:underline"
                    >
                      {c.case_number}
                    </button>
                  </td>
                  <td className="px-4 py-3 font-medium text-navy-900">{c.patient_name}</td>
                  <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {c.pending_task_count === 0
                      ? "All cleared"
                      : c.pending_departments.map((d) => d.task_type).join(", ")}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="inline-flex items-center gap-1 font-semibold text-navy-900">
                      <Clock className="h-3.5 w-3.5 text-teal-600" />
                      {formatDateTime(c.predicted_completion_at)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {c.is_completed
                        ? `Predicted total: ${formatMinutes(c.predicted_total_minutes)}`
                        : `~${formatMinutes(c.estimated_remaining_minutes)} remaining`}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {c.actual_completion_at ? (
                      <div>
                        <span className="font-semibold text-emerald-700">{formatDateTime(c.actual_completion_at)}</span>
                        <div className="text-[11px] text-slate-500">
                          Actual duration: {formatMinutes(c.actual_duration_minutes)}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-400">In progress</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Department Bottleneck Chart + Multi-Dimensional Radar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Department Bottleneck Severity Index" subtitle="Composite score from open queue, overdue SLAs & cycle time" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={department_bottlenecks}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="bottleneck_index" fill="#0d9488" name="Bottleneck Index" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Multi-Department Congestion Radar" subtitle="Open queue, avg cycle minutes & delay share across units" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={department_bottlenecks}>
                <PolarGrid stroke="#cbd5e1" />
                <PolarAngleAxis dataKey="department" tick={{ fontSize: 11 }} />
                <Radar name="Avg Cycle (m)" dataKey="avg_completion_minutes" stroke="#112f54" fill="#112f54" fillOpacity={0.25} />
                <Radar name="Delay Share %" dataKey="delay_contribution_pct" stroke="#0d9488" fill="#14b8a6" fillOpacity={0.45} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Model Benchmarks */}
      <Card>
        <CardHeader
          title="Registered ML Models & Time-Split Evaluation"
          subtitle={evaluation_report ? `Split: ${evaluation_report.split_strategy} (${evaluation_report.train_rows}/${evaluation_report.test_rows} rows)` : "Model registry"}
        />
        <div className="grid grid-cols-1 divide-y divide-slate-100 p-4 md:grid-cols-2 md:divide-x md:divide-y-0">
          {active_models.map((m: any) => (
            <div key={m.id} className="p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-bold text-navy-900">
                  <BrainCircuit className="h-4 w-4 text-teal-600" />
                  {m.name}
                </span>
                <StatusBadge status="AVAILABLE" label={`${m.algorithm} (${m.version})`} />
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600">
                {Object.entries(m.metrics || {}).map(([k, v]) => (
                  <span key={k} className="rounded bg-slate-100 px-2 py-0.5 font-mono">
                    {k}: <strong>{String(v)}</strong>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* PM4Py Process Mining + Case Predictions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ProcessMining3DFlow
          transitions={process_mining.dfg_transitions || []}
          eventCount={process_mining.event_count || 0}
          note={process_mining.note}
        />

        <Card>
          <CardHeader title="Recent Case Delay Predictions & Uncertainty" />
          <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {(predictions?.results || []).map((p) => (
              <div key={p.id} className="px-5 py-3">
                <div className="flex items-center justify-between">
                  <div>
                    <button
                      type="button"
                      onClick={() => navigate(`/discharges/${p.discharge_case}`)}
                      className="font-mono text-xs font-bold text-teal-700 hover:underline"
                    >
                      {p.case_number}
                    </button>
                    <span className="ml-2 text-xs text-slate-600">{p.patient_name}</span>
                  </div>
                  <StatusBadge status={p.risk_level} label={`${Math.round(p.delay_probability * 100)}% (${p.risk_level})`} />
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  Delay: <strong>+{formatMinutes(p.predicted_delay_minutes)}</strong> • Est Total:{" "}
                  {formatMinutes(p.estimated_clearance_minutes)} (±{p.uncertainty_minutes}m) • Bottleneck:{" "}
                  <strong className="text-navy-900">{p.predicted_bottleneck_department}</strong>
                </div>
                {p.shap_explanations?.[0] && (
                  <div className="mt-1 text-[11px] text-slate-500">
                    Confidence: {Math.round((p.confidence_score || 0) * 100)}% • Top Driver:{" "}
                    <code>{p.shap_explanations[0].feature}</code> (SHAP {p.shap_explanations[0].shap_value})
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
