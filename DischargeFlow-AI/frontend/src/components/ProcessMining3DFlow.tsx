import React from "react";
import { motion } from "framer-motion";
import { GitBranch } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Primitives";

interface Transition {
  source: string;
  target: string;
  frequency: number;
}

const NODE_POSITIONS: Record<string, { x: number; y: number; short: string }> = {
  MEDICAL_READY: { x: 75, y: 120, short: "Medical Ready" },
  BILLING: { x: 245, y: 42, short: "Billing" },
  PHARMACY: { x: 245, y: 94, short: "Pharmacy" },
  NURSING: { x: 245, y: 146, short: "Nursing" },
  TRANSPORT: { x: 245, y: 198, short: "Transport" },
  READY_FOR_DEPARTURE: { x: 420, y: 120, short: "Ready Exit" },
  DEPARTED: { x: 560, y: 80, short: "Departed" },
  BED_RELEASED: { x: 560, y: 165, short: "Bed Free" },
};

function getPos(label: string, idx: number, total: number) {
  const key = label.toUpperCase().replace(/[^A-Z]+/g, "_");
  for (const [k, pos] of Object.entries(NODE_POSITIONS)) {
    if (key.includes(k) || k.includes(key)) return pos;
  }
  const col = idx % 3;
  const row = Math.floor(idx / 3);
  return { x: 95 + col * 200, y: 55 + row * 65, short: label.slice(0, 14) };
}

export function ProcessMining3DFlow({
  transitions,
  eventCount,
  note,
}: {
  transitions: Transition[];
  eventCount: number;
  note?: string;
}) {
  const nodes = Array.from(new Set(transitions.flatMap((t) => [t.source, t.target])));
  const maxFreq = Math.max(1, ...transitions.map((t) => t.frequency || 1));

  return (
    <Card className="overflow-hidden border-navy-800/20">
      <CardHeader
        title="PM4Py 3D Process Discovery (Directly-Follows Graph)"
        subtitle={`${eventCount} clinical workflow events analyzed across real stage transitions`}
      />
      <div className="bg-gradient-to-br from-navy-950 via-navy-900 to-teal-950/90 p-4 text-white">
        {transitions.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-300">
            <GitBranch className="mx-auto mb-2 h-6 w-6 text-teal-400" />
            {note || "Complete discharge stages to populate live process graph paths."}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/25 p-2">
              <svg viewBox="0 0 650 235" className="h-56 w-full min-w-[540px]">
                {/* Directed animated flow edges */}
                {transitions.slice(0, 14).map((tr, i) => {
                  const sIdx = nodes.indexOf(tr.source);
                  const tIdx = nodes.indexOf(tr.target);
                  const p1 = getPos(tr.source, sIdx, nodes.length);
                  const p2 = getPos(tr.target, tIdx, nodes.length);
                  const midX = (p1.x + p2.x) / 2;
                  const pathD = `M ${p1.x} ${p1.y} C ${midX} ${p1.y}, ${midX} ${p2.y}, ${p2.x} ${p2.y}`;
                  const weight = 1.4 + (tr.frequency / maxFreq) * 2.8;
                  return (
                    <g key={`${tr.source}-${tr.target}-${i}`}>
                      <path d={pathD} fill="none" stroke="rgba(20,184,166,0.28)" strokeWidth={weight} />
                      <motion.path
                        d={pathD}
                        fill="none"
                        stroke="#2dd4bf"
                        strokeWidth={Math.max(1.2, weight * 0.65)}
                        strokeDasharray="6 10"
                        initial={{ strokeDashoffset: 0 }}
                        animate={{ strokeDashoffset: -32 }}
                        transition={{ repeat: Infinity, duration: 2.2, ease: "linear" }}
                      />
                    </g>
                  );
                })}

                {/* Interactive Stage Nodes */}
                {nodes.map((n, idx) => {
                  const p = getPos(n, idx, nodes.length);
                  return (
                    <g key={n} transform={`translate(${p.x - 54}, ${p.y - 16})`}>
                      <rect
                        width="108"
                        height="32"
                        rx="8"
                        fill="#0f2544"
                        stroke="#14b8a6"
                        strokeOpacity="0.7"
                        strokeWidth="1.2"
                      />
                      <text
                        x="54"
                        y="20"
                        textAnchor="middle"
                        fill="#f8fafc"
                        fontSize="10"
                        fontWeight="700"
                      >
                        {p.short}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="grid max-h-36 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
              {transitions.map((tr, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs backdrop-blur"
                >
                  <span className="truncate font-mono text-slate-200">
                    {tr.source} <span className="text-teal-400">→</span> {tr.target}
                  </span>
                  <span className="ml-2 shrink-0 rounded-full bg-teal-500/25 px-2 py-0.5 font-bold text-teal-200">
                    {tr.frequency}x
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
