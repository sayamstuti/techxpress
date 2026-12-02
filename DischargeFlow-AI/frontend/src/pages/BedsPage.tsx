import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { BedDouble, Box, LayoutGrid, Plus, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { bedApi, dischargeApi, hospitalApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, LoadingState, Modal, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { AnimatedCounter, MotionFadeIn, PulseBeacon, Tilt3DCard } from "@/components/ui/MotionPrimitives";
import { Hospital3DFloorMap } from "@/components/Hospital3DFloorMap";

export function BedsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const role = user?.role_name || "";
  const isAdmin = ["SUPER_ADMIN", "HOSPITAL_ADMIN"].includes(role);
  const canTransition = ["SUPER_ADMIN", "HOSPITAL_ADMIN", "NURSE"].includes(role);

  const [wardFilter, setWardFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState<"3d" | "grid">("3d");
  const [createOpen, setCreateOpen] = useState(false);
  const [wardId, setWardId] = useState("");
  const [bedNumber, setBedNumber] = useState("");
  const [bedType, setBedType] = useState("STANDARD");
  const [error, setError] = useState<string | null>(null);
  const [busyBedId, setBusyBedId] = useState<string | null>(null);

  const { data: beds, isLoading } = useQuery({
    queryKey: ["beds", wardFilter, statusFilter],
    queryFn: () =>
      bedApi.list({
        page_size: "100",
        ...(wardFilter ? { ward: wardFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      }),
  });
  const { data: summary } = useQuery({ queryKey: ["beds", "summary"], queryFn: bedApi.summary });
  const { data: wards } = useQuery({ queryKey: ["wards"], queryFn: () => hospitalApi.wards({ page_size: "50" }) });

  const handleTransition = async (bedId: string, newStatus: string) => {
    setError(null);
    try {
      await bedApi.transitionStatus(bedId, newStatus);
      queryClient.invalidateQueries({ queryKey: ["beds"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleCreateBed = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await bedApi.create({ ward: wardId, bed_number: bedNumber, bed_type: bedType });
      queryClient.invalidateQueries({ queryKey: ["beds"] });
      setCreateOpen(false);
      setBedNumber("");
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bed Capacity & Turnover Management"
        description="Monitor real-time ward bed availability, cleaning turnovers, and occupied patient beds."
        actions={
          isAdmin && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Bed
            </Button>
          )
        }
      />

      {/* 3D Smart Ward Suite Banner */}
      <MotionFadeIn>
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-navy-900 text-white shadow-lg">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="relative z-10 flex flex-col justify-center p-6 lg:col-span-7">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3 py-1 text-xs font-semibold text-teal-200">
                <PulseBeacon color="emerald" />
                Departure-Gated Bed Release
              </div>
              <h2 className="mt-3 text-xl font-bold">Smart Inpatient Suite & Turnover Control</h2>
              <p className="mt-1 text-sm text-slate-300">
                Occupied beds remain locked until physical patient departure is confirmed, transitioning cleanly to
                Environmental Services cleaning before returning to Available inventory.
              </p>
            </div>
            <div className="relative min-h-[170px] overflow-hidden lg:col-span-5">
              <motion.img
                src="/images/ward-bed-3d.jpg"
                alt="3D Smart Hospital Ward Suite"
                animate={{ scale: [1, 1.03, 1] }}
                transition={{ repeat: Infinity, duration: 10, ease: "easeInOut" }}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-navy-900 via-navy-900/25 to-transparent" />
            </div>
          </div>
        </div>
      </MotionFadeIn>

      {summary && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {[
            { label: "Total Beds", val: summary.total, suffix: "" },
            { label: "Available", val: summary.available, suffix: "" },
            { label: "Occupied", val: summary.occupied, suffix: "" },
            { label: "Cleaning", val: summary.cleaning, suffix: "" },
            { label: "Occupancy", val: summary.occupancy_rate, suffix: "%" },
          ].map((s, idx) => (
            <MotionFadeIn key={s.label} delay={idx * 0.04}>
              <Tilt3DCard className="p-4">
                <div className="text-xs font-semibold uppercase text-slate-500">{s.label}</div>
                <div className="mt-1 text-2xl font-extrabold text-navy-900">
                  <AnimatedCounter value={s.val} suffix={s.suffix} />
                </div>
              </Tilt3DCard>
            </MotionFadeIn>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      )}

      {/* Immediate Bed Turnover Queue (Cleaning / Departed Awaiting Release) */}
      {(beds?.results || []).some(
        (b) => b.status === "CLEANING" || b.current_patient?.discharge_status === "DEPARTED"
      ) && (
        <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-navy-950 via-navy-900 to-teal-950 p-4 text-white shadow">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-300">
              <PulseBeacon color="amber" />
              Immediate Bed Turnover Action Queue
            </div>
            <span className="text-[11px] text-slate-300">Departure-gated & EVS cleaning units</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {(beds?.results || [])
              .filter((b) => b.status === "CLEANING" || b.current_patient?.discharge_status === "DEPARTED")
              .map((b) => (
                <div
                  key={b.id}
                  className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs backdrop-blur"
                >
                  <div>
                    <div className="font-mono font-bold text-white">
                      {b.bed_number} • {b.ward_name}
                    </div>
                    <div className="text-[11px] text-teal-200">
                      {b.status === "CLEANING"
                        ? "EVS Sanitization"
                        : `${b.current_patient?.name} (Departed — Release Bed)`}
                    </div>
                  </div>
                  {b.status === "CLEANING" && canTransition ? (
                    <Button size="sm" onClick={() => handleTransition(b.id, "AVAILABLE")}>
                      Mark Available
                    </Button>
                  ) : b.current_patient?.discharge_case_id && canTransition ? (
                    <Button
                      size="sm"
                      loading={busyBedId === b.id}
                      onClick={async () => {
                        setBusyBedId(b.id);
                        setError(null);
                        try {
                          await dischargeApi.releaseBed(b.current_patient!.discharge_case_id!, "CLEANING");
                          queryClient.invalidateQueries({ queryKey: ["beds"] });
                          queryClient.invalidateQueries({ queryKey: ["dashboard"] });
                        } catch (err) {
                          setError(getApiErrorMessage(err));
                        } finally {
                          setBusyBedId(null);
                        }
                      }}
                    >
                      Release → Cleaning
                    </Button>
                  ) : b.current_patient?.discharge_case_id ? (
                    <Button size="sm" variant="outline" onClick={() => navigate(`/discharges/${b.current_patient!.discharge_case_id}`)}>
                      View Case
                    </Button>
                  ) : null}
                </div>
              ))}
          </div>
        </div>
      )}

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            <select value={wardFilter} onChange={(e) => setWardFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">All Wards</option>
              {(wards?.results || []).map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">All Bed Statuses</option>
              <option value="AVAILABLE">Available</option>
              <option value="OCCUPIED">Occupied</option>
              <option value="CLEANING">Cleaning</option>
              <option value="MAINTENANCE">Maintenance</option>
            </select>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode("3d")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition ${
                viewMode === "3d" ? "bg-navy-900 text-white shadow-sm" : "text-slate-600 hover:text-navy-900"
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              3D Floor Twin
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition ${
                viewMode === "grid" ? "bg-teal-600 text-white shadow-sm" : "text-slate-600 hover:text-navy-900"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Card Grid
            </button>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <LoadingState />
      ) : viewMode === "3d" ? (
        <Hospital3DFloorMap
          beds={beds?.results || []}
          wards={(wards?.results || []).filter((w) => !wardFilter || w.id === wardFilter)}
          canTransition={canTransition}
          onTransition={handleTransition}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {(beds?.results || []).map((bed, idx) => (
            <MotionFadeIn key={bed.id} delay={Math.min(idx * 0.02, 0.3)}>
              <Tilt3DCard className="p-4" intensity={6}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-medium text-slate-500">{bed.ward_name}</div>
                    <div className="flex items-center gap-1.5 text-lg font-bold text-navy-900">
                      <BedDouble className="h-4 w-4 text-teal-600" />
                      {bed.bed_number}
                    </div>
                  </div>
                  <StatusBadge status={bed.status} />
                </div>

                <div className="mt-3 min-h-[40px] rounded-lg bg-slate-50 p-2.5 text-xs">
                  {bed.current_patient ? (
                    <div>
                      <div className="font-semibold text-navy-900">{bed.current_patient.name}</div>
                      <div className="text-slate-500">{bed.current_patient.mrn} • {bed.current_patient.admission_status}</div>
                    </div>
                  ) : (
                    <span className="text-slate-400">Type: {bed.bed_type} • No active patient</span>
                  )}
                </div>

                {canTransition && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {bed.status === "CLEANING" && (
                      <Button size="sm" className="w-full" onClick={() => handleTransition(bed.id, "AVAILABLE")}>
                        <Sparkles className="h-3.5 w-3.5" />
                        Mark Clean & Available
                      </Button>
                    )}
                    {bed.status === "AVAILABLE" && (
                      <Button size="sm" variant="outline" className="w-full" onClick={() => handleTransition(bed.id, "MAINTENANCE")}>
                        Set Maintenance
                      </Button>
                    )}
                    {bed.status === "MAINTENANCE" && (
                      <Button size="sm" variant="outline" className="w-full" onClick={() => handleTransition(bed.id, "AVAILABLE")}>
                        Restore Available
                      </Button>
                    )}
                  </div>
                )}
              </Tilt3DCard>
            </MotionFadeIn>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Register New Hospital Bed">
        <form onSubmit={handleCreateBed} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Ward *</label>
            <select required value={wardId} onChange={(e) => setWardId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">Select ward...</option>
              {(wards?.results || []).map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Bed Number *</label>
            <input required value={bedNumber} onChange={(e) => setBedNumber(e.target.value)} placeholder="e.g., MSN-11" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Bed Type</label>
            <select value={bedType} onChange={(e) => setBedType(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="STANDARD">Standard</option>
              <option value="ICU">ICU</option>
              <option value="ISOLATION">Isolation</option>
              <option value="PEDIATRIC">Pediatric</option>
              <option value="RECOVERY">Recovery</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Bed</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
