import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Activity, ArrowRight, BrainCircuit, Lock, Sparkles, UserPlus } from "lucide-react";
import { InteractiveSceneStage, PlatformShowcaseSection } from "@/components/Showcase3DGallery";
import { PulseBeacon } from "@/components/ui/MotionPrimitives";

export function LandingShowcasePage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-navy-950 text-white">
      {/* Top Floating Nav */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-navy-950/80 px-6 py-4 backdrop-blur-md lg:px-12">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500 shadow-lg shadow-teal-500/30">
              <Activity className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="text-lg font-extrabold tracking-tight">DischargeFlow AI</div>
              <div className="text-[11px] font-medium text-teal-300">TX-HSM-03 Command Platform</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
            >
              <Lock className="h-3.5 w-3.5 text-teal-300" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => navigate("/register")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-teal-500/25 transition hover:bg-teal-400"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Register Staff
            </button>
          </div>
        </div>
      </header>

      {/* Hero Stage */}
      <div className="relative overflow-hidden px-6 py-12 lg:px-12 lg:py-16">
        <motion.div
          animate={{ x: [0, 30, 0], y: [0, -20, 0], opacity: [0.25, 0.45, 0.25] }}
          transition={{ repeat: Infinity, duration: 12, ease: "easeInOut" }}
          className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-teal-500/20 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -24, 0], y: [0, 20, 0], opacity: [0.2, 0.35, 0.2] }}
          transition={{ repeat: Infinity, duration: 14, ease: "easeInOut" }}
          className="pointer-events-none absolute right-0 top-20 h-96 w-96 rounded-full bg-sky-500/15 blur-3xl"
        />

        <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3.5 py-1.5 text-xs font-semibold text-teal-200">
              <PulseBeacon color="teal" />
              Live Multi-Department Hospital Orchestration
            </div>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Zero Discharge Bottlenecks.{" "}
              <span className="bg-gradient-to-r from-teal-300 to-sky-300 bg-clip-text text-transparent">
                Full Bed Velocity.
              </span>
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Coordinate physician medical-ready signatures, Billing, Pharmacy, Nursing, Transport, departure gates,
              and 3D Ward Bed turnover with SHAP explainable AI and real-time WebSocket synchronization.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-6 py-3 text-sm font-bold text-white shadow-xl shadow-teal-500/25 transition hover:bg-teal-400"
              >
                Launch Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate("/register")}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                <Sparkles className="h-4 w-4 text-teal-300" />
                Create Staff Account
              </button>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-slate-300">
              <BrainCircuit className="h-5 w-5 shrink-0 text-teal-300" />
              <span>AI operational estimates predict delays & explain SHAP drivers — physicians retain 100% hold authority.</span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <InteractiveSceneStage />
          </div>
        </div>
      </div>

      <PlatformShowcaseSection onStartAuth={() => navigate("/login")} />
    </div>
  );
}
