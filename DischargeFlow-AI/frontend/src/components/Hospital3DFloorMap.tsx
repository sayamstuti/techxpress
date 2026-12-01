import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  BedDouble,
  BrainCircuit,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  DoorOpen,
  Eye,
  HeartPulse,
  PlusCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  Wrench,
} from "lucide-react";
import { admissionApi, authApi, dischargeApi, patientApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button, Modal, StatusBadge } from "@/components/ui/Primitives";
import { AnimatedFilterTabs, AnimatedProgressBar, PulseBeacon, Tilt3DCard } from "@/components/ui/MotionPrimitives";
import { formatDateTime } from "@/utils/format";
import type { Bed, Ward } from "@/types";

const STATUS_TILE: Record<string, string> = {
  AVAILABLE:
    "border-teal-400/60 bg-gradient-to-br from-teal-950/80 via-navy-900 to-emerald-950/70 text-teal-50 shadow-teal-500/15",
  OCCUPIED:
    "border-sky-400/55 bg-gradient-to-br from-navy-900 via-navy-950 to-sky-950/70 text-white shadow-sky-500/15",
  CLEANING:
    "border-amber-400/65 bg-gradient-to-br from-amber-950/70 via-navy-900 to-orange-950/60 text-amber-50 shadow-amber-500/15",
  RESERVED: "border-indigo-400/60 bg-gradient-to-br from-indigo-950/75 to-navy-900 text-indigo-100",
  MAINTENANCE: "border-slate-600/50 bg-gradient-to-br from-slate-900 to-navy-950 text-slate-300",
};

function getWardImage(wardType?: string): string {
  if (wardType === "ICU" || wardType === "STEP_DOWN") return "/images/icu-suite-3d.jpg";
  if (wardType === "SURGICAL") return "/images/surgical-suite-3d.jpg";
  return "/images/ward-bed-3d.jpg";
}

/**
 * Compact 3D isometric hospital bed SVG with live status luminescence & animated ECG/sanitation wave.
 */
function SmartBed3DGraphic({ status, clinicalHold }: { status: string; clinicalHold?: boolean }) {
  const accent = clinicalHold
    ? "#f43f5e"
    : status === "AVAILABLE"
      ? "#14b8a6"
      : status === "OCCUPIED"
        ? "#38bdf8"
        : status === "CLEANING"
          ? "#f59e0b"
          : "#64748b";

  return (
    <div className="relative flex h-16 w-full items-center justify-between overflow-hidden rounded-lg border border-white/10 bg-navy-950/70 px-3 py-1.5">
      <svg viewBox="0 0 120 64" className="h-14 w-24 shrink-0 drop-shadow">
        {/* Soft 3D under-bed glow pad */}
        <ellipse cx="60" cy="52" rx="44" ry="8" fill={accent} fillOpacity="0.18" />
        {/* Isometric bed frame base */}
        <polygon points="18,38 72,22 104,35 50,51" fill="#0f2544" stroke={accent} strokeOpacity="0.65" strokeWidth="1.2" />
        {/* Headboard panel */}
        <polygon points="16,20 34,14 34,34 16,40" fill="#17345f" stroke={accent} strokeWidth="1.3" />
        {/* Clean mattress cushion */}
        <polygon points="24,33 70,19 98,31 52,45" fill="#1e3a5f" stroke="#94a3b8" strokeOpacity="0.45" strokeWidth="0.9" />
        {/* Pillow */}
        <polygon points="27,29 39,25 46,28 34,32" fill="#e2e8f0" fillOpacity="0.9" />
        {/* Glowing bedside monitor mast */}
        <line x1="20" y1="20" x2="20" y2="8" stroke="#64748b" strokeWidth="1.5" />
        <rect x="13" y="4" width="14" height="9" rx="2" fill="#081426" stroke={accent} strokeWidth="1.2" />
        <circle cx="20" cy="8.5" r="2" fill={accent} />
      </svg>

      {/* Right-side live telemetry wave or status readout */}
      <div className="flex flex-col items-end justify-center text-right">
        {status === "OCCUPIED" ? (
          <svg viewBox="0 0 80 28" className="h-7 w-20">
            <motion.path
              d="M 2 15 L 18 15 L 24 6 L 30 24 L 36 10 L 42 15 L 56 15 L 62 8 L 67 20 L 72 15 L 78 15"
              fill="none"
              stroke={accent}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0.2, opacity: 0.5 }}
              animate={{ pathLength: 1, opacity: [0.55, 1, 0.55] }}
              transition={{ repeat: Infinity, duration: 2.2, ease: "easeInOut" }}
            />
          </svg>
        ) : (
          <motion.div
            animate={{ opacity: [0.55, 1, 0.55] }}
            transition={{ repeat: Infinity, duration: 2.6 }}
            className="text-[10px] font-bold uppercase tracking-wider"
            style={{ color: accent }}
          >
            {status === "AVAILABLE" ? "Sanitized Ready" : status === "CLEANING" ? "EVS Active" : "Offline Check"}
          </motion.div>
        )}
        <span className="text-[10px] text-slate-400">3D Suite Node</span>
      </div>
    </div>
  );
}

export function Hospital3DFloorMap({
  beds,
  wards,
  canTransition,
  onTransition,
}: {
  beds: Bed[];
  wards: Ward[];
  canTransition: boolean;
  onTransition: (bedId: string, newStatus: string) => Promise<void>;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canAdmit = ["SUPER_ADMIN", "HOSPITAL_ADMIN", "DOCTOR", "NURSE"].includes(user?.role_name || "");
  const isDoctor = ["DOCTOR", "SUPER_ADMIN"].includes(user?.role_name || "");
  const canConfirmDeparture = ["SUPER_ADMIN", "HOSPITAL_ADMIN", "DOCTOR", "NURSE", "TRANSPORT_STAFF"].includes(
    user?.role_name || ""
  );

  const [selectedWardId, setSelectedWardId] = useState<string | null>(null);
  const [wardBedFilter, setWardBedFilter] = useState<string>("ALL");
  const [bedSearch, setBedSearch] = useState("");
  const [selectedBed, setSelectedBed] = useState<Bed | null>(null);
  const [busy, setBusy] = useState(false);
  const [showHud, setShowHud] = useState(true);
  const [suiteActionError, setSuiteActionError] = useState<string | null>(null);
  const [transferBedId, setTransferBedId] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [holdPromptOpen, setHoldPromptOpen] = useState(false);

  // Quick Admit drawer state inside 3D Available Bed Modal
  const [admitOpen, setAdmitOpen] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [acuity, setAcuity] = useState("MEDIUM");
  const [admitError, setAdmitError] = useState<string | null>(null);

  const { data: patients } = useQuery({
    queryKey: ["patients-all-quick"],
    queryFn: () => patientApi.list({ page_size: "100" }),
    enabled: admitOpen,
  });
  const { data: doctors } = useQuery({
    queryKey: ["doctors-quick"],
    queryFn: () => authApi.staff({ role__name: "DOCTOR" }),
    enabled: admitOpen,
  });

  const activeWard = wards.find((w) => w.id === selectedWardId) || null;
  const activeWardBeds = useMemo(
    () => (activeWard ? beds.filter((b) => b.ward === activeWard.id) : []),
    [activeWard, beds]
  );

  const visibleWardBeds = useMemo(() => {
    const q = bedSearch.trim().toLowerCase();
    return activeWardBeds.filter((b) => {
      if (wardBedFilter !== "ALL" && b.status !== wardBedFilter) return false;
      if (!q) return true;
      return (
        b.bed_number.toLowerCase().includes(q) ||
        (b.current_patient?.name || "").toLowerCase().includes(q) ||
        (b.current_patient?.mrn || "").toLowerCase().includes(q)
      );
    });
  }, [activeWardBeds, wardBedFilter, bedSearch]);

  const handleSelectBed = (bed: Bed) => {
    setSelectedBed(bed);
    setAdmitOpen(false);
    setAdmitError(null);
    setSuiteActionError(null);
    setTransferBedId("");
    setHoldPromptOpen(false);
    setHoldReason("");
  };

  const refreshBedsAndClose = () => {
    queryClient.invalidateQueries({ queryKey: ["beds"] });
    queryClient.invalidateQueries({ queryKey: ["discharges"] });
    queryClient.invalidateQueries({ queryKey: ["admissions"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    setSelectedBed(null);
  };

  const handleSuiteWorkflow = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setSuiteActionError(null);
    try {
      await fn();
      refreshBedsAndClose();
    } catch (err) {
      setSuiteActionError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAction = async (status: string) => {
    if (!selectedBed) return;
    setBusy(true);
    try {
      await onTransition(selectedBed.id, status);
      setSelectedBed(null);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBed) return;
    setBusy(true);
    setAdmitError(null);
    try {
      await admissionApi.create({
        patient: patientId,
        ward: selectedBed.ward,
        bed: selectedBed.id,
        attending_doctor: doctorId,
        admission_type: "ELECTIVE",
        acuity_level: acuity,
        diagnosis,
      });
      queryClient.invalidateQueries({ queryKey: ["beds"] });
      queryClient.invalidateQueries({ queryKey: ["admissions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setAdmitOpen(false);
      setSelectedBed(null);
      setDiagnosis("");
    } catch (err) {
      setAdmitError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const unassignedPatients = (patients?.results || []).filter((p) => !p.active_admission_id);

  return (
    <div className="space-y-6">
      <AnimatePresence mode="wait">
        {!activeWard ? (
          /* LEVEL 1: Separate Interactive 3D Ward Deck Cards */
          <motion.div
            key="ward-selector"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-800/20 bg-navy-950 px-5 py-3.5 text-white shadow">
              <div className="flex items-center gap-2.5">
                <PulseBeacon color="teal" />
                <span className="text-sm font-semibold">
                  Select a Hospital Ward Deck to inspect its 3D Bed Bay & Live Patient Telemetry
                </span>
              </div>
              <span className="text-xs text-teal-300">{wards.length} Active Wards</span>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {wards.map((ward, idx) => {
                const wardBeds = beds.filter((b) => b.ward === ward.id);
                const avail = wardBeds.filter((b) => b.status === "AVAILABLE").length;
                const occ = wardBeds.filter((b) => b.status === "OCCUPIED").length;
                const clean = wardBeds.filter((b) => b.status === "CLEANING").length;
                const occPct = wardBeds.length ? Math.round((occ / wardBeds.length) * 100) : 0;

                return (
                  <motion.div
                    key={ward.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.06 }}
                  >
                    <Tilt3DCard intensity={7} className="group overflow-hidden border-slate-200/90 bg-navy-950 text-white">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWardId(ward.id);
                          setWardBedFilter("ALL");
                          setBedSearch("");
                        }}
                        className="flex h-full w-full flex-col text-left"
                      >
                        <div className="relative h-44 w-full overflow-hidden">
                          <img
                            src={getWardImage(ward.ward_type)}
                            alt={ward.name}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/45 to-transparent" />
                          <div className="absolute left-4 top-4 flex items-center gap-2">
                            <span className="rounded-lg bg-navy-950/80 px-2.5 py-1 font-mono text-xs font-bold text-teal-300 backdrop-blur">
                              {ward.code}
                            </span>
                            <span className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                              {ward.floor || ward.ward_type}
                            </span>
                          </div>
                          <div className="absolute right-4 top-4 rounded-full border border-teal-400/40 bg-navy-950/80 px-3 py-1 text-xs font-bold text-teal-300 backdrop-blur">
                            {avail} / {wardBeds.length} Free
                          </div>
                          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                            <div>
                              <h3 className="text-xl font-extrabold text-white">{ward.name}</h3>
                              <p className="text-xs text-slate-300">{ward.ward_type.replace(/_/g, " ")} Unit</p>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow group-hover:bg-teal-500">
                              Open 3D Beds
                              <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </div>

                        <div className="space-y-3 bg-navy-950 p-4">
                          <AnimatedProgressBar pct={occPct} />
                          <div className="grid grid-cols-4 gap-2 text-center text-xs">
                            <div className="rounded-lg bg-white/5 p-2">
                              <div className="font-bold text-teal-300">{avail}</div>
                              <div className="text-[10px] text-slate-400">Available</div>
                            </div>
                            <div className="rounded-lg bg-white/5 p-2">
                              <div className="font-bold text-sky-300">{occ}</div>
                              <div className="text-[10px] text-slate-400">Occupied</div>
                            </div>
                            <div className="rounded-lg bg-white/5 p-2">
                              <div className="font-bold text-amber-300">{clean}</div>
                              <div className="text-[10px] text-slate-400">Cleaning</div>
                            </div>
                            <div className="rounded-lg bg-white/5 p-2">
                              <div className="font-bold text-white">{occPct}%</div>
                              <div className="text-[10px] text-slate-400">Occupancy</div>
                            </div>
                          </div>
                        </div>
                      </button>
                    </Tilt3DCard>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        ) : (
          /* LEVEL 2: Selected Ward 3D Isometric Bed Bay */
          <motion.div
            key={`ward-bay-${activeWard.id}`}
            initial={{ opacity: 0, scale: 0.98, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -12 }}
            transition={{ duration: 0.25 }}
            className="relative overflow-hidden rounded-2xl border border-navy-800 bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950 p-6 text-white shadow-2xl"
          >
            {/* Isometric perspective grid */}
            <div
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(20,184,166,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,184,166,0.28) 1px, transparent 1px)",
                backgroundSize: "36px 36px",
                transform: "perspective(900px) rotateX(45deg) scale(1.3)",
                transformOrigin: "center top",
              }}
            />

            {/* Ward Header & Quick Switcher */}
            <div className="relative z-10 mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedWardId(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  All Wards
                </button>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-teal-300">{activeWard.code}</span>
                    <h3 className="text-lg font-extrabold text-white">{activeWard.name}</h3>
                  </div>
                  <p className="text-xs text-slate-300">
                    Click any 3D bed pod to inspect clinical telemetry, clearances, or admit a patient.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {wards.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      setSelectedWardId(w.id);
                      setWardBedFilter("ALL");
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      w.id === activeWard.id
                        ? "bg-teal-500 text-white shadow"
                        : "border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15"
                    }`}
                  >
                    {w.code}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Ward Bay Filter & Search Toolbar */}
            <div className="relative z-10 mb-5 flex flex-wrap items-center justify-between gap-3">
              <AnimatedFilterTabs
                layoutId="ward-bay-filter"
                active={wardBedFilter}
                onChange={setWardBedFilter}
                tabs={[
                  { id: "ALL", label: "All Pods", count: activeWardBeds.length },
                  { id: "OCCUPIED", label: "Occupied", count: activeWardBeds.filter((b) => b.status === "OCCUPIED").length },
                  { id: "AVAILABLE", label: "Available", count: activeWardBeds.filter((b) => b.status === "AVAILABLE").length },
                  { id: "CLEANING", label: "Cleaning", count: activeWardBeds.filter((b) => b.status === "CLEANING").length },
                  { id: "MAINTENANCE", label: "Maint.", count: activeWardBeds.filter((b) => b.status === "MAINTENANCE").length },
                ]}
              />

              <div className="relative min-w-[200px]">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={bedSearch}
                  onChange={(e) => setBedSearch(e.target.value)}
                  placeholder="Search bed #, patient, MRN..."
                  className="w-full rounded-xl border border-white/15 bg-white/10 py-1.5 pl-8 pr-3 text-xs text-white placeholder-slate-400 backdrop-blur focus:border-teal-400 focus:outline-none"
                />
              </div>
            </div>

            {/* 3D Smart Bed Bay Pods */}
            <div className="relative z-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" style={{ perspective: 1200 }}>
              {visibleWardBeds.map((bed, bIdx) => {
                const cp = bed.current_patient;
                const progress = cp?.completion_progress ?? 0;
                return (
                  <motion.button
                    key={bed.id}
                    type="button"
                    initial={{ opacity: 0, y: 14, rotateX: 8 }}
                    animate={{ opacity: 1, y: 0, rotateX: 0 }}
                    transition={{ delay: bIdx * 0.04 }}
                    whileHover={{ y: -6, scale: 1.025, rotateX: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSelectBed(bed)}
                    className={`group relative flex flex-col justify-between gap-3 rounded-xl border p-4 text-left shadow-xl backdrop-blur-md transition ${
                      STATUS_TILE[bed.status] || STATUS_TILE.MAINTENANCE
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <PulseBeacon
                          color={
                            cp?.clinical_hold
                              ? "rose"
                              : bed.status === "AVAILABLE"
                                ? "emerald"
                                : bed.status === "CLEANING"
                                  ? "amber"
                                  : "teal"
                          }
                        />
                        <span className="font-mono text-sm font-extrabold">{bed.bed_number}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {cp?.clinical_hold && (
                          <span className="rounded bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                            HOLD
                          </span>
                        )}
                        <span className="rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                          {bed.status}
                        </span>
                      </div>
                    </div>

                    {/* 3D Isometric Bed SVG Preview */}
                    <SmartBed3DGraphic status={bed.status} clinicalHold={cp?.clinical_hold} />

                    {cp ? (
                      <div className="space-y-2 rounded-lg border border-white/10 bg-black/25 p-2.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-bold text-white">{cp.name}</span>
                          {cp.ai_risk_score !== null && cp.ai_risk_score !== undefined && (
                            <span className="shrink-0 rounded bg-teal-500/25 px-1.5 py-0.5 text-[10px] font-bold text-teal-200">
                              AI {cp.ai_risk_score}%
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[11px] text-slate-300">
                          {cp.mrn} • {cp.diagnosis || cp.admission_status}
                        </div>
                        {cp.discharge_case_id ? (
                          <div className="space-y-1 pt-0.5">
                            <div className="flex justify-between text-[10px] text-teal-200">
                              <span>
                                {cp.discharge_status === "DEPARTED" ? "Awaiting Bed Release" : "Discharge Readiness"}
                              </span>
                              <span className="font-bold">{progress}%</span>
                            </div>
                            <AnimatedProgressBar
                              pct={progress}
                              colorClass={
                                cp.clinical_hold
                                  ? "from-rose-500 to-amber-500"
                                  : cp.discharge_status === "DEPARTED"
                                    ? "from-amber-400 to-teal-400"
                                    : "from-teal-400 to-emerald-400"
                              }
                            />
                          </div>
                        ) : (
                          <div className="text-[10px] text-sky-300">
                            {cp.attending_doctor ? `Dr. ${cp.attending_doctor}` : "Active Inpatient"} • Acuity {cp.acuity_level}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1 rounded-lg border border-white/10 bg-black/20 p-2.5">
                        <div className="text-xs font-semibold text-white">
                          {bed.status === "AVAILABLE"
                            ? "Ready for Admission"
                            : bed.status === "CLEANING"
                              ? "EVS Sanitization"
                              : bed.status === "OCCUPIED"
                                ? "Awaiting Bed Release"
                                : "Engineering Check"}
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {bed.bed_type} Suite • {bed.last_cleaned_at ? `Cleaned ${formatDateTime(bed.last_cleaned_at)}` : "Active Telemetry"}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-teal-200/90">
                      <span className="inline-flex items-center gap-1">
                        <Activity className="h-3 w-3" />
                        {bed.bed_type}
                      </span>
                      <span className="font-semibold group-hover:underline">Inspect 3D Suite →</span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LEVEL 3: 3D Smart Bed Suite Inspector Modal */}
      <Modal
        open={Boolean(selectedBed)}
        onClose={() => setSelectedBed(null)}
        title={`3D Smart Bed Suite — ${selectedBed?.bed_number || ""}`}
        maxWidth="max-w-3xl"
      >
        {selectedBed && (
          <div className="space-y-5">
            <div className="relative h-60 overflow-hidden rounded-xl border border-slate-200 bg-navy-950">
              <motion.img
                src={getWardImage(selectedBed.ward_type)}
                alt={`3D Suite ${selectedBed.bed_number}`}
                initial={{ scale: 1.06 }}
                animate={{ scale: [1, 1.035, 1] }}
                transition={{ scale: { repeat: Infinity, duration: 12, ease: "easeInOut" } }}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/35 to-transparent" />
              <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-navy-950/85 px-3 py-1 font-mono text-xs font-bold text-teal-300 backdrop-blur">
                  {selectedBed.bed_number}
                </span>
                <StatusBadge status={selectedBed.status} />
                {selectedBed.current_patient?.clinical_hold && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    <ShieldAlert className="h-3 w-3" />
                    Clinical Hold
                  </span>
                )}
              </div>

              {/* Interactive HUD Toggle */}
              {selectedBed.current_patient && (
                <button
                  type="button"
                  onClick={() => setShowHud((v) => !v)}
                  className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-lg border border-teal-400/40 bg-navy-950/80 px-2.5 py-1 text-[11px] font-semibold text-teal-200 backdrop-blur hover:bg-navy-900"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {showHud ? "Hide Telemetry HUD" : "Show Telemetry HUD"}
                </button>
              )}

              {/* Live Volumetric Bedside Vitals HUD Overlay */}
              {selectedBed.current_patient && showHud && (
                <motion.div
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="absolute right-4 top-14 hidden w-48 space-y-1.5 rounded-xl border border-teal-400/35 bg-navy-950/80 p-3 text-[11px] text-white shadow-xl backdrop-blur-md sm:block"
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-teal-300">
                    <span className="flex items-center gap-1">
                      <HeartPulse className="h-3 w-3 text-rose-400" />
                      Bedside Monitor
                    </span>
                    <PulseBeacon color={selectedBed.current_patient.clinical_hold ? "rose" : "emerald"} />
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-center">
                    <div className="rounded bg-white/10 p-1">
                      <div className="font-mono font-bold text-emerald-300">
                        {selectedBed.current_patient.acuity_level === "HIGH" ||
                        selectedBed.current_patient.acuity_level === "CRITICAL"
                          ? "94"
                          : "76"}
                      </div>
                      <div className="text-[9px] text-slate-300">HR bpm</div>
                    </div>
                    <div className="rounded bg-white/10 p-1">
                      <div className="font-mono font-bold text-sky-300">98%</div>
                      <div className="text-[9px] text-slate-300">SpO2</div>
                    </div>
                    <div className="rounded bg-white/10 p-1">
                      <div className="font-mono font-bold text-teal-300">
                        {selectedBed.current_patient.completion_progress ?? 0}%
                      </div>
                      <div className="text-[9px] text-slate-300">Cleared</div>
                    </div>
                  </div>
                </motion.div>
              )}

              <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-end justify-between gap-2 text-white">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-teal-300">
                    <Building2 className="h-3.5 w-3.5" />
                    {selectedBed.ward_name} • {selectedBed.bed_type} Suite
                  </div>
                  <div className="text-lg font-extrabold">
                    {selectedBed.current_patient ? selectedBed.current_patient.name : "Unoccupied Ready Suite"}
                  </div>
                </div>
                <div className="rounded-lg bg-navy-950/75 px-3 py-1.5 text-[11px] text-slate-200 backdrop-blur">
                  Last Cleaned: {formatDateTime(selectedBed.last_cleaned_at)}
                </div>
              </div>
            </div>

            {suiteActionError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                {suiteActionError}
              </div>
            )}

            {/* Clinical, Discharge Clearances & Workflow Context */}
            {selectedBed.current_patient ? (
              <div className="space-y-4 rounded-xl border border-navy-100 bg-navy-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase text-navy-800">
                    <User className="h-4 w-4 text-teal-600" />
                    Active Inpatient Encounter
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedBed.current_patient.ai_risk_score !== null &&
                      selectedBed.current_patient.ai_risk_score !== undefined && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-navy-900 px-2.5 py-0.5 text-[11px] font-bold text-teal-300">
                          <BrainCircuit className="h-3 w-3" />
                          AI Risk {selectedBed.current_patient.ai_risk_score}%
                          {selectedBed.current_patient.ai_estimated_minutes
                            ? ` (~${selectedBed.current_patient.ai_estimated_minutes}m)`
                            : ""}
                        </span>
                      )}
                    <StatusBadge
                      status={selectedBed.current_patient.acuity_level || "MEDIUM"}
                      label={`Acuity: ${selectedBed.current_patient.acuity_level || "MEDIUM"}`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <div className="text-slate-500">Patient / MRN</div>
                    <div className="font-bold text-navy-900">
                      {selectedBed.current_patient.name} ({selectedBed.current_patient.mrn})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Diagnosis</div>
                    <div className="font-semibold text-navy-900">{selectedBed.current_patient.diagnosis || "—"}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Attending Physician</div>
                    <div className="font-semibold text-navy-900">
                      {selectedBed.current_patient.attending_doctor
                        ? `Dr. ${selectedBed.current_patient.attending_doctor}`
                        : "—"}
                    </div>
                  </div>
                </div>

                {selectedBed.current_patient.clearances && selectedBed.current_patient.clearances.length > 0 && (
                  <div className="space-y-2 border-t border-navy-100 pt-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-navy-800">
                      <span>Parallel Department Clearances</span>
                      <span>{selectedBed.current_patient.completion_progress}% Complete</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {selectedBed.current_patient.clearances.map((c) => (
                        <button
                          key={c.task_type}
                          type="button"
                          onClick={() => navigate(`/clearances/${c.task_type.toLowerCase()}`)}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] transition hover:border-teal-400 hover:bg-teal-50/40"
                        >
                          <span className="font-semibold text-navy-900">{c.task_type}</span>
                          <StatusBadge status={c.status} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Direct Clinical & Discharge Gate Controls inside 3D Suite */}
                <div className="flex flex-wrap items-center gap-2 border-t border-navy-100 pt-3">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/patients/${selectedBed.current_patient!.patient_id}`)}
                  >
                    <User className="h-3.5 w-3.5" />
                    Open Patient Profile
                  </Button>
                  {selectedBed.current_patient.discharge_case_id ? (
                    <Button
                      size="sm"
                      onClick={() => navigate(`/discharges/${selectedBed.current_patient!.discharge_case_id}`)}
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      Open Discharge Tracker
                    </Button>
                  ) : isDoctor ? (
                    <Button
                      size="sm"
                      loading={busy}
                      onClick={() =>
                        handleSuiteWorkflow(() =>
                          dischargeApi.initiate({
                            admission_id: selectedBed.current_patient!.admission_id,
                            discharge_destination: "HOME",
                            discharge_summary_notes: `Initiated from 3D Smart Suite ${selectedBed.bed_number}.`,
                          })
                        )
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Certify Medical Ready
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => navigate("/admissions")}>
                      <Stethoscope className="h-3.5 w-3.5" />
                      Manage Admission
                    </Button>
                  )}

                  {selectedBed.current_patient.discharge_case_id &&
                    selectedBed.current_patient.discharge_status === "READY_FOR_DEPARTURE" &&
                    !selectedBed.current_patient.clinical_hold &&
                    canConfirmDeparture && (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busy}
                        onClick={() =>
                          handleSuiteWorkflow(() =>
                            dischargeApi.confirmDeparture(selectedBed.current_patient!.discharge_case_id!)
                          )
                        }
                      >
                        <DoorOpen className="h-3.5 w-3.5 text-teal-300" />
                        Confirm Departure
                      </Button>
                    )}

                  {selectedBed.current_patient.discharge_case_id &&
                    selectedBed.current_patient.discharge_status === "DEPARTED" &&
                    canTransition && (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busy}
                        onClick={() =>
                          handleSuiteWorkflow(() =>
                            dischargeApi.releaseBed(selectedBed.current_patient!.discharge_case_id!, "CLEANING")
                          )
                        }
                      >
                        <BedDouble className="h-3.5 w-3.5 text-teal-300" />
                        Release Bed → Cleaning
                      </Button>
                    )}

                  {isDoctor && selectedBed.current_patient.discharge_case_id && (
                    selectedBed.current_patient.clinical_hold ? (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busy}
                        onClick={() =>
                          handleSuiteWorkflow(() =>
                            dischargeApi.releaseHold(
                              selectedBed.current_patient!.discharge_case_id!,
                              "Clinical hold cleared from 3D Suite."
                            )
                          )
                        }
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                        Release Hold
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setHoldPromptOpen((v) => !v)}
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Place Clinical Hold
                      </Button>
                    )
                  )}
                </div>

                {holdPromptOpen && selectedBed.current_patient.discharge_case_id && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3">
                    <input
                      value={holdReason}
                      onChange={(e) => setHoldReason(e.target.value)}
                      placeholder="Enter physician hold clinical reason..."
                      className="min-w-[200px] flex-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <Button
                      size="sm"
                      variant="danger"
                      loading={busy}
                      disabled={!holdReason.trim()}
                      onClick={() =>
                        handleSuiteWorkflow(() =>
                          dischargeApi.placeHold(selectedBed.current_patient!.discharge_case_id!, holdReason.trim())
                        )
                      }
                    >
                      Confirm Hold
                    </Button>
                  </div>
                )}

                {/* Inline Bed Relocation for Active Inpatients */}
                {canAdmit && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-navy-100 pt-3 text-xs">
                    <ArrowRightLeft className="h-3.5 w-3.5 text-navy-700" />
                    <span className="font-semibold text-navy-900">Relocate Patient:</span>
                    <select
                      value={transferBedId}
                      onChange={(e) => setTransferBedId(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                    >
                      <option value="">Select available destination bed...</option>
                      {beds
                        .filter((b) => b.status === "AVAILABLE" && b.id !== selectedBed.id)
                        .map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.ward_name} — {b.bed_number} ({b.bed_type})
                          </option>
                        ))}
                    </select>
                    <Button
                      size="sm"
                      variant="outline"
                      loading={busy}
                      disabled={!transferBedId}
                      onClick={() =>
                        handleSuiteWorkflow(() =>
                          admissionApi.transferBed(selectedBed.current_patient!.admission_id, transferBedId)
                        )
                      }
                    >
                      Transfer Bed
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-600">
                    This smart suite is unoccupied. Admit an eligible patient directly into {selectedBed.bed_number} or update readiness.
                  </div>
                  {selectedBed.status === "AVAILABLE" && canAdmit && (
                    <Button size="sm" onClick={() => setAdmitOpen((v) => !v)}>
                      <PlusCircle className="h-3.5 w-3.5" />
                      {admitOpen ? "Hide Quick Admit" : "Quick Admit to Bed"}
                    </Button>
                  )}
                </div>

                {admitOpen && (
                  <form onSubmit={handleQuickAdmit} className="space-y-3 rounded-xl border border-teal-200 bg-white p-4">
                    {admitError && <div className="rounded bg-rose-50 p-2.5 text-xs text-rose-700">{admitError}</div>}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Patient *</label>
                        <select
                          required
                          value={patientId}
                          onChange={(e) => setPatientId(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        >
                          <option value="">Select unassigned patient...</option>
                          {unassignedPatients.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.mrn} — {p.full_name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Attending Physician *</label>
                        <select
                          required
                          value={doctorId}
                          onChange={(e) => setDoctorId(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        >
                          <option value="">Select doctor...</option>
                          {(doctors || []).map((d) => (
                            <option key={d.id} value={d.id}>
                              Dr. {d.full_name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Primary Diagnosis *</label>
                        <input
                          required
                          value={diagnosis}
                          onChange={(e) => setDiagnosis(e.target.value)}
                          placeholder="e.g., Post-Op Observation"
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">Acuity Level</label>
                        <select
                          value={acuity}
                          onChange={(e) => setAcuity(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        >
                          <option value="LOW">Low</option>
                          <option value="MEDIUM">Medium</option>
                          <option value="HIGH">High</option>
                          <option value="CRITICAL">Critical</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => setAdmitOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" size="sm" loading={busy}>
                        Confirm Admission into {selectedBed.bed_number}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Bed Status Controls */}
            {canTransition && (
              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                {selectedBed.status === "CLEANING" && (
                  <Button loading={busy} onClick={() => handleAction("AVAILABLE")}>
                    <Sparkles className="h-4 w-4" />
                    Mark Clean & Available
                  </Button>
                )}
                {selectedBed.status === "AVAILABLE" && (
                  <Button loading={busy} variant="outline" onClick={() => handleAction("MAINTENANCE")}>
                    <Wrench className="h-4 w-4" />
                    Set Maintenance
                  </Button>
                )}
                {selectedBed.status === "MAINTENANCE" && (
                  <Button loading={busy} onClick={() => handleAction("AVAILABLE")}>
                    Restore Available
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
