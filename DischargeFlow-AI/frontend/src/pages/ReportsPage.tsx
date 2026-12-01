import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileSpreadsheet, FileText } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { analyticsApi, auditAndSettingsApi } from "@/services/endpoints";
import { Button, Card, CardHeader, LoadingState, PageHeader } from "@/components/ui/Primitives";
import { AnimatedCounter, Glass3DHero, MotionFadeIn, Tilt3DCard } from "@/components/ui/MotionPrimitives";
import { formatDateTime } from "@/utils/format";

export function ReportsPage() {
  const queryClient = useQueryClient();
  const { data: dash, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: analyticsApi.dashboard,
  });
  const { data: logs } = useQuery({
    queryKey: ["report-logs"],
    queryFn: auditAndSettingsApi.reportLogs,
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
    const blob = await auditAndSettingsApi.downloadCsv();
    downloadBlob(blob, "dischargeflow_report.csv");
    queryClient.invalidateQueries({ queryKey: ["report-logs"] });
  };

  const handleExportPdf = async () => {
    const blob = await auditAndSettingsApi.downloadPdf();
    downloadBlob(blob, "dischargeflow_executive_report.pdf");
    queryClient.invalidateQueries({ queryKey: ["report-logs"] });
  };

  if (isLoading || !dash) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Operational Analytics"
        description="Analyze SLA compliance, discharge turnaround benchmarks, and export audited CSV/PDF reports."
        actions={
          <>
            <Button variant="outline" onClick={handleExportCsv}>
              <FileSpreadsheet className="h-4 w-4 text-teal-600" />
              Export Discharges CSV
            </Button>
            <Button onClick={handleExportPdf}>
              <FileText className="h-4 w-4" />
              Export Executive PDF
            </Button>
          </>
        }
      />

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
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{d.label}</div>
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

      <Card>
        <CardHeader title="Department SLA Compliance (%) & Average Turnaround (Minutes)" />
        <div className="h-80 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dash.department_clearance_status}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="task_type" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="sla_compliance_pct" fill="#0d9488" name="SLA Compliance %" radius={[4, 4, 0, 0]} />
              <Bar dataKey="avg_minutes" fill="#112f54" name="Avg Minutes" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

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
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{d.label}</div>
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
