import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Building2, Clock, AlertTriangle } from "lucide-react";
import { analyticsApi, clearanceApi, hospitalApi } from "@/services/endpoints";
import { useAuthStore } from "@/store/authStore";
import { Button, Card, CardHeader, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";

export function DepartmentsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isAdmin = ["SUPER_ADMIN", "HOSPITAL_ADMIN"].includes(user?.role_name || "");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slaInput, setSlaInput] = useState<number>(45);

  const { data: dash, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: analyticsApi.dashboard,
  });

  const { data: depts } = useQuery({
    queryKey: ["departments"],
    queryFn: () => hospitalApi.departments({ page_size: "50" }),
  });

  const handleSaveSla = async (id: string) => {
    await hospitalApi.updateDepartment(id, { default_sla_minutes: slaInput });
    setEditingId(null);
    queryClient.invalidateQueries({ queryKey: ["departments"] });
  };

  const handleFlagOverdue = async () => {
    await clearanceApi.checkOverdue();
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["clearances"] });
  };

  if (isLoading || !dash) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Clearance Dashboards"
        description="Monitor workload, SLA thresholds, and turnaround performance across clinical support departments."
        actions={
          <Button variant="outline" onClick={handleFlagOverdue}>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Scan & Escalate Overdue SLAs
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {dash.department_clearance_status.map((d) => {
          const routeMap: Record<string, string> = {
            BILLING: "/clearances/billing",
            PHARMACY: "/clearances/pharmacy",
            NURSING: "/clearances/nursing",
            TRANSPORT: "/clearances/transport",
          };
          return (
            <Card key={d.task_type} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{d.task_type}</span>
                <Building2 className="h-4 w-4 text-teal-600" />
              </div>
              <h3 className="mt-1 text-lg font-bold text-navy-900">{d.label}</h3>
              <div className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between"><span>Open Tasks</span><span className="font-bold">{d.pending + d.in_progress}</span></div>
                <div className="flex justify-between"><span>Overdue</span><span className="font-bold text-rose-600">{d.overdue}</span></div>
                <div className="flex justify-between"><span>Completed</span><span className="font-bold text-emerald-700">{d.completed}</span></div>
                <div className="flex justify-between"><span>Avg Turnaround</span><span className="font-bold">{d.avg_minutes} min</span></div>
                <div className="flex justify-between"><span>SLA Compliance</span><span className="font-bold text-teal-700">{d.sla_compliance_pct}%</span></div>
              </div>
              <Button className="mt-4 w-full" size="sm" variant="outline" onClick={() => navigate(routeMap[d.task_type])}>
                Open Work Queue
              </Button>
            </Card>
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
                        <Button size="sm" onClick={() => handleSaveSla(dept.id)}>Save</Button>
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
