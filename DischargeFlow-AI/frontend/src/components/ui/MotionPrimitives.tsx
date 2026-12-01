import React, { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { cn } from "@/utils/format";

export function Tilt3DCard({
  children,
  className,
  intensity = 8,
}: {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const [hovered, setHovered] = useState(false);

  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [intensity, -intensity]), {
    stiffness: 260,
    damping: 22,
  });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-intensity, intensity]), {
    stiffness: 260,
    damping: 22,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    setHovered(false);
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div style={{ perspective: 1100 }} className="h-full">
      <motion.div
        ref={ref}
        onMouseEnter={() => setHovered(true)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        className={cn(
          "relative h-full rounded-xl border border-slate-200/90 bg-white shadow-sm transition-shadow duration-300",
          hovered && "shadow-xl shadow-navy-900/10 border-teal-300/70",
          className
        )}
      >
        <div
          className="pointer-events-none absolute inset-0 rounded-xl transition-opacity duration-300"
          style={{
            opacity: hovered ? 1 : 0,
            background:
              "radial-gradient(circle at 50% 0%, rgba(20, 184, 166, 0.12), transparent 65%)",
          }}
        />
        {children}
      </motion.div>
    </div>
  );
}

export function AnimatedCounter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let start: number | null = null;
    const initial = display;
    const target = Number.isFinite(value) ? value : 0;
    const duration = 650;

    let rafId = 0;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const progress = Math.min(1, (ts - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = initial + (target - initial) * eased;
      setDisplay(Number.isInteger(target) ? Math.round(next) : Number(next.toFixed(1)));
      if (progress < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return (
    <span>
      {display}
      {suffix}
    </span>
  );
}

export function PulseBeacon({
  color = "teal",
  label,
}: {
  color?: "teal" | "rose" | "amber" | "emerald";
  label?: string;
}) {
  const colors = {
    teal: { ping: "bg-teal-400", dot: "bg-teal-500" },
    rose: { ping: "bg-rose-400", dot: "bg-rose-500" },
    amber: { ping: "bg-amber-400", dot: "bg-amber-500" },
    emerald: { ping: "bg-emerald-400", dot: "bg-emerald-500" },
  }[color];

  return (
    <span className="inline-flex items-center gap-2">
      <span className="relative flex h-2.5 w-2.5">
        <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-75", colors.ping)} />
        <span className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", colors.dot)} />
      </span>
      {label && <span className="text-xs font-medium">{label}</span>}
    </span>
  );
}

export function MotionFadeIn({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function Glass3DHero({
  imageSrc,
  imageAlt,
  badge,
  badgeColor = "teal",
  title,
  description,
  actions,
  metrics,
}: {
  imageSrc: string;
  imageAlt: string;
  badge: string;
  badgeColor?: "teal" | "emerald" | "amber" | "rose";
  title: string;
  description: string;
  actions?: React.ReactNode;
  metrics?: Array<{ label: string; value: string | number; accent?: string }>;
}) {
  return (
    <MotionFadeIn>
      <div className="relative overflow-hidden rounded-2xl border border-navy-800/90 bg-gradient-to-br from-navy-950 via-navy-900 to-teal-950/90 text-white shadow-xl">
        {/* Ambient holographic orbs */}
        <motion.div
          animate={{ x: [0, 22, 0], y: [0, -14, 0], opacity: [0.25, 0.45, 0.25] }}
          transition={{ repeat: Infinity, duration: 11, ease: "easeInOut" }}
          className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-teal-500/20 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -18, 0], y: [0, 12, 0], opacity: [0.2, 0.4, 0.2] }}
          transition={{ repeat: Infinity, duration: 13, ease: "easeInOut" }}
          className="pointer-events-none absolute bottom-0 left-1/3 h-48 w-48 rounded-full bg-sky-400/15 blur-3xl"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="relative z-10 flex flex-col justify-between gap-4 p-6 lg:col-span-7">
            <div>
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3 py-1 text-xs font-semibold text-teal-200 backdrop-blur-md">
                <PulseBeacon color={badgeColor} />
                {badge}
              </div>
              <h2 className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl">{title}</h2>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">{description}</p>
            </div>

            {metrics && metrics.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {metrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 backdrop-blur-md"
                  >
                    <div className={cn("text-lg font-extrabold", m.accent || "text-teal-300")}>{m.value}</div>
                    <div className="text-[10px] font-medium uppercase tracking-wide text-slate-300">{m.label}</div>
                  </div>
                ))}
              </div>
            )}

            {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
          </div>

          <div className="relative min-h-[180px] overflow-hidden lg:col-span-5">
            <motion.img
              src={imageSrc}
              alt={imageAlt}
              animate={{ scale: [1, 1.045, 1], y: [0, -4, 0] }}
              transition={{ repeat: Infinity, duration: 10, ease: "easeInOut" }}
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/35 to-transparent" />
            <motion.div
              animate={{ x: ["-100%", "200%"] }}
              transition={{ repeat: Infinity, duration: 6, ease: "easeInOut", repeatDelay: 3 }}
              className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-12"
            />
          </div>
        </div>
      </div>
    </MotionFadeIn>
  );
}

export function AnimatedFilterTabs({
  tabs,
  active,
  onChange,
  layoutId = "filter-pill",
}: {
  tabs: Array<{ id: string; label: string; count?: number }>;
  active: string;
  onChange: (id: string) => void;
  layoutId?: string;
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              isActive ? "text-white" : "text-slate-600 hover:text-navy-900"
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                className="absolute inset-0 rounded-lg bg-navy-900 shadow-sm"
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px]",
                    isActive ? "bg-teal-500/25 text-teal-200" : "bg-slate-100 text-slate-600"
                  )}
                >
                  {tab.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function AnimatedProgressBar({
  pct,
  colorClass = "from-teal-500 to-sky-500",
}: {
  pct: number;
  colorClass?: string;
}) {
  const safe = Math.max(0, Math.min(100, pct));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${safe}%` }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className={cn("h-full rounded-full bg-gradient-to-r", colorClass)}
      />
    </div>
  );
}
