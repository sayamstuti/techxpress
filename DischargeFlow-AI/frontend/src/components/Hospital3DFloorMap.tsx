import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Building2,
  ClipboardCheck,
  Sparkles,
  Stethoscope,
  User,
  Wrench,
} from "lucide-react";
import { Button, Modal, StatusBadge } from "@/components/ui/Primitives";
import { PulseBeacon, Tilt3DCard } from "@/components/ui/MotionPrimitives";
import { formatDateTime } from "@/utils/format";
import type { Bed, Ward } from "@/types";

const STATUS_TILE: Record<string, string> = {
  AVAILABLE:
    "border-teal-400/70 bg-gradient-to-br from-teal-500/20 to-emerald-500/10 text-teal-50 shadow-teal-500/15",
  OCCUPIED:
    "border-sky-400/50 bg-gradient-to-br from-navy-800 to-navy-900 text-white shadow-navy-950/50",
  CLEANING:
    "border-amber-400/70 bg-gradient-to-br from-amber-500/25 to-orange-500/15 text-amber-50 shadow-amber-500/20",
  RESERVED: "border-indigo-400/60 bg-indigo-500/20 text-indigo-100",
  MAINTENANCE: "border-slate-500/40 bg-slate-800/80 text-slate-300",
};

function getWardImage(wardType?: string): string {
  if (wardType === "ICU" || wardType === "STEP_DOWN") return "/images/icu-suite-3d.jpg";
  if (wardType === "SURGICAL") return "/images/surgical-suite-3d.jpg";
  return "/images/ward-bed-3d.jpg";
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
  const [selectedWardId, setSelectedWardId] = useState<string | null>(null);
  const [selectedBed, setSelectedBed] = useState<Bed | null>(null);
  const [busy, setBusy] = useState(false);

  const activeWard = wards.find((w) => w.id === selectedWardId) || null;
  const activeWardBeds = activeWard ? beds.filter((b) => b.ward === activeWard.id) : [];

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
                        onClick={() => setSelectedWardId(ward.id)}
                        className="flex h-full w-full flex-col text-left"
                      >
                        {/* 3D Suite Preview Header */}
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

                        {/* Ward Telemetry Footer */}
                        <div className="space-y-3 bg-navy-950 p-4">
                          <div className="h-2 w-full overflow-hidden rounded-full bg-navy-800">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-teal-400 to-sky-400 transition-all"
                              style={{ width: `${occPct}%` }}
                            />
                          </div>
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
          /* LEVEL 2: Selected Ward 3D Bed Bay */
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
            <div className="relative z-10 mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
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
                    Click any bed unit below to inspect its 3D suite, clinical telemetry, and workflow actions.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {wards.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedWardId(w.id)}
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

            {/* 3D Bed Bay Pods */}
            <div className="relative z-10 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4" style={{ perspective: 1100 }}>
              {activeWardBeds.map((bed, bIdx) => (
                <motion.button
                  key={bed.id}
                  type="button"
                  initial={{ opacity: 0, y: 14, rotateX: 8 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0 }}
                  transition={{ delay: bIdx * 0.04 }}
                  whileHover={{ y: -6, scale: 1.03, rotateX: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedBed(bed)}
                  className={`group relative flex flex-col justify-between rounded-xl border p-4 text-left shadow-xl backdrop-blur-md transition ${
                    STATUS_TILE[bed.status] || STATUS_TILE.MAINTENANCE
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BedDouble className="h-4 w-4 text-teal-300" />
                      <span className="font-mono text-sm font-extrabold">{bed.bed_number}</span>
                    </div>
                    <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                      {bed.status}
                    </span>
                  </div>

                  <div className="my-3 rounded-lg bg-black/20 p-2.5">
                    {bed.current_patient ? (
                      <>
                        <div className="truncate text-xs font-bold text-white">{bed.current_patient.name}</div>
                        <div className="mt-0.5 truncate text-[11px] text-teal-200">
                          {bed.current_patient.mrn} • {bed.current_patient.diagnosis || bed.current_patient.admission_status}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-300">Ready for admission • {bed.bed_type}</div>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-teal-200/85">
                    <span className="inline-flex items-center gap-1">
                      <Activity className="h-3 w-3" />
                      {bed.bed_type}
                    </span>
                    <span className="font-semibold group-hover:underline">Inspect 3D Suite →</span>
                  </div>
                </motion.button>
              ))}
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
            {/* Realistic 3D Suite Image with Live HUD Overlay */}
            <div className="relative h-56 overflow-hidden rounded-xl border border-slate-200 bg-navy-950">
              <motion.img
                src={getWardImage(selectedBed.ward_type)}
                alt={`3D Suite ${selectedBed.bed_number}`}
                initial={{ scale: 1.06 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.6 }}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/35 to-transparent" />
              <div className="absolute left-4 top-4 flex items-center gap-2">
                <span className="rounded-lg bg-navy-950/85 px-3 py-1 font-mono text-xs font-bold text-teal-300 backdrop-blur">
                  {selectedBed.bed_number}
                </span>
                <StatusBadge status={selectedBed.status} />
              </div>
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

            {/* Clinical & Workflow Context */}
            {selectedBed.current_patient ? (
              <div className="rounded-xl border border-navy-100 bg-navy-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase text-navy-800">
                    <User className="h-4 w-4 text-teal-600" />
                    Active Inpatient Encounter
                  </div>
                  <StatusBadge status={selectedBed.current_patient.acuity_level || "MEDIUM"} />
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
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
                <div className="mt-4 flex flex-wrap gap-2.5">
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
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => navigate("/admissions")}>
                      <Stethoscope className="h-3.5 w-3.5" />
                      Manage Admission
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs text-slate-600">
                  This smart suite has no active inpatient assigned. You can admit a patient directly or update room readiness.
                </div>
                {selectedBed.status === "AVAILABLE" && (
                  <Button size="sm" onClick={() => navigate("/admissions")}>
                    <Stethoscope className="h-3.5 w-3.5" />
                    Admit Patient to Bed
                  </Button>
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
