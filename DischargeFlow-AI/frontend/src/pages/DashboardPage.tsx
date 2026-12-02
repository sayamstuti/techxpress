import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BedDouble,
  BrainCircuit,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ClipboardList,
  Cpu,
  Timer,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analyticsApi } from "@/services/endpoints";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, CardHeader, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { AnimatedCounter, AnimatedProgressBar, MotionFadeIn, PulseBeacon, Tilt3DCard } from "@/components/ui/MotionPrimitives";
import { DischargeFlow3DPipeline } from "@/components/DischargeFlow3DPipeline";
import { ShiftHandoff3DModal } from "@/components/ShiftHandoff3DModal";
import { formatDateTime } from "@/utils/format";

const ROLE_FOCUS_MAP: Record<string, { label: string; route: string }> = {
  DOCTOR: { label: "My Admissions & Readiness", route: "/admissions" },
  BILLING_STAFF: { label: "Billing Clearance Desk", route: "/clearances/billing" },
  PHARMACIST: { label: "Pharmacy Clearance Desk", route: "/clearances/pharmacy" },
  NURSE: { label: "Nursing Clearance Desk", route: "/clearances/nursing" },
  TRANSPORT_STAFF: { label: "Transport Dispatch Desk", route: "/clearances/transport" },
  HOSPITAL_ADMIN: { label: "Department Workload Matrix", route: "/departments" },
  SUPER_ADMIN: { label: "Department Workload Matrix", route: "/departments" },
  AUDITOR: { label: "HIPAA Audit Trail", route: "/audit-logs" },
};

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const roleFocus = ROLE_FOCUS_MAP[user?.role_name || ""] || { label: "Active Discharge Queue", route: "/discharges" };
  const [handoffOpen, setHandoffOpen] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: analyticsApi.dashboard,
    refetchInterval: 30000,
  });

  const { data: aiRecs } = useQuery({
    queryKey: ["ai", "recommendations"],
    queryFn: () => analyticsApi.recommendations(),
    refetchInterval: 30000,
  });

  const { data: modelPerf } = useQuery({
    queryKey: ["ai", "model-performance"],
    queryFn: analyticsApi.modelPerformance,
    refetchInterval: 60000,
  });

  if (isLoading || !data) {
    return <LoadingState message="Loading live hospital command center..." />;
  }

  const { kpis, department_clearance_status, discharge_trend, ward_occupancy, activity_feed } = data;

  const statCards = [
    {
      label: "Total Admitted",
      value: kpis.total_admitted_patients,
      suffix: "",
      icon: Users,
      accent: "text-navy-700 bg-navy-50",
      sub: `${kpis.bed_occupancy_rate}% bed occupancy`,
    },
    {
      label: "Medically Ready",
      value: kpis.medically_ready_patients,
      suffix: "",
      icon: Activity,
      accent: "text-teal-700 bg-teal-50",
      sub: `${kpis.pending_discharge_cases} active clearance`,
    },
    {
      label: "Completed Discharges",
      value: kpis.completed_discharges,
      suffix: "",
      icon: CheckCircle2,
      accent: "text-emerald-700 bg-emerald-50",
      sub: `Avg ${kpis.avg_discharge_processing_minutes} min turnaround`,
    },
    {
      label: "Available Beds",
      value: kpis.available_beds,
      suffix: ` / ${kpis.total_beds}`,
      icon: BedDouble,
      accent: "text-sky-700 bg-sky-50",
      sub: `${kpis.occupied_beds} currently occupied`,
    },
    {
      label: "Delayed Cases",
      value: kpis.delayed_discharge_cases,
      suffix: "",
      icon: AlertTriangle,
      accent: kpis.delayed_discharge_cases > 0 ? "text-rose-700 bg-rose-50" : "text-slate-700 bg-slate-100",
      sub: "Overdue SLA or clinical hold",
    },
    {
      label: "Avg Processing Time",
      value: kpis.avg_discharge_processing_minutes,
      suffix: "m",
      icon: Timer,
      accent: "text-amber-700 bg-amber-50",
      sub: "Medical ready to departure",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hospital Discharge Command Center"
        description="Real-time bed turnover, multi-department clearance SLAs, and bottleneck monitoring."
        actions={
          <>
            <Button variant="secondary" onClick={() => setHandoffOpen(true)}>
              <ClipboardCheck className="h-4 w-4 text-teal-300" />
              Shift Handoff Briefing
            </Button>
            <Button variant="outline" onClick={() => navigate("/patients/register")}>
              <UserPlus className="h-4 w-4 text-teal-600" />
              Register Patient
            </Button>
            <Button variant="outline" onClick={() => navigate("/admissions")}>
              <ClipboardList className="h-4 w-4" />
              Admissions
            </Button>
            <Button onClick={() => navigate("/discharges")}>
              <Clock className="h-4 w-4" />
              Discharge Queue
            </Button>
          </>
        }
      />

      {/* 3D Command Hero & Live Telemetry Banner */}
      <MotionFadeIn>
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-navy-950 text-white shadow-lg">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="relative z-10 flex flex-col justify-between p-6 lg:col-span-7">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3 py-1 text-xs font-semibold text-teal-200">
                  <PulseBeacon color="teal" />
                  Live Multi-Department Synchronization
                </div>
                <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white">
                  Clinical Operations & Bed Velocity Overview
                </h2>
                <p className="mt-1.5 max-w-xl text-sm text-slate-300">
                  Track every patient from physician medical-ready certification through Billing, Pharmacy, Nursing,
                  and Transport clearance to verified bed turnover.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Button size="sm" onClick={() => navigate("/ai-analytics")}>
                  <BrainCircuit className="h-4 w-4" />
                  Inspect AI Bottlenecks
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/20 bg-white/10 text-white hover:bg-white/20"
                  onClick={() => navigate("/beds")}
                >
                  <BedDouble className="h-4 w-4 text-teal-300" />
                  Live Ward Capacity ({kpis.available_beds} Free)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-teal-400/35 bg-teal-500/15 text-teal-100 hover:bg-teal-500/25"
                  onClick={() => navigate(roleFocus.route)}
                >
                  {roleFocus.label}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
              {modelPerf?.active_models?.length ? (
                <button
                  type="button"
                  onClick={() => navigate("/ai-analytics")}
                  className="mt-4 inline-flex w-fit flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-left text-[11px] text-slate-300 transition hover:border-teal-400/40 hover:bg-white/10"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold text-teal-300">
                    <Cpu className="h-3.5 w-3.5" />
                    AI Engine Ready ({modelPerf.active_models[0]?.version || "v1"})
                  </span>
                  {modelPerf.evaluation_report?.classification?.roc_auc != null && (
                    <span>
                      Delay ROC-AUC:{" "}
                      <strong className="font-mono text-white">
                        {String(modelPerf.evaluation_report.classification.roc_auc)}
                      </strong>
                    </span>
                  )}
                  {modelPerf.evaluation_report?.regression?.mae != null && (
                    <span>
                      ETA MAE:{" "}
                      <strong className="font-mono text-white">
                        {String(modelPerf.evaluation_report.regression.mae)}m
                      </strong>
                    </span>
                  )}
                </button>
              ) : null}
            </div>

            <div className="relative min-h-[190px] overflow-hidden lg:col-span-5">
              <motion.img
                src="/images/hero-hospital-3d.jpg"
                alt="Smart Hospital 3D Command View"
                animate={{ scale: [1, 1.03, 1] }}
                transition={{ repeat: Infinity, duration: 12, ease: "easeInOut" }}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/35 to-transparent" />
            </div>
          </div>
        </div>
      </MotionFadeIn>

      {/* 3D Tilt KPI Cards with Animated Counters */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
        {statCards.map((item, idx) => {
          const Icon = item.icon;
          return (
            <MotionFadeIn key={item.label} delay={idx * 0.04}>
              <Tilt3DCard className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {item.label}
                  </span>
                  <div className={`rounded-lg p-2 ${item.accent}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-extrabold text-navy-900">
                  <AnimatedCounter value={item.value} suffix={item.suffix} />
                </div>
                <div className="mt-1 text-xs text-slate-500">{item.sub}</div>
              </Tilt3DCard>
            </MotionFadeIn>
          );
        })}
      </div>

      {/* Interactive 3D 10-Step Workflow Pipeline */}
      <MotionFadeIn delay={0.12}>
        <DischargeFlow3DPipeline metrics={data} />
      </MotionFadeIn>

      {/* Live AI Operational Recommendations Strip */}
      {aiRecs?.recommendations?.length ? (
        <MotionFadeIn delay={0.14}>
          <Card>
            <CardHeader
              title="AI Operational Recommendations"
              subtitle={aiRecs.disclaimer}
              actions={
                <Button size="sm" variant="outline" onClick={() => navigate("/ai-analytics")}>
                  Full Bottleneck Analysis
                </Button>
              }
            />
            <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-3">
              {aiRecs.recommendations.slice(0, 3).map((rec: any, idx: number) => (
                <Tilt3DCard
                  key={idx}
                  intensity={5}
                  className="flex flex-col justify-between bg-slate-50/70 p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={rec.priority} />
                      <span className="text-[11px] font-semibold text-slate-500">{rec.department}</span>
                    </div>
                    <div className="mt-2 text-xs font-bold text-navy-900">{rec.title}</div>
                    <p className="mt-1 text-xs text-slate-600">{rec.action}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(rec.route)}
                    className="mt-3 text-left text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Take Action →
                  </button>
                </Tilt3DCard>
              ))}
            </div>
          </Card>
        </MotionFadeIn>
      ) : null}

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="7-Day Discharge Velocity" subtitle="Initiated vs Completed Discharges" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={discharge_trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="initiated" stroke="#0d2340" fill="#d8e5f5" name="Initiated" />
                <Area type="monotone" dataKey="completed" stroke="#0d9488" fill="#ccfbf1" name="Completed" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Ward Bed Capacity & Occupancy" subtitle="Occupied vs Available Beds by Ward" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ward_occupancy}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="occupied" stackId="a" fill="#112f54" name="Occupied" radius={[0, 0, 0, 0]} />
                <Bar dataKey="available" stackId="a" fill="#14b8a6" name="Available" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Department Clearance Matrix + Activity Feed */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Department Clearance Status"
            subtitle="Live task backlog, SLA breaches, and turnaround averages"
            actions={
              <Button variant="ghost" size="sm" onClick={() => navigate("/departments")}>
                Open Department Hub
              </Button>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-4 py-3">Pending</th>
                  <th className="px-4 py-3">In Progress</th>
                  <th className="px-4 py-3">Overdue</th>
                  <th className="px-4 py-3">Completed</th>
                  <th className="px-4 py-3">Avg Time</th>
                  <th className="px-4 py-3">SLA %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {department_clearance_status.map((dept) => {
                  const deptRouteMap: Record<string, string> = {
                    BILLING: "/clearances/billing",
                    PHARMACY: "/clearances/pharmacy",
                    NURSING: "/clearances/nursing",
                    TRANSPORT: "/clearances/transport",
                  };
                  return (
                    <tr
                      key={dept.task_type}
                      onClick={() => navigate(deptRouteMap[dept.task_type] || "/departments")}
                      className="cursor-pointer transition-colors hover:bg-teal-50/50"
                    >
                      <td className="px-5 py-3 font-medium text-navy-900">{dept.label}</td>
                      <td className="px-4 py-3">{dept.pending}</td>
                      <td className="px-4 py-3">{dept.in_progress}</td>
                      <td className="px-4 py-3">
                        {dept.overdue > 0 ? (
                          <StatusBadge status="OVERDUE" label={`${dept.overdue} Overdue`} />
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-emerald-700">{dept.completed}</td>
                      <td className="px-4 py-3 text-slate-600">{dept.avg_minutes}m</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-16">
                            <AnimatedProgressBar pct={dept.sla_compliance_pct} />
                          </div>
                          <span className="font-semibold text-teal-700">{dept.sla_compliance_pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Real-Time Activity Feed"
            subtitle="Latest clinical & clearance events"
            actions={
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  navigate(
                    ["SUPER_ADMIN", "HOSPITAL_ADMIN", "AUDITOR"].includes(user?.role_name || "")
                      ? "/audit-logs"
                      : "/notifications"
                  )
                }
              >
                {["SUPER_ADMIN", "HOSPITAL_ADMIN", "AUDITOR"].includes(user?.role_name || "") ? "Audit Trail" : "Alerts"}
              </Button>
            }
          />
          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {activity_feed.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">No recent events recorded.</div>
            ) : (
              activity_feed.map((evt) => (
                <div key={evt.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={evt.action} />
                    <span className="text-[11px] text-slate-400">{formatDateTime(evt.created_at)}</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-700">{evt.description}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {evt.actor_email} ({evt.actor_role})
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <ShiftHandoff3DModal open={handoffOpen} onClose={() => setHandoffOpen(false)} />
    </div>
  );
}
