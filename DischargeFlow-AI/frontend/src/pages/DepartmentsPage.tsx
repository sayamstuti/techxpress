import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowRight, BellRing, Building2, Clock } from "lucide-react";
import { analyticsApi, clearanceApi, hospitalApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, CardHeader, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { MotionFadeIn, PulseBeacon, Tilt3DCard } from "@/components/ui/MotionPrimitives";

export function DepartmentsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = ["SUPER_ADMIN", "HOSPITAL_ADMIN"].includes(user?.role_name || "");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slaInput, setSlaInput] = useState<number>(45);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"scan" | "escalate" | "sla" | null>(null);

  const { data: dash, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: analyticsApi.dashboard,
  });

  const { data: depts } = useQuery({
    queryKey: ["departments"],
    queryFn: () => hospitalApi.departments({ page_size: "50" }),
  });

  const handleSaveSla = async (id: string) => {
    setBusyAction("sla");
    setErrorMsg(null);
    try {
      await hospitalApi.updateDepartment(id, { default_sla_minutes: slaInput });
      setEditingId(null);
      setBannerMsg(`Updated SLA target to ${slaInput} minutes.`);
      queryClient.invalidateQueries({ queryKey: ["departments"] });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleFlagOverdue = async () => {
    setBusyAction("scan");
    setErrorMsg(null);
    try {
      const res = await clearanceApi.checkOverdue();
      setBannerMsg(`SLA scan complete: ${res.flagged_overdue} task(s) flagged overdue.`);
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["clearances"] });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleBulkEscalate = async () => {
    setBusyAction("escalate");
    setErrorMsg(null);
    try {
      const res = await clearanceApi.bulkEscalate();
      setBannerMsg(`Supervisor escalation sent for ${res.escalated_count} overdue task(s).`);
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  };

  if (isLoading || !dash) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Clearance Dashboards"
        description="Monitor workload, SLA thresholds, and turnaround performance across clinical support departments."
        actions={
          <>
            <Button variant="outline" onClick={handleFlagOverdue} loading={busyAction === "scan"} disabled={busyAction !== null}>
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Scan Overdue SLAs
            </Button>
            {isAdmin && (
              <Button onClick={handleBulkEscalate} loading={busyAction === "escalate"} disabled={busyAction !== null}>
                <BellRing className="h-4 w-4" />
                Escalate to Supervisors
              </Button>
            )}
          </>
        }
      />

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      {bannerMsg && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">
          {bannerMsg}
        </div>
      )}

      {/* 3D Glass Department Hub Hero */}
      <MotionFadeIn>
        <div className="relative overflow-hidden rounded-2xl border border-navy-800 bg-navy-950 text-white shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="relative z-10 flex flex-col justify-center p-6 lg:col-span-7">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3 py-1 text-xs font-semibold text-teal-200">
                <PulseBeacon color="teal" />
                4-Unit Parallel Clearance Telemetry
              </div>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight">
                3D Inter-Departmental SLA Command Hub
              </h2>
              <p className="mt-1.5 text-sm text-slate-300">
                Inspect live open queues, SLA compliance rates, and escalate overdue clearances across Billing, Pharmacy,
                Nursing, and Patient Transport in real time.
              </p>
            </div>
            <div className="relative min-h-[180px] overflow-hidden lg:col-span-5">
              <motion.img
                src="/images/dept-command-3d.jpg"
                alt="3D Glass Department Hub"
                animate={{ scale: [1, 1.04, 1], y: [0, -3, 0] }}
                transition={{ repeat: Infinity, duration: 10, ease: "easeInOut" }}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/35 to-transparent" />
            </div>
          </div>
        </div>
      </MotionFadeIn>

      {/* 4 Interactive 3D Glass Department Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {dash.department_clearance_status.map((d, idx) => {
          const routeMap: Record<string, string> = {
            BILLING: "/clearances/billing",
            PHARMACY: "/clearances/pharmacy",
            NURSING: "/clearances/nursing",
            TRANSPORT: "/clearances/transport",
          };
          return (
            <MotionFadeIn key={d.task_type} delay={idx * 0.05}>
              <Tilt3DCard className="overflow-hidden border-navy-800/20 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-5 text-white">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-teal-500/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-teal-300">
                    {d.task_type}
                  </span>
                  {d.overdue > 0 ? (
                    <PulseBeacon color="rose" label={`${d.overdue} SLA`} />
                  ) : (
                    <Building2 className="h-4 w-4 text-teal-400" />
                  )}
                </div>
                <h3 className="mt-2 text-lg font-bold text-white">{d.label}</h3>
                <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-white/5 p-3 text-xs backdrop-blur-md">
                  <div className="flex justify-between"><span className="text-slate-300">Open Tasks</span><span className="font-bold text-white">{d.pending + d.in_progress}</span></div>
                  <div className="flex justify-between"><span className="text-slate-300">Overdue</span><span className="font-bold text-rose-300">{d.overdue}</span></div>
                  <div className="flex justify-between"><span className="text-slate-300">Completed</span><span className="font-bold text-emerald-300">{d.completed}</span></div>
                  <div className="flex justify-between"><span className="text-slate-300">Avg Turnaround</span><span className="font-bold text-white">{d.avg_minutes} min</span></div>
                  <div className="flex justify-between"><span className="text-slate-300">SLA Compliance</span><span className="font-bold text-teal-300">{d.sla_compliance_pct}%</span></div>
                </div>
                <Button className="mt-4 w-full" size="sm" onClick={() => navigate(routeMap[d.task_type])}>
                  Open Work Queue
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Tilt3DCard>
            </MotionFadeIn>
          );
        })}
      </div>

      <Card>
        <CardHeader title="Configured Hospital Departments & SLA Targets" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Department</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Default SLA</th>
                <th className="px-4 py-3">Status</th>
                {isAdmin && <th className="px-4 py-3 text-right">Configure</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(depts?.results || []).map((dept) => (
                <tr key={dept.id}>
                  <td className="px-5 py-3 font-medium text-navy-900">{dept.name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{dept.code}</td>
                  <td className="px-4 py-3">{dept.department_type}</td>
                  <td className="px-4 py-3">
                    {editingId === dept.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={5}
                          max={480}
                          value={slaInput}
                          onChange={(e) => setSlaInput(Number(e.target.value))}
                          className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                        />
                        <Button size="sm" onClick={() => handleSaveSla(dept.id)} loading={busyAction === "sla"}>
                          Save
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800">
                        <Clock className="h-3.5 w-3.5 text-teal-600" />
                        {dept.default_sla_minutes} min
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={dept.is_active ? "AVAILABLE" : "MAINTENANCE"} label={dept.is_active ? "Active" : "Inactive"} />
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(dept.id);
                          setSlaInput(dept.default_sla_minutes);
                        }}
                      >
                        Edit SLA
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
