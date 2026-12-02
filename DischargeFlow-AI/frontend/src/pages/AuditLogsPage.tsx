import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, Download, Search, ShieldCheck } from "lucide-react";
import { auditAndSettingsApi } from "@/services/endpoints";
import { Button, Card, EmptyState, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { Glass3DHero } from "@/components/ui/MotionPrimitives";
import { formatDateTime } from "@/utils/format";

function escapeCsvField(val: unknown): string {
  const s = String(val ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

function getAuditTargetRoute(log: { resource_type?: string; resource_id?: string | null }): string | null {
  if (!log.resource_id) return null;
  if (log.resource_type === "DischargeCase") return `/discharges/${log.resource_id}`;
  if (log.resource_type === "Patient") return `/patients/${log.resource_id}`;
  return null;
}

export function AuditLogsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["audit-logs", search, actionFilter],
    queryFn: () =>
      auditAndSettingsApi.auditLogs({
        ...(search ? { search } : {}),
        ...(actionFilter ? { action: actionFilter } : {}),
      }),
  });

  const rows = data?.results || [];

  const handleExportCsv = () => {
    const headers = ["Timestamp", "Actor Email", "Actor Role", "Action", "Resource Type", "Resource ID", "Description"];
    const lines = [
      headers.map(escapeCsvField).join(","),
      ...rows.map((r: any) =>
        [r.created_at, r.actor_email, r.actor_role, r.action, r.resource_type, r.resource_id || "", r.description]
          .map(escapeCsvField)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dischargeflow_audit_logs_${actionFilter || "all"}.csv`.toLowerCase();
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Immutable Audit Trails"
        description="HIPAA-grade chronological log of clinical authorizations, clearance transitions, bed releases, and auth events."
        actions={
          <Button variant="outline" disabled={!rows.length} onClick={handleExportCsv}>
            <Download className="h-4 w-4 text-teal-600" />
            Export Filtered CSV
          </Button>
        }
      />

      <Glass3DHero
        imageSrc="/images/ai-brain-medical-3d.jpg"
        imageAlt="Immutable Compliance Ledger"
        badge="HIPAA & Joint Commission Compliance"
        title="Cryptographic-Grade Clinical & Operational Audit Log"
        description="Every medical-ready signature, clinical hold, task claim, escalation, and data export is permanently recorded."
        metrics={[
          { label: "Events Loaded", value: data?.results.length ?? 0 },
          { label: "Total Count", value: data?.count ?? 0, accent: "text-teal-300" },
          { label: "Filter", value: actionFilter || "ALL" },
          { label: "Tamper Proof", value: "Append Only", accent: "text-emerald-300" },
        ]}
      />

      <Card className="p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by actor email, resource, or description..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">All Actions</option>
            <option value="CREATE">CREATE</option>
            <option value="UPDATE">UPDATE</option>
            <option value="CLAIM">CLAIM</option>
            <option value="ESCALATE">ESCALATE</option>
            <option value="AI_BATCH_TRIAGE">AI_BATCH_TRIAGE</option>
            <option value="HOLD">HOLD</option>
            <option value="RELEASE_HOLD">RELEASE_HOLD</option>
            <option value="DEPART">DEPART</option>
            <option value="BED_RELEASE">BED_RELEASE</option>
            <option value="LOGIN">LOGIN</option>
            <option value="EXPORT">EXPORT</option>
          </select>
        </div>
      </Card>

      <Card>
        {isLoading ? (
          <LoadingState />
        ) : !rows.length ? (
          <div className="p-6"><EmptyState title="No audit events match the active filters" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((log: any) => {
                  const targetRoute = getAuditTargetRoute(log);
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 text-xs text-slate-500">{formatDateTime(log.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-semibold text-navy-900">{log.actor_email}</div>
                        <div className="text-[11px] text-slate-400">{log.actor_role}</div>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={log.action} /></td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {targetRoute ? (
                          <button
                            type="button"
                            onClick={() => navigate(targetRoute)}
                            className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                          >
                            {log.resource_type}
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          log.resource_type
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                          {log.description}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
