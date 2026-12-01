import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Ambulance,
  ArrowRight,
  BedDouble,
  BrainCircuit,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  HeartPulse,
  Maximize2,
  Pause,
  Pill,
  Play,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { Modal } from "@/components/ui/Primitives";
import { AnimatedCounter, MotionFadeIn, PulseBeacon, Tilt3DCard } from "@/components/ui/MotionPrimitives";

export interface SceneSlide {
  id: string;
  image: string;
  badge: string;
  title: string;
  subtitle: string;
  metric: string;
  metricLabel: string;
}

export const HOSPITAL_3D_SCENES: SceneSlide[] = [
  {
    id: "command",
    image: "/images/hero-hospital-3d.jpg",
    badge: "Enterprise Control Tower",
    title: "Smart Hospital Command Center",
    subtitle: "Real-time orchestration from medical readiness through verified bed turnover.",
    metric: "10-Step",
    metricLabel: "Atomic Workflow",
  },
  {
    id: "ai-core",
    image: "/images/ai-brain-medical-3d.jpg",
    badge: "Explainable AI Engine",
    title: "XGBoost + SHAP Neural Core",
    subtitle: "Chronologically validated delay prediction with transparent feature attributions.",
    metric: "0.855 AUC",
    metricLabel: "80/20 Split Validated",
  },
  {
    id: "icu",
    image: "/images/icu-suite-3d.jpg",
    badge: "3D Critical Care Digital Twin",
    title: "ICU & Step-Down Suite Telemetry",
    subtitle: "High-acuity bed lock & bedside clearance visibility with physician hold gates.",
    metric: "Real-Time",
    metricLabel: "Acuity Tracking",
  },
  {
    id: "nursing",
    image: "/images/nursing-station-3d.jpg",
    badge: "Bedside Command Console",
    title: "Nursing Preparation Station",
    subtitle: "Hemodynamic stability sign-off, IV line removal, and discharge patient teaching.",
    metric: "5 Checks",
    metricLabel: "Safety Protocol",
  },
  {
    id: "departments",
    image: "/images/dept-command-3d.jpg",
    badge: "4-Unit Parallel Sync",
    title: "Inter-Departmental SLA Matrix",
    subtitle: "Automatic SLA timers, self-claim queues, and bulk supervisor escalations.",
    metric: "4 Desks",
    metricLabel: "Parallel Clearance",
  },
  {
    id: "surgical",
    image: "/images/surgical-suite-3d.jpg",
    badge: "Surgical Recovery Bay",
    title: "Perioperative Bed Flow",
    subtitle: "Eliminate PACU holding delays with predictive discharge readiness windows.",
    metric: "7.3m MAE",
    metricLabel: "ETA Precision",
  },
  {
    id: "transport",
    image: "/images/ambulance-transport-3d.jpg",
    badge: "Exit Bay & Dispatch",
    title: "Smart Departure & Mobility Canopy",
    subtitle: "Wheelchair, stretcher, and ambulance dispatch coordinated prior to exit gate.",
    metric: "Zero-Lag",
    metricLabel: "Last-Mile Exit",
  },
  {
    id: "ward",
    image: "/images/ward-bed-3d.jpg",
    badge: "Departure-Gated Beds",
    title: "Inpatient Ward & EVS Turnover",
    subtitle: "Occupied beds transition to EVS cleaning only after confirmed patient departure.",
    metric: "100% Gated",
    metricLabel: "Bed Safety",
  },
  {
    id: "billing-rx",
    image: "/images/billing-pharmacy-3d.jpg",
    badge: "Revenue & Rx Verification",
    title: "Billing & Pharmacy Telemetry Stage",
    subtitle: "Holographic insurance co-pay reconciliation paired with automated medication safety checks.",
    metric: "Fast Claim",
    metricLabel: "Atomic Clearance",
  },
];

export function InteractiveSceneStage({
  scenes = HOSPITAL_3D_SCENES,
  className = "",
}: {
  scenes?: SceneSlide[];
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % scenes.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [playing, scenes.length]);

  const current = scenes[index] || scenes[0];

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="relative h-64 overflow-hidden rounded-2xl border border-white/15 bg-navy-900 shadow-2xl sm:h-72">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="absolute inset-0"
          >
            <motion.img
              src={current.image}
              alt={current.title}
              animate={{ scale: [1, 1.04, 1] }}
              transition={{ repeat: Infinity, duration: 14, ease: "easeInOut" }}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/35 to-navy-950/25" />
          </motion.div>
        </AnimatePresence>

        {/* Floating Specular Sweep */}
        <motion.div
          animate={{ x: ["-120%", "220%"] }}
          transition={{ repeat: Infinity, duration: 7, ease: "easeInOut", repeatDelay: 3 }}
          className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-teal-300/10 to-transparent skew-x-12"
        />

        {/* Top Scene HUD */}
        <div className="relative z-10 flex items-center justify-between p-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/35 bg-navy-950/75 px-3 py-1 text-[11px] font-semibold text-teal-200 backdrop-blur-md">
            <PulseBeacon color="teal" />
            {current.badge}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label={playing ? "Pause 3D reel" : "Play 3D reel"}
              onClick={() => setPlaying((p) => !p)}
              className="rounded-lg border border-white/15 bg-navy-950/70 p-1.5 text-white backdrop-blur transition hover:bg-navy-900"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              aria-label="Previous 3D scene"
              onClick={() => setIndex((i) => (i - 1 + scenes.length) % scenes.length)}
              className="rounded-lg border border-white/15 bg-navy-950/70 p-1.5 text-white backdrop-blur transition hover:bg-navy-900"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Next 3D scene"
              onClick={() => setIndex((i) => (i + 1) % scenes.length)}
              className="rounded-lg border border-white/15 bg-navy-950/70 p-1.5 text-white backdrop-blur transition hover:bg-navy-900"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom Caption Glass Card */}
        <div className="absolute bottom-3 left-3 right-3 z-10 flex items-end justify-between gap-3 rounded-xl border border-white/15 bg-navy-950/75 p-3.5 backdrop-blur-md">
          <div className="min-w-0">
            <div className="truncate text-sm font-extrabold text-white">{current.title}</div>
            <p className="mt-0.5 line-clamp-1 text-xs text-slate-300">{current.subtitle}</p>
          </div>
          <div className="shrink-0 rounded-lg border border-teal-400/30 bg-teal-500/15 px-3 py-1 text-right">
            <div className="text-xs font-extrabold text-teal-300">{current.metric}</div>
            <div className="text-[9px] uppercase tracking-wider text-slate-300">{current.metricLabel}</div>
          </div>
        </div>
      </div>

      {/* Clickable 3D Thumbnail Filmstrip */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-9">
        {scenes.map((scene, sIdx) => {
          const active = sIdx === index;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => {
                setIndex(sIdx);
                setPlaying(false);
              }}
              className={`group relative h-12 overflow-hidden rounded-lg border transition ${
                active ? "border-teal-400 ring-2 ring-teal-400/40" : "border-white/15 opacity-65 hover:opacity-100"
              }`}
              title={scene.title}
            >
              <img src={scene.image} alt={scene.title} className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-navy-950/25 group-hover:bg-transparent" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PlatformShowcaseSection({ onStartAuth }: { onStartAuth?: () => void }) {
  const [lightbox, setLightbox] = useState<SceneSlide | null>(null);

  const stages = [
    { icon: Stethoscope, label: "1. MD Medical Ready", color: "text-teal-300" },
    { icon: CreditCard, label: "2. Billing Sync", color: "text-sky-300" },
    { icon: Pill, label: "3. Pharmacy MAR", color: "text-emerald-300" },
    { icon: HeartPulse, label: "4. Nursing Prep", color: "text-amber-300" },
    { icon: Ambulance, label: "5. Exit Dispatch", color: "text-sky-300" },
    { icon: BedDouble, label: "6. EVS Bed Free", color: "text-teal-300" },
  ];

  return (
    <section className="relative overflow-hidden border-t border-white/10 bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950 px-6 py-16 text-white lg:px-12">
      <div className="mx-auto max-w-7xl space-y-14">
        {/* Section Header + Live Metrics Ribbon */}
        <MotionFadeIn>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3 py-1 text-xs font-semibold text-teal-200">
                <Sparkles className="h-3.5 w-3.5" />
                Complete 3D Architectural Digital Twin Showcase
              </div>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Every Clinical Desk Connected in Real Time
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">
                Inspect every hospital command wing in photorealistic 3D, backed by chronological XGBoost ML models,
                SHAP explainability, and strict physician clinical hold governance.
              </p>
            </div>
            {onStartAuth && (
              <button
                type="button"
                onClick={onStartAuth}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-teal-500/25 transition hover:bg-teal-400"
              >
                Enter Command Center
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </MotionFadeIn>

        {/* Animated 6-Node Orchestra Flow Ribbon */}
        <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-white/5 p-5 backdrop-blur-md">
          <div className="mb-3 flex items-center justify-between text-xs font-semibold text-teal-300">
            <span className="flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Automated 10-Step Discharge Architecture
            </span>
            <span className="text-slate-300">Zero Manual Phone Tag</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {stages.map((st, idx) => {
              const Icon = st.icon;
              return (
                <motion.div
                  key={st.label}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.06 }}
                  whileHover={{ y: -4 }}
                  className="relative rounded-xl border border-white/10 bg-navy-950/80 p-3.5 text-xs shadow-lg"
                >
                  <Icon className={`h-5 w-5 ${st.color}`} />
                  <div className="mt-2 font-bold text-white">{st.label}</div>
                  <motion.div
                    animate={{ scaleX: [0.3, 1, 0.3], opacity: [0.35, 0.9, 0.35] }}
                    transition={{ repeat: Infinity, duration: 2.8, delay: idx * 0.35 }}
                    className="mt-2 h-1 origin-left rounded-full bg-gradient-to-r from-teal-400 to-sky-400"
                  />
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* 9-Scene Photorealistic 3D Lightbox Gallery */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {HOSPITAL_3D_SCENES.map((scene, idx) => (
            <MotionFadeIn key={scene.id} delay={idx * 0.04}>
              <Tilt3DCard
                intensity={7}
                className="group overflow-hidden border-white/15 bg-navy-950/90 text-white"
              >
                <button
                  type="button"
                  onClick={() => setLightbox(scene)}
                  className="flex h-full w-full flex-col text-left"
                >
                  <div className="relative h-40 w-full overflow-hidden">
                    <img
                      src={scene.image}
                      alt={scene.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/25 to-transparent" />
                    <span className="absolute left-3 top-3 rounded-full border border-teal-400/35 bg-navy-950/80 px-2.5 py-0.5 text-[10px] font-bold text-teal-200 backdrop-blur">
                      {scene.badge}
                    </span>
                    <span className="absolute right-3 top-3 rounded-lg bg-black/50 p-1.5 text-white opacity-0 transition group-hover:opacity-100">
                      <Maximize2 className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="text-sm font-extrabold text-white">{scene.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{scene.subtitle}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px]">
                      <span className="font-bold text-teal-300">{scene.metric}</span>
                      <span className="text-slate-400">{scene.metricLabel}</span>
                    </div>
                  </div>
                </button>
              </Tilt3DCard>
            </MotionFadeIn>
          ))}
        </div>

        {/* Verified Architectural KPIs */}
        <div className="grid grid-cols-2 gap-4 rounded-2xl border border-teal-400/20 bg-navy-950/80 p-6 sm:grid-cols-4">
          {[
            { label: "Frontend Modules", val: 20, suffix: "", sub: "Role-scoped portals" },
            { label: "XGBoost ROC-AUC", val: 0.85, suffix: "", sub: "Time-split validated" },
            { label: "Parallel Clearances", val: 4, suffix: " Depts", sub: "SLA timer engine" },
            { label: "Clinical Hold Override", val: 0, suffix: "%", sub: "Physician safety lock" },
          ].map((k) => (
            <div key={k.label} className="text-center">
              <div className="text-2xl font-extrabold text-teal-300 sm:text-3xl">
                <AnimatedCounter value={k.val} suffix={k.suffix} />
              </div>
              <div className="mt-1 text-xs font-bold text-white">{k.label}</div>
              <div className="text-[11px] text-slate-400">{k.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Lightbox Scene Inspector */}
      <Modal
        open={Boolean(lightbox)}
        onClose={() => setLightbox(null)}
        title={lightbox?.title || "3D Command Scene"}
        maxWidth="max-w-3xl"
      >
        {lightbox && (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-navy-950">
              <motion.img
                src={lightbox.image}
                alt={lightbox.title}
                animate={{ scale: [1, 1.03, 1] }}
                transition={{ repeat: Infinity, duration: 10, ease: "easeInOut" }}
                className="max-h-[420px] w-full object-cover"
              />
              <span className="absolute left-4 top-4 rounded-full bg-navy-950/85 px-3 py-1 text-xs font-bold text-teal-300 backdrop-blur">
                {lightbox.badge}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
              <div>
                <div className="text-sm font-bold text-navy-900">{lightbox.title}</div>
                <p className="mt-0.5 text-xs text-slate-600">{lightbox.subtitle}</p>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-navy-900 px-3 py-2 text-xs text-white">
                <ShieldCheck className="h-4 w-4 text-teal-400" />
                <span>
                  {lightbox.metric} • {lightbox.metricLabel}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
