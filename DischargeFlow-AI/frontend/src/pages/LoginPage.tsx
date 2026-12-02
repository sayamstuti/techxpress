import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Ambulance,
  ArrowDown,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  HeartPulse,
  Lock,
  Mail,
  Phone,
  Pill,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User as UserIcon,
  UserPlus,
} from "lucide-react";
import { Link } from "react-router-dom";
import { authApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button } from "@/components/ui/Primitives";
import { PulseBeacon } from "@/components/ui/MotionPrimitives";
import { InteractiveSceneStage, PlatformShowcaseSection } from "@/components/Showcase3DGallery";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const registerSchema = z
  .object({
    first_name: z.string().min(1, "First name is required"),
    last_name: z.string().min(1, "Last name is required"),
    email: z.string().email("Enter a valid hospital email"),
    employee_id: z.string().optional(),
    phone: z.string().optional(),
    hospital: z.string().min(1, "Select a hospital"),
    role: z.string().min(1, "Select your clinical or operational role"),
    department: z.string().optional(),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirm_password: z.string().min(8, "Confirm your password"),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

type LoginForm = z.infer<typeof loginSchema>;
type RegisterForm = z.infer<typeof registerSchema>;

const DEMO_ACCOUNTS = [
  { label: "Doctor", email: "doctor@dischargeflow.ai", icon: Stethoscope },
  { label: "Hospital Admin", email: "admin@dischargeflow.ai", icon: Building2 },
  { label: "Billing Staff", email: "billing@dischargeflow.ai", icon: CreditCard },
  { label: "Pharmacist", email: "pharmacy@dischargeflow.ai", icon: Pill },
  { label: "Nurse", email: "nurse@dischargeflow.ai", icon: HeartPulse },
  { label: "Transport", email: "transport@dischargeflow.ai", icon: Ambulance },
  { label: "Auditor", email: "auditor@dischargeflow.ai", icon: ShieldCheck },
  { label: "Super Admin", email: "superadmin@dischargeflow.ai", icon: Sparkles },
];

export function LoginPage({ initialMode = "login" }: { initialMode?: "login" | "register" }) {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [serverError, setServerError] = useState<string | null>(null);

  const { data: signupOptions } = useQuery({
    queryKey: ["signup-options"],
    queryFn: authApi.signupOptions,
  });

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const regForm = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      first_name: "",
      last_name: "",
      email: "",
      employee_id: "",
      phone: "",
      hospital: "",
      role: "",
      department: "",
      password: "",
      confirm_password: "",
    },
  });

  const selectedHospital = regForm.watch("hospital");
  const watchedPassword = regForm.watch("password") || "";

  useEffect(() => {
    if (signupOptions?.hospitals?.length && !regForm.getValues("hospital")) {
      regForm.setValue("hospital", signupOptions.hospitals[0].id, { shouldValidate: true });
    }
    if (signupOptions?.roles?.length && !regForm.getValues("role")) {
      const docRole = signupOptions.roles.find((r) => r.name === "DOCTOR") || signupOptions.roles[0];
      regForm.setValue("role", docRole.id, { shouldValidate: true });
    }
  }, [signupOptions, regForm]);

  const filteredDepartments = (signupOptions?.departments || []).filter(
    (d) => !selectedHospital || d.hospital_id === selectedHospital
  );

  const passwordScore = [
    watchedPassword.length >= 8,
    /[A-Z]/.test(watchedPassword),
    /[0-9]/.test(watchedPassword),
    /[^A-Za-z0-9]/.test(watchedPassword),
  ].filter(Boolean).length;

  const onLoginSubmit = async (values: LoginForm) => {
    setServerError(null);
    try {
      const data = await authApi.login(values.email, values.password);
      setSession({ user: data.user, access: data.access, refresh: data.refresh });
      navigate("/");
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  const onRegisterSubmit = async (values: RegisterForm) => {
    setServerError(null);
    try {
      const data = await authApi.register({
        first_name: values.first_name,
        last_name: values.last_name,
        email: values.email,
        employee_id: values.employee_id,
        phone: values.phone,
        hospital: values.hospital,
        role: values.role,
        department: values.department || null,
        password: values.password,
      });
      setSession({ user: data.user, access: data.access, refresh: data.refresh });
      navigate("/");
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  const fillDemo = (email: string) => {
    setMode("login");
    loginForm.setValue("email", email, { shouldValidate: true });
    loginForm.setValue("password", "DischargeFlow#2026", { shouldValidate: true });
  };

  return (
    <div className="min-h-screen bg-navy-950">
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Left Interactive 3D Multi-Scene Showcase */}
        <div className="relative hidden flex-1 flex-col justify-between overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-teal-950/80 p-8 text-white lg:flex xl:p-10">
          {/* Ambient glow orbs */}
          <motion.div
            animate={{ x: [0, 26, 0], y: [0, -16, 0], opacity: [0.22, 0.4, 0.22] }}
            transition={{ repeat: Infinity, duration: 12, ease: "easeInOut" }}
            className="pointer-events-none absolute -left-20 top-12 h-72 w-72 rounded-full bg-teal-500/20 blur-3xl"
          />

          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500 shadow-lg shadow-teal-500/30">
                <Activity className="h-6 w-6 text-white" />
              </div>
              <div>
                <div className="text-xl font-bold tracking-tight">DischargeFlow AI</div>
                <div className="text-xs font-medium text-teal-300">TX-HSM-03 Clinical Operations Platform</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/welcome"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                3D Tour
              </Link>
              <div className="rounded-full border border-teal-400/30 bg-navy-900/75 px-3 py-1.5 backdrop-blur-md">
                <PulseBeacon color="teal" label="Live Telemetry Sync" />
              </div>
            </div>
          </div>

          <div className="relative z-10 mx-auto my-6 w-full max-w-2xl space-y-5">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
            >
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight xl:text-4xl">
                Eliminate Discharge Bottlenecks &{" "}
                <span className="bg-gradient-to-r from-teal-300 to-sky-300 bg-clip-text text-transparent">
                  Accelerate Bed Turnover.
                </span>
              </h1>
              <p className="mt-2 text-sm text-slate-300">
                Coordinate physician readiness, Billing, Pharmacy, Nursing, and Transport clearances with explainable
                SHAP delay risk and PM4Py process intelligence.
              </p>
            </motion.div>

            {/* Live Auto-Cycling 8-Scene 3D Stage */}
            <InteractiveSceneStage />

            {/* Floating 3D Glass Telemetry Cards */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { title: "4-Dept Sync", sub: "Parallel SLA automation", metric: "Real-Time" },
                { title: "SHAP + XGBoost", sub: "Explainable risk score", metric: "0.85 AUC" },
                { title: "Clinical Gate", sub: "MD holds enforced", metric: "100% Safe" },
              ].map((card, i) => (
                <motion.div
                  key={card.title}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 + i * 0.08 }}
                  whileHover={{ y: -3 }}
                  className="rounded-xl border border-white/15 bg-navy-900/65 p-3.5 shadow-xl backdrop-blur-md"
                >
                  <div className="text-base font-extrabold text-teal-300">{card.metric}</div>
                  <div className="mt-0.5 text-xs font-bold text-white">{card.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-300">{card.sub}</div>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between text-xs text-slate-300/85">
            <a
              href="#showcase-gallery"
              className="inline-flex items-center gap-1.5 font-semibold text-teal-300 hover:underline"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              Explore Full 8-Scene 3D Gallery Below
            </a>
            <span className="font-mono text-teal-300">HIPAA RBAC • JWT</span>
          </div>
        </div>

        {/* Right Auth & Registration Panel */}
        <div className="flex w-full items-center justify-center bg-gradient-to-b from-slate-100 to-slate-50 p-6 lg:w-[540px] lg:shrink-0">
          <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-7 shadow-2xl shadow-navy-950/15">
            {/* Segmented Mode Switcher: Sign In vs Register with spring indicator */}
            <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setServerError(null);
                }}
                className={`relative flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
                  mode === "login" ? "text-white" : "text-slate-600 hover:text-navy-900"
                }`}
              >
                {mode === "login" && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-lg bg-navy-900 shadow"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  <Lock className="h-4 w-4" />
                  Sign In
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setServerError(null);
                }}
                className={`relative flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
                  mode === "register" ? "text-white" : "text-slate-600 hover:text-navy-900"
                }`}
              >
                {mode === "register" && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-lg bg-teal-600 shadow"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  <UserPlus className="h-4 w-4" />
                  Register
                </span>
              </button>
            </div>

          {serverError && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <AnimatePresence mode="wait">
            {mode === "login" ? (
              <motion.div
                key="login-pane"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.2 }}
              >
                <div className="mb-5">
                  <h2 className="text-2xl font-bold text-navy-900">Welcome back</h2>
                  <p className="mt-1 text-sm text-slate-500">Sign in with your hospital staff credentials.</p>
                </div>

                <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="email"
                        {...loginForm.register("email")}
                        placeholder="doctor@dischargeflow.ai"
                        className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                      />
                    </div>
                    {loginForm.formState.errors.email && (
                      <p className="mt-1 text-xs text-rose-600">{loginForm.formState.errors.email.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="password"
                        {...loginForm.register("password")}
                        placeholder="••••••••"
                        className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                      />
                    </div>
                    {loginForm.formState.errors.password && (
                      <p className="mt-1 text-xs text-rose-600">{loginForm.formState.errors.password.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Button type="submit" loading={loginForm.formState.isSubmitting} className="w-full" size="lg">
                      Sign In
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() => {
                        setMode("register");
                        setServerError(null);
                      }}
                    >
                      <UserPlus className="h-4 w-4 text-teal-600" />
                      Register
                    </Button>
                  </div>
                </form>

                <div className="mt-6 border-t border-slate-100 pt-5">
                  <div className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Quick Demo Role Credentials (Synthetic)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {DEMO_ACCOUNTS.map((acc) => {
                      const RoleIcon = acc.icon;
                      return (
                        <button
                          key={acc.email}
                          type="button"
                          onClick={() => fillDemo(acc.email)}
                          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-xs font-medium text-navy-800 transition hover:border-teal-400 hover:bg-teal-50"
                        >
                          <RoleIcon className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                          <span className="truncate">{acc.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="register-pane"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.2 }}
              >
                <div className="mb-4">
                  <h2 className="text-2xl font-bold text-navy-900">Create Staff Account</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Onboard to your hospital workspace with role-scoped clinical permissions.
                  </p>
                </div>

                <form onSubmit={regForm.handleSubmit(onRegisterSubmit)} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">First Name *</label>
                      <div className="relative">
                        <UserIcon className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                        <input
                          {...regForm.register("first_name")}
                          placeholder="Jordan"
                          className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-2.5 text-sm"
                        />
                      </div>
                      {regForm.formState.errors.first_name && (
                        <p className="mt-0.5 text-[11px] text-rose-600">{regForm.formState.errors.first_name.message}</p>
                      )}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Last Name *</label>
                      <input
                        {...regForm.register("last_name")}
                        placeholder="Taylor"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      {regForm.formState.errors.last_name && (
                        <p className="mt-0.5 text-[11px] text-rose-600">{regForm.formState.errors.last_name.message}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Hospital Email *</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="email"
                        {...regForm.register("email")}
                        placeholder="j.taylor@metrogeneral.org"
                        className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
                      />
                    </div>
                    {regForm.formState.errors.email && (
                      <p className="mt-0.5 text-[11px] text-rose-600">{regForm.formState.errors.email.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Hospital *</label>
                      <div className="relative">
                        <Building2 className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                        <select
                          {...regForm.register("hospital")}
                          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-2 text-xs"
                        >
                          <option value="">Select hospital...</option>
                          {(signupOptions?.hospitals || []).map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.name} ({h.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      {regForm.formState.errors.hospital && (
                        <p className="mt-0.5 text-[11px] text-rose-600">{regForm.formState.errors.hospital.message}</p>
                      )}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Clinical Role *</label>
                      <select
                        {...regForm.register("role")}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value="">Select role...</option>
                        {(signupOptions?.roles || []).map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.display_name}
                          </option>
                        ))}
                      </select>
                      {regForm.formState.errors.role && (
                        <p className="mt-0.5 text-[11px] text-rose-600">{regForm.formState.errors.role.message}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Department</label>
                      <select
                        {...regForm.register("department")}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value="">Optional...</option>
                        {filteredDepartments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Phone</label>
                      <div className="relative">
                        <Phone className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                        <input
                          {...regForm.register("phone")}
                          placeholder="+1-555-0142"
                          className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-2 text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Password *</label>
                      <input
                        type="password"
                        {...regForm.register("password")}
                        placeholder="Min 8 chars"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Confirm *</label>
                      <input
                        type="password"
                        {...regForm.register("confirm_password")}
                        placeholder="Repeat password"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  {(regForm.formState.errors.password || regForm.formState.errors.confirm_password) && (
                    <p className="text-[11px] text-rose-600">
                      {regForm.formState.errors.password?.message ||
                        regForm.formState.errors.confirm_password?.message}
                    </p>
                  )}

                  {/* Password strength meter */}
                  <div className="space-y-1">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1.5 rounded-full transition ${
                            passwordScore >= lvl
                              ? passwordScore >= 3
                                ? "bg-teal-500"
                                : "bg-amber-400"
                              : "bg-slate-200"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <Button
                    type="submit"
                    loading={regForm.formState.isSubmitting}
                    disabled={!signupOptions}
                    className="w-full"
                    size="lg"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Register & Enter Command Center
                  </Button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      </div>

      {/* Interactive 8-Scene 3D Landing Showcase Below the Auth Gate */}
      <div id="showcase-gallery">
        <PlatformShowcaseSection onStartAuth={() => window.scrollTo({ top: 0, behavior: "smooth" })} />
      </div>
    </div>
  );
}
