import React from "react";
import { motion } from "framer-motion";
import { Ambulance, CheckCircle2, Clock, CreditCard, HeartPulse, Pill, ShieldAlert, Sparkles } from "lucide-react";
import type { DischargeCase } from "@/types";

const TASK_META: Record<string, { icon: React.ComponentType<{ className?: string }>; label: string }> = {
  BILLING: { icon: CreditCard, label: "Billing" },
  PHARMACY: { icon: Pill, label: "Pharmacy" },
  NURSING: { icon: HeartPulse, label: "Nursing" },
  TRANSPORT: { icon: Ambulance, label: "Transport" },
};

export function Discharge3DOrbTracker({ dc }: { dc: DischargeCase }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-navy-800 bg-gradient-to-br from-navy-950 via-navy-900 to-teal-950 p-6 text-white shadow-xl">
      <div className="relative z-10 flex flex-col items-center justify-between gap-6 lg:flex-row">
        {/* 3D Orbital Core */}
        <div className="relative flex h-52 w-52 shrink-0 items-center justify-center" style={{ perspective: 900 }}>
          {/* Outer rotating orbital ring */}
          <motion.div
            animate={{ rotateZ: 360 }}
            transition={{ repeat: Infinity, duration: 22, ease: "linear" }}
            style={{ transform: "rotateX(58deg)" }}
            className="absolute inset-1 rounded-full border-2 border-dashed border-teal-400/40"
          />
          {/* Inner counter-rotating ring */}
          <motion.div
            animate={{ rotateZ: -360 }}
            transition={{ repeat: Infinity, duration: 15, ease: "linear" }}
            style={{ transform: "rotateX(58deg)" }}
            className="absolute inset-6 rounded-full border border-teal-300/30"
          />

          {/* Central 3D Progress Core */}
          <motion.div
            animate={{ y: [0, -5, 0] }}
            transition={{ repeat: Infinity, duration: 3.5, ease: "easeInOut" }}
            className={`relative z-10 flex h-28 w-28 flex-col items-center justify-center rounded-full border-2 shadow-2xl backdrop-blur-md ${
              dc.clinical_hold
                ? "border-rose-400 bg-rose-950/80 shadow-rose-500/30"
                : dc.completion_progress === 100
                ? "border-emerald-400 bg-emerald-950/80 shadow-emerald-500/30"
                : "border-teal-400 bg-navy-900/90 shadow-teal-500/30"
            }`}
          >
            {dc.clinical_hold ? (
              <ShieldAlert className="h-6 w-6 text-rose-400" />
            ) : dc.completion_progress === 100 ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-400" />
            ) : (
              <Sparkles className="h-5 w-5 text-teal-300" />
            )}
            <span className="mt-1 text-2xl font-extrabold text-white">{dc.completion_progress}%</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-200">
              {dc.clinical_hold ? "MD Hold" : "Cleared"}
            </span>
          </motion.div>
        </div>

        {/* 4 Floating 3D Satellite Clearance Cards */}
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          {dc.clearance_tasks.map((task, idx) => {
            const meta = TASK_META[task.task_type] || { icon: Clock, label: task.task_type };
            const Icon = meta.icon;
            const done = task.status === "COMPLETED";
            const overdue = task.status === "OVERDUE" || task.is_overdue;
            return (
              <motion.div
                key={task.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.07 }}
                whileHover={{ y: -3, scale: 1.02 }}
                className={`rounded-xl border p-4 backdrop-blur-md ${
                  done
                    ? "border-emerald-400/50 bg-emerald-500/15"
                    : overdue
                    ? "border-rose-400/60 bg-rose-500/15"
                    : "border-white/15 bg-white/10"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-bold text-white">
                    <Icon className="h-4 w-4 text-teal-300" />
                    {meta.label}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      done
                        ? "bg-emerald-500/30 text-emerald-200"
                        : overdue
                        ? "bg-rose-500/30 text-rose-200"
                        : "bg-amber-500/25 text-amber-200"
                    }`}
                  >
                    {task.status.replace(/_/g, " ")}
                  </span>
                </div>
                <div className="mt-2 text-xs text-slate-300">
                  SLA: {task.sla_minutes}m • {task.assigned_to_name || "Department Pool"}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
