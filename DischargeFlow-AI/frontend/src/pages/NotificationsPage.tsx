import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { notificationApi } from "@/services/endpoints";
import { Button, Card, EmptyState, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { formatDateTime } from "@/utils/format";

export function NotificationsPage() {
  const queryClient = useQueryClient();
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

      <Card>
        {isLoading ? (
          <LoadingState />
        ) : !data?.results.length ? (
          <div className="p-6"><EmptyState title="No notifications yet" /></div>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.results.map((n) => (
              <div
                key={n.id}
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
                {!n.is_read && (
                  <Button size="sm" variant="outline" onClick={() => handleMarkRead(n.id)}>
                    Mark Read
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
