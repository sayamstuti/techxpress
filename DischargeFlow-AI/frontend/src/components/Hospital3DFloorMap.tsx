import React, { useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { BedDouble, Sparkles, User, Wrench } from "lucide-react";
import { Button, Modal, StatusBadge } from "@/components/ui/Primitives";
import type { Bed, Ward } from "@/types";

const STATUS_TILE: Record<string, string> = {
  AVAILABLE: "border-teal-400/70 bg-gradient-to-br from-teal-500/20 to-emerald-500/10 text-teal-100 shadow-teal-500/20",
  OCCUPIED: "border-sky-400/40 bg-gradient-to-br from-navy-800 to-navy-900 text-white shadow-navy-950/40",
  CLEANING: "border-amber-400/70 bg-gradient-to-br from-amber-500/25 to-orange-500/10 text-amber-100 shadow-amber-500/20",
  RESERVED: "border-indigo-400/60 bg-indigo-500/20 text-indigo-100",
  MAINTENANCE: "border-slate-500/40 bg-slate-800/80 text-slate-300",
};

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
  const [selectedBed, setSelectedBed] = useState<Bed | null>(null);
  const [busy, setBusy] = useState(false);

  const bedsByWard = wards.map((w) => ({
    ward: w,
    beds: beds.filter((b) => b.ward === w.id),
  }));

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
      <div className="relative overflow-hidden rounded-2xl border border-navy-800 bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950 p-6 text-white shadow-2xl">
        {/* Isometric floor perspective grid */}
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

        <div className="relative z-10 mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              3D Isometric Hospital Digital Twin
            </span>
            <h3 className="text-lg font-bold text-white">Interactive Ward Decks & Live Bed Telemetry</h3>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-teal-400" /> Available</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Occupied</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-400" /> Cleaning</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-slate-400" /> Maintenance</span>
          </div>
        </div>

        <div className="relative z-10 space-y-5" style={{ perspective: 1300 }}>
          {bedsByWard.map(({ ward, beds: wardBeds }, wIdx) => (
            <motion.div
              key={ward.id}
              initial={{ opacity: 0, y: 18, rotateX: 8 }}
              animate={{ opacity: 1, y: 0, rotateX: 4 }}
              transition={{ delay: wIdx * 0.08, duration: 0.45 }}
              style={{ transformStyle: "preserve-3d" }}
              className="rounded-xl border border-white/15 bg-navy-900/75 p-4 backdrop-blur-md shadow-xl"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div>
                  <span className="font-mono text-xs font-bold text-teal-300">{ward.code}</span>
                  <span className="ml-2 text-sm font-bold text-white">{ward.name}</span>
                  <span className="ml-2 text-xs text-slate-400">({ward.floor || ward.ward_type})</span>
                </div>
                <span className="text-xs text-slate-300">
                  {wardBeds.filter((b) => b.status === "AVAILABLE").length} / {wardBeds.length} Free
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                {wardBeds.map((bed) => (
                  <motion.button
                    key={bed.id}
                    type="button"
                    whileHover={{ y: -6, scale: 1.04, rotateX: -4 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setSelectedBed(bed)}
                    className={`group relative flex flex-col justify-between rounded-xl border p-3 text-left shadow-lg transition ${
                      STATUS_TILE[bed.status] || STATUS_TILE.MAINTENANCE
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold">{bed.bed_number}</span>
                      <BedDouble className="h-3.5 w-3.5 opacity-80" />
                    </div>
                    <div className="mt-2 truncate text-[11px] font-medium opacity-90">
                      {bed.current_patient ? bed.current_patient.name : bed.status}
                    </div>
                    <div className="mt-1 text-[10px] opacity-65">{bed.bed_type}</div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <Modal
        open={Boolean(selectedBed)}
        onClose={() => setSelectedBed(null)}
        title={`Bed Inspector — ${selectedBed?.bed_number || ""}`}
      >
        {selectedBed && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
              <div>
                <div className="text-xs text-slate-500">{selectedBed.ward_name}</div>
                <div className="text-base font-bold text-navy-900">
                  {selectedBed.bed_number} ({selectedBed.bed_type})
                </div>
              </div>
              <StatusBadge status={selectedBed.status} />
            </div>

            {selectedBed.current_patient ? (
              <div className="rounded-lg border border-navy-100 bg-navy-50/50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-navy-700">
                  <User className="h-3.5 w-3.5" />
                  Current Occupant
                </div>
                <div className="mt-1 text-sm font-bold text-navy-900">{selectedBed.current_patient.name}</div>
                <div className="text-xs text-slate-600">
                  MRN: {selectedBed.current_patient.mrn} • Status: {selectedBed.current_patient.admission_status}
                </div>
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/patients/${selectedBed.current_patient!.patient_id}`)}
                  >
                    Open Patient Profile
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">No active inpatient assigned to this bed.</p>
            )}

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
