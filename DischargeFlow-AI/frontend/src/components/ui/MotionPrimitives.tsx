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
