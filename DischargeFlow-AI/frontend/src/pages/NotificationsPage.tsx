import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Bell, CheckCheck } from "lucide-react";
import { notificationApi } from "@/services/endpoints";
import { Button, Card, EmptyState, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { AnimatedFilterTabs, Glass3DHero } from "@/components/ui/MotionPrimitives";
import { formatDateTime } from "@/utils/format";
import type { NotificationItem } from "@/types";

function resolveNotificationRoute(n: NotificationItem): string | null {
  const model = (n.related_model || "").toLowerCase();
  if (model === "dischargecase" && n.related_id) return `/discharges/${n.related_id}`;
  if (model === "patient" && n.related_id) return `/patients/${n.related_id}`;
  if (model === "clearancetask" || model === "department") return "/departments";
  if (model === "admission") return "/admissions";
  if (model === "bed") return "/beds";
  if (n.notification_type.includes("CLEARANCE")) return "/departments";
  if (n.notification_type.includes("DISCHARGE") || n.notification_type.includes("HOLD")) return "/discharges";
  return null;
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filterTab, setFilterTab] = useState("ALL");
  const { data, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => notificationApi.list(),
  });

  const handleMarkRead = async (id: string) => {
    await notificationApi.markRead(id);
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const handleMarkAll = async () => {
    await notificationApi.markAllRead();
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const allItems = data?.results || [];
  const filtered = useMemo(() => {
    if (filterTab === "UNREAD") return allItems.filter((n) => !n.is_read);
    if (filterTab === "CRITICAL") return allItems.filter((n) => n.severity === "CRITICAL" || n.severity === "WARNING");
    return allItems;
  }, [allItems, filterTab]);

  const unreadCount = allItems.filter((n) => !n.is_read).length;
  const criticalCount = allItems.filter((n) => n.severity === "CRITICAL").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications & SLA Alerts"
        description="Real-time task assignments, 15-minute SLA reminders, overdue escalations, and clinical hold alerts."
        actions={
          <Button variant="outline" onClick={handleMarkAll}>
            <CheckCheck className="h-4 w-4 text-teal-600" />
            Mark All Read
          </Button>
        }
      />

      <Glass3DHero
        imageSrc="/images/dept-command-3d.jpg"
        imageAlt="Notification Escalation Telemetry"
        badge="WebSocket Alert Dispatcher"
        badgeColor={criticalCount > 0 ? "rose" : "teal"}
        title="Real-Time SLA & Escalation Event Stream"
        description="Receive automatic overdue clearance reminders, AI high-risk alerts, and physician clinical hold notices."
        metrics={[
          { label: "Total Alerts", value: allItems.length },
          { label: "Unread", value: unreadCount, accent: "text-teal-300" },
          { label: "Critical", value: criticalCount, accent: criticalCount > 0 ? "text-rose-300" : "text-emerald-300" },
          { label: "Read", value: allItems.length - unreadCount },
        ]}
      />

      <AnimatedFilterTabs
        layoutId="notif-filter"
        active={filterTab}
        onChange={setFilterTab}
        tabs={[
          { id: "ALL", label: "All Notifications", count: allItems.length },
          { id: "UNREAD", label: "Unread", count: unreadCount },
          { id: "CRITICAL", label: "High / Critical", count: allItems.filter((n) => n.severity === "CRITICAL" || n.severity === "WARNING").length },
        ]}
      />

      <Card>
        {isLoading ? (
          <LoadingState />
        ) : !filtered.length ? (
          <div className="p-6"><EmptyState title="No notifications in this view" /></div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((n, idx) => (
              <motion.div
                key={n.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: Math.min(idx * 0.03, 0.25) }}
                className={`flex flex-wrap items-start justify-between gap-4 px-5 py-4 ${
                  n.is_read ? "bg-white" : "bg-teal-50/40"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-lg bg-navy-50 p-2 text-navy-700">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-navy-900">{n.title}</span>
                      <StatusBadge status={n.severity} />
                      {!n.is_read && (
                        <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">NEW</span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {n.notification_type.replace(/_/g, " ")} • {formatDateTime(n.created_at)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {(() => {
                    const targetRoute = resolveNotificationRoute(n);
                    if (!targetRoute) return null;
                    return (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (!n.is_read) handleMarkRead(n.id);
                          navigate(targetRoute);
                        }}
                      >
                        Inspect Record
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    );
                  })()}
                  {!n.is_read && (
                    <Button size="sm" variant="outline" onClick={() => handleMarkRead(n.id)}>
                      Mark Read
                    </Button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
