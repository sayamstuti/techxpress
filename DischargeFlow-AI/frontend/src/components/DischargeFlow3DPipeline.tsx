import React from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Ambulance,
  ArrowRight,
  BedDouble,
  CreditCard,
  DoorOpen,
  HeartPulse,
  Pill,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { AnimatedProgressBar, PulseBeacon } from "@/components/ui/MotionPrimitives";
import type { DashboardMetrics } from "@/types";

export function DischargeFlow3DPipeline({ metrics }: { metrics: DashboardMetrics }) {
  const navigate = useNavigate();
  const deptMap = Object.fromEntries(metrics.department_clearance_status.map((d) => [d.task_type, d]));

  const deptNodes = [
    { key: "BILLING", title: "Billing", icon: CreditCard, route: "/clearances/billing" },
    { key: "PHARMACY", title: "Pharmacy", icon: Pill, route: "/clearances/pharmacy" },
    { key: "NURSING", title: "Nursing", icon: HeartPulse, route: "/clearances/nursing" },
    { key: "TRANSPORT", title: "Transport", icon: Ambulance, route: "/clearances/transport" },
  ];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-navy-800/30 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-6 text-white shadow-xl">
      {/* Subtle 3D Grid Backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(20,184,166,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,184,166,0.22) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
          transform: "perspective(600px) rotateX(28deg) scale(1.15)",
          transformOrigin: "center bottom",
        }}
      />

      <div className="relative z-10 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <PulseBeacon color="teal" />
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              Live 10-Step Clearance Pipeline
            </span>
          </div>
          <h3 className="mt-1 text-lg font-bold text-white">
            Automated Multi-Department Discharge Orchestration
          </h3>
        </div>
        <button
          type="button"
          onClick={() => navigate("/discharges")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-400/40 bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-200 transition hover:bg-teal-500/30"
        >
          Inspect Active Cases
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Interactive 3D Stage Grid */}
      <div className="relative z-10 grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
        {/* Stage 1: Physician Ready */}
        <motion.button
          type="button"
          whileHover={{ y: -4, scale: 1.02 }}
          onClick={() => navigate("/admissions")}
          className="lg:col-span-3 rounded-xl border border-white/15 bg-white/10 p-4 text-left backdrop-blur-md transition hover:border-teal-400/60"
        >
          <div className="flex items-center justify-between">
            <span className="rounded-lg bg-teal-500/20 p-2 text-teal-300">
              <Stethoscope className="h-4 w-4" />
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-teal-200">
              Gate 1
            </span>
          </div>
          <div className="mt-3 text-sm font-bold text-white">Doctor Medical-Ready</div>
          <div className="mt-1 text-2xl font-extrabold text-teal-300">
            {metrics.kpis.medically_ready_patients}
          </div>
          <div className="text-[11px] text-slate-300">Authorized active cases</div>
        </motion.button>

        {/* Animated Flow Connector */}
        <div className="hidden items-center justify-center lg:col-span-1 lg:flex">
          <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/15">
            <motion.div
              className="absolute inset-y-0 w-1/2 rounded-full bg-gradient-to-r from-transparent via-teal-400 to-transparent"
              animate={{ x: ["-100%", "220%"] }}
              transition={{ repeat: Infinity, duration: 1.8, ease: "linear" }}
            />
          </div>
        </div>

        {/* Stage 2: 4 Parallel Department Desks */}
        <div className="grid grid-cols-2 gap-2.5 lg:col-span-5">
          {deptNodes.map((node, i) => {
            const Icon = node.icon;
            const stats = deptMap[node.key];
            const openCount = (stats?.pending || 0) + (stats?.in_progress || 0);
            const overdue = stats?.overdue || 0;
            return (
              <motion.button
                key={node.key}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                whileHover={{ y: -3, scale: 1.02 }}
                onClick={() => navigate(node.route)}
                className="rounded-xl border border-white/15 bg-navy-900/70 p-3 text-left backdrop-blur-md transition hover:border-teal-400/70"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Icon className="h-3.5 w-3.5 text-teal-400" />
                    {node.title}
                  </span>
                  {overdue > 0 ? (
                    <span className="rounded-full bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                      {overdue} SLA!
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-teal-300">{stats?.sla_compliance_pct ?? 100}%</span>
                  )}
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-lg font-bold text-white">{openCount}</span>
                  <span className="text-[11px] text-slate-400">open • {stats?.avg_minutes ?? 0}m avg</span>
                </div>
                <div className="mt-2">
                  <AnimatedProgressBar
                    pct={stats?.sla_compliance_pct ?? 100}
                    colorClass={overdue > 0 ? "from-rose-500 to-amber-400" : "from-teal-400 to-emerald-400"}
                  />
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Animated Flow Connector */}
        <div className="hidden items-center justify-center lg:col-span-1 lg:flex">
          <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/15">
            <motion.div
              className="absolute inset-y-0 w-1/2 rounded-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent"
              animate={{ x: ["-100%", "220%"] }}
              transition={{ repeat: Infinity, duration: 1.8, ease: "linear", delay: 0.6 }}
            />
          </div>
        </div>

        {/* Stage 3: Clinical Gate -> Departure -> Bed Release */}
        <motion.button
          type="button"
          whileHover={{ y: -4, scale: 1.02 }}
          onClick={() => navigate("/beds")}
          className="lg:col-span-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-left backdrop-blur-md transition hover:border-emerald-300"
        >
          <div className="flex items-center justify-between text-emerald-300">
            <DoorOpen className="h-4 w-4" />
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="mt-2 text-xs font-bold text-white">Departure & Bed Release</div>
          <div className="mt-1 flex items-center gap-2 text-xl font-extrabold text-emerald-300">
            <BedDouble className="h-4 w-4" />
            {metrics.kpis.available_beds} Free
          </div>
          <div className="text-[11px] text-slate-300">
            {metrics.kpis.completed_discharges} discharged safely
          </div>
        </motion.button>
      </div>
    </div>
  );
}
