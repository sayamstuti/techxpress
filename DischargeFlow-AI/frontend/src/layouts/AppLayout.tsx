import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Ambulance,
  BarChart3,
  BedDouble,
  Bell,
  BrainCircuit,
  Building2,
  ClipboardCheck,
  Command,
  CreditCard,
  FileBarChart2,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { authApi, dischargeApi, notificationApi, patientApi } from "@/services/endpoints";
import { useHospitalWebSocket } from "@/hooks/useWebSocket";
import { cn } from "@/utils/format";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Command Center",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard },
      { to: "/discharges", label: "Discharge Queue", icon: ClipboardCheck },
      { to: "/departments", label: "Department Hub", icon: Building2 },
      { to: "/ai-analytics", label: "AI Bottlenecks", icon: BrainCircuit },
    ],
  },
  {
    title: "Clinical & Capacity",
    items: [
      { to: "/patients", label: "Patients", icon: Users },
      { to: "/patients/register", label: "Register Patient", icon: UserPlus },
      { to: "/admissions", label: "Admissions", icon: Stethoscope },
      { to: "/beds", label: "Bed Management", icon: BedDouble },
    ],
  },
  {
    title: "Clearance Desks",
    items: [
      { to: "/clearances/billing", label: "Billing Clearance", icon: CreditCard },
      { to: "/clearances/pharmacy", label: "Pharmacy Clearance", icon: Pill },
      { to: "/clearances/nursing", label: "Nursing Clearance", icon: HeartPulse },
      { to: "/clearances/transport", label: "Transport Desk", icon: Ambulance },
    ],
  },
  {
    title: "Governance & Ops",
    items: [
      { to: "/notifications", label: "Notifications", icon: Bell },
      { to: "/reports", label: "Reports & Exports", icon: FileBarChart2 },
      { to: "/audit-logs", label: "Audit Logs", icon: ShieldCheck, roles: ["SUPER_ADMIN", "HOSPITAL_ADMIN", "AUDITOR"] },
      { to: "/users", label: "Users & Roles", icon: Users, roles: ["SUPER_ADMIN", "HOSPITAL_ADMIN"] },
      { to: "/settings", label: "System Settings", icon: Settings, roles: ["SUPER_ADMIN", "HOSPITAL_ADMIN"] },
    ],
  },
];

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const { user, refreshToken, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { connected, lastEvent } = useHospitalWebSocket();
  const [liveToast, setLiveToast] = useState<{
    title: string;
    detail: string;
    route: string;
  } | null>(null);

  useEffect(() => {
    if (!lastEvent) return;
    const payload = (lastEvent.payload || {}) as Record<string, any>;
    const title =
      lastEvent.type === "notification"
        ? String(payload.title || "New Operational Alert")
        : `Live Sync: ${String(lastEvent.type || "update").replace(/[._]/g, " ")}`;
    const detail = String(payload.message || payload.description || payload.case_number || "Hospital workflow updated");
    const route = payload.discharge_case_id
      ? `/discharges/${payload.discharge_case_id}`
      : payload.related_model === "DischargeCase" && payload.related_id
        ? `/discharges/${payload.related_id}`
        : "/notifications";
    setLiveToast({ title, detail, route });
    const timer = window.setTimeout(() => setLiveToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [lastEvent]);

  const { data: unread } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: notificationApi.unreadCount,
    refetchInterval: 30000,
  });

  const paletteTrimmed = paletteQuery.trim();
  const { data: palettePatients } = useQuery({
    queryKey: ["palette-patients", paletteTrimmed],
    queryFn: () => patientApi.list({ search: paletteTrimmed, page_size: "4" }),
    enabled: paletteOpen && paletteTrimmed.length >= 2,
  });
  const { data: paletteCases } = useQuery({
    queryKey: ["palette-discharges", paletteTrimmed],
    queryFn: () => dischargeApi.list({ search: paletteTrimmed, page_size: "4" }),
    enabled: paletteOpen && paletteTrimmed.length >= 2,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleLogout = async () => {
    try {
      await authApi.logout(refreshToken);
    } catch {
      // continue local logout
    }
    logout();
    navigate("/login");
  };

  const roleName = user?.role_name || "";
  const allAccessibleItems = NAV_GROUPS.flatMap((g) => g.items).filter(
    (item) => !item.roles || item.roles.includes(roleName)
  );
  const filteredPalette = allAccessibleItems.filter((item) =>
    item.label.toLowerCase().includes(paletteQuery.toLowerCase())
  );

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col overflow-hidden bg-navy-900 text-slate-100">
      <div className="flex shrink-0 items-center justify-between border-b border-navy-800 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500 text-white shadow">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">DischargeFlow AI</div>
            <div className="text-[11px] font-medium text-teal-400">TX-HSM-03 Command</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="sidebar-scroll min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => !item.roles || item.roles.includes(roleName));
          if (!visibleItems.length) return null;
          return (
            <div key={group.title}>
              <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </div>
              <nav className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/" || item.to === "/patients"}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition",
                          isActive
                            ? "bg-teal-600 text-white shadow-sm"
                            : "text-slate-300 hover:bg-navy-800 hover:text-white"
                        )
                      }
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.to === "/notifications" && (unread?.unread_count ?? 0) > 0 && (
                        <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {unread?.unread_count}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          );
        })}
      </div>

      <div className="shrink-0 border-t border-navy-800 p-4">
        <div className="mb-3 rounded-lg bg-navy-800/80 p-3">
          <div className="truncate text-xs font-semibold text-white">{user?.full_name}</div>
          <div className="truncate text-[11px] text-teal-400">{user?.role_display}</div>
          <div className="truncate text-[11px] text-slate-400">{user?.hospital_name || "All Hospitals"}</div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-navy-700 bg-navy-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-rose-600 hover:bg-rose-600 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">{renderSidebarContent()}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-navy-950/60" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-50 h-full w-64">{renderSidebarContent()}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="hidden text-xs font-semibold uppercase tracking-wide text-slate-500 sm:inline">
              {user?.hospital_name || "Enterprise Health Network"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPaletteQuery("");
                setPaletteOpen(true);
              }}
              className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500 transition hover:border-teal-400 hover:text-navy-900 md:flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick Jump...</span>
              <kbd className="inline-flex items-center gap-0.5 rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 shadow-sm">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => navigate("/patients/register")}
              className="hidden items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 sm:flex"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Register Patient
            </button>

            <div
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                connected
                  ? "border-teal-200 bg-teal-50 text-teal-700"
                  : "border-slate-200 bg-slate-100 text-slate-500"
              )}
            >
              {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span>{connected ? "Live Sync" : "Sync Polling"}</span>
            </div>

            <button
              type="button"
              onClick={() => navigate("/notifications")}
              className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {(unread?.unread_count ?? 0) > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                  {unread?.unread_count}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate("/welcome")}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-navy-800 hover:bg-slate-50 sm:flex"
            >
              <BarChart3 className="h-3.5 w-3.5 text-teal-600" />
              3D Showcase
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Command Palette Quick Jump (Ctrl/Cmd + K) */}
      <AnimatePresence>
        {paletteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-navy-950/60 p-4 pt-20 backdrop-blur-sm"
            onClick={() => setPaletteOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
                <Search className="h-4 w-4 text-teal-600" />
                <input
                  autoFocus
                  value={paletteQuery}
                  onChange={(e) => setPaletteQuery(e.target.value)}
                  placeholder="Jump to module, patient name, MRN, or case #..."
                  className="w-full text-sm focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setPaletteOpen(false)}
                  className="rounded px-1.5 py-0.5 text-xs text-slate-400 hover:bg-slate-100"
                >
                  ESC
                </button>
              </div>
              <div className="max-h-80 divide-y divide-slate-50 overflow-y-auto p-2">
                {filteredPalette.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        navigate(item.to);
                        setPaletteOpen(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-navy-900 transition hover:bg-teal-50 hover:text-teal-800"
                    >
                      <Icon className="h-4 w-4 text-teal-600" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                {paletteTrimmed.length >= 2 && (paletteCases?.results?.length || 0) > 0 && (
                  <div className="pt-2">
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Discharge Cases
                    </div>
                    {paletteCases!.results.map((dc) => (
                      <button
                        key={dc.id}
                        type="button"
                        onClick={() => {
                          navigate(`/discharges/${dc.id}`);
                          setPaletteOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-navy-900 hover:bg-teal-50"
                      >
                        <span>
                          <strong className="font-mono text-teal-700">{dc.case_number}</strong> • {dc.patient_name}
                        </span>
                        <span className="text-[11px] text-slate-500">{dc.status.replace(/_/g, " ")}</span>
                      </button>
                    ))}
                  </div>
                )}
                {paletteTrimmed.length >= 2 && (palettePatients?.results?.length || 0) > 0 && (
                  <div className="pt-2">
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Patients
                    </div>
                    {palettePatients!.results.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          navigate(`/patients/${p.id}`);
                          setPaletteOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-navy-900 hover:bg-teal-50"
                      >
                        <span>
                          <strong>{p.full_name}</strong> ({p.mrn})
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {p.active_admission_id ? "Inpatient" : "Outpatient"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {!filteredPalette.length &&
                  !(paletteCases?.results?.length) &&
                  !(palettePatients?.results?.length) && (
                    <div className="px-4 py-6 text-center text-xs text-slate-500">No matching modules or records.</div>
                  )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Real-Time WebSocket Toast */}
      <AnimatePresence>
        {liveToast && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="fixed bottom-5 right-5 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-teal-400/40 bg-navy-950/95 p-3.5 text-white shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  navigate(liveToast.route);
                  setLiveToast(null);
                }}
                className="text-left"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-300">
                  <Activity className="h-3.5 w-3.5" />
                  {liveToast.title}
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-200">{liveToast.detail}</p>
              </button>
              <button
                type="button"
                aria-label="Dismiss live update"
                onClick={() => setLiveToast(null)}
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
