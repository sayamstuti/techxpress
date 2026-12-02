import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Award, FileSpreadsheet, FileText } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { analyticsApi, auditAndSettingsApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { Button, Card, CardHeader, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { AnimatedCounter, AnimatedProgressBar, Glass3DHero, MotionFadeIn, Tilt3DCard } from "@/components/ui/MotionPrimitives";
import { formatDateTime } from "@/utils/format";

export function ReportsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [exporting, setExporting] = useState<"csv" | "pdf" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const { data: dash, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: analyticsApi.dashboard,
  });
  const { data: logs } = useQuery({
    queryKey: ["report-logs"],
    queryFn: auditAndSettingsApi.reportLogs,
  });
  const { data: leaderboard } = useQuery({
    queryKey: ["analytics-leaderboard"],
    queryFn: analyticsApi.leaderboard,
  });

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleExportCsv = async () => {
    setExporting("csv");
    setExportError(null);
    try {
      const blob = await auditAndSettingsApi.downloadCsv();
      downloadBlob(blob, "dischargeflow_report.csv");
      queryClient.invalidateQueries({ queryKey: ["report-logs"] });
    } catch (err) {
      setExportError(getApiErrorMessage(err));
    } finally {
      setExporting(null);
    }
  };

  const handleExportPdf = async () => {
    setExporting("pdf");
    setExportError(null);
    try {
      const blob = await auditAndSettingsApi.downloadPdf();
      downloadBlob(blob, "dischargeflow_executive_report.pdf");
      queryClient.invalidateQueries({ queryKey: ["report-logs"] });
    } catch (err) {
      setExportError(getApiErrorMessage(err));
    } finally {
      setExporting(null);
    }
  };

  if (isLoading || !dash) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Operational Analytics"
        description="Analyze SLA compliance, discharge turnaround benchmarks, and export audited CSV/PDF reports."
        actions={
          <>
            <Button variant="outline" onClick={handleExportCsv} loading={exporting === "csv"} disabled={exporting !== null}>
              <FileSpreadsheet className="h-4 w-4 text-teal-600" />
              Export Discharges CSV
            </Button>
            <Button onClick={handleExportPdf} loading={exporting === "pdf"} disabled={exporting !== null}>
              <FileText className="h-4 w-4" />
              Export Executive PDF
            </Button>
          </>
        }
      />

      {exportError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {exportError}
        </div>
      )}

      <Glass3DHero
        imageSrc="/images/hero-hospital-3d.jpg"
        imageAlt="Hospital Operational Analytics Command"
        badge="Executive SLA & Turnaround Intelligence"
        title="Operational Compliance & Turnaround Benchmarks"
        description="Export real-time discharge CSV ledgers and board-ready ReportLab executive PDF performance summaries."
        metrics={[
          { label: "Completed Exit", value: dash.kpis.completed_discharges, accent: "text-emerald-300" },
          { label: "Avg Turnaround", value: `${dash.kpis.avg_discharge_processing_minutes}m` },
          { label: "Delayed Cases", value: dash.kpis.delayed_discharge_cases, accent: "text-amber-300" },
          { label: "Occupancy Rate", value: `${dash.kpis.bed_occupancy_rate}%`, accent: "text-sky-300" },
        ]}
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {dash.department_clearance_status.map((d, idx) => (
          <MotionFadeIn key={d.task_type} delay={idx * 0.05}>
            <Tilt3DCard className="p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{d.label}</div>
                <button
                  type="button"
                  onClick={() => navigate(`/clearances/${d.task_type.toLowerCase()}`)}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-teal-700 hover:underline"
                >
                  Desk
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <div className="mt-1 text-2xl font-extrabold text-navy-900">
                <AnimatedCounter value={d.sla_compliance_pct} suffix="%" />
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Avg {d.avg_minutes}m • Overdue {d.overdue}
              </div>
            </Tilt3DCard>
          </MotionFadeIn>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Department SLA Compliance (%) & Turnaround" subtitle="Within-SLA percentage vs average completion minutes" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dash.department_clearance_status}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="task_type" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="sla_compliance_pct" fill="#0d9488" name="SLA Compliance %" barSize={26} radius={[6, 6, 0, 0]} />
                <Bar dataKey="avg_minutes" fill="#112f54" name="Avg Minutes" barSize={26} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Discharge Rush-Hour Wave (2h Windows)" subtitle="Medical Ready authorizations vs confirmed patient exits" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={leaderboard?.hourly_wave || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="medical_ready" stroke="#112f54" fill="#d8e5f5" name="Medical Ready" />
                <Area type="monotone" dataKey="departed" stroke="#0d9488" fill="#ccfbf1" name="Departed" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Staff Clearance Velocity Leaderboard & Hold Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Clearance Staff Velocity Leaderboard"
            subtitle="Completed clearances, turnaround speed, and on-time SLA performance"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Staff Member</th>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Cleared</th>
                  <th className="px-4 py-3">Avg Speed</th>
                  <th className="px-4 py-3">On-Time SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(leaderboard?.top_staff || []).map((st: any) => (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2 font-semibold text-navy-900">
                        <Award className="h-4 w-4 text-teal-600" />
                        <span>{st.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">{st.role}</div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={st.task_type} /></td>
                    <td className="px-4 py-3 font-bold text-navy-900">{st.completed_count}</td>
                    <td className="px-4 py-3 text-slate-600">{st.avg_minutes}m</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16">
                          <AnimatedProgressBar pct={st.sla_pct} />
                        </div>
                        <span className="text-xs font-semibold text-teal-700">{st.sla_pct}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
                {!(leaderboard?.top_staff || []).length && (
                  <tr>
                    <td colSpan={5} className="px-5 py-6 text-center text-xs text-slate-500">
                      Completed department tasks with assigned operators will appear here.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader title="Clinical Hold Reasons" subtitle="Physician hold root causes (never overridden)" />
          <div className="space-y-2 p-4">
            {(leaderboard?.hold_reasons || []).length === 0 ? (
              <p className="text-xs text-slate-500">No active or historical hold reasons recorded.</p>
            ) : (
              leaderboard!.hold_reasons.map((h: any) => (
                <div key={h.reason} className="flex items-center justify-between rounded-lg border border-rose-100 bg-rose-50/60 px-3 py-2 text-xs">
                  <span className="font-medium text-rose-900">{h.reason}</span>
                  <span className="rounded-full bg-rose-600 px-2 py-0.5 font-bold text-white">{h.count}</span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Export Audit History" subtitle="Every CSV/PDF export is tracked for compliance" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Report Type</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Rows</th>
                <th className="px-4 py-3">Generated By</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(logs?.results || []).map((log: any) => (
                <tr key={log.id}>
                  <td className="px-5 py-3 font-medium text-navy-900">{log.report_type}</td>
                  <td className="px-4 py-3 font-mono text-xs">{log.export_format}</td>
                  <td className="px-4 py-3">{log.row_count}</td>
                  <td className="px-4 py-3 text-slate-600">{log.generated_by_name || "System"}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(log.created_at)}</td>
                </tr>
              ))}
              {!logs?.results.length && (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-xs text-slate-500">
                    Click an export button above to generate your first report.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
