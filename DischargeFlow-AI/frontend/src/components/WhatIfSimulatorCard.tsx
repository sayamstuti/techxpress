import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { RotateCcw, Sliders, Sparkles, TrendingDown } from "lucide-react";
import { analyticsApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { Button, Card, CardHeader } from "@/components/ui/Primitives";

const SCENARIO_PRESETS = [
  { label: "Express Exit (+2 Escorts, -30% Wait)", escorts: 2, billing: 30, pharmacy: 30, surge: 0 },
  { label: "Surge Stress (+35% Volume)", escorts: 0, billing: 0, pharmacy: 0, surge: 35 },
  { label: "Surge + Full Mitigation", escorts: 4, billing: 35, pharmacy: 35, surge: 35 },
];

export function WhatIfSimulatorCard() {
  const [extraEscorts, setExtraEscorts] = useState(2);
  const [billingSpeedup, setBillingSpeedup] = useState(20);
  const [pharmacySpeedup, setPharmacySpeedup] = useState(25);
  const [surgeLoad, setSurgeLoad] = useState(0);
  const [autoSync, setAutoSync] = useState(false);
  const [loading, setLoading] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, any> | null>(null);

  const runSimulation = async (overrides?: {
    extra_transport_escorts: number;
    billing_speedup_pct: number;
    pharmacy_speedup_pct: number;
    surge_load_pct: number;
  }) => {
    setLoading(true);
    setSimError(null);
    try {
      const res = await analyticsApi.simulate(
        overrides || {
          extra_transport_escorts: extraEscorts,
          billing_speedup_pct: billingSpeedup,
          pharmacy_speedup_pct: pharmacySpeedup,
          surge_load_pct: surgeLoad,
        }
      );
      setResult(res);
    } catch (err) {
      setSimError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!autoSync) return;
    const t = window.setTimeout(() => {
      runSimulation();
    }, 350);
    return () => window.clearTimeout(t);
  }, [autoSync, extraEscorts, billingSpeedup, pharmacySpeedup, surgeLoad]);

  const handleReset = () => {
    setExtraEscorts(0);
    setBillingSpeedup(0);
    setPharmacySpeedup(0);
    setSurgeLoad(0);
  };

  return (
    <Card className="overflow-hidden border-teal-200/80">
      <CardHeader
        title="AI What-If Capacity & Bottleneck Simulator"
        subtitle="Simulate staffing & workflow speedups against live hospital cases using trained XGBoost models"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-navy-900">
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
                className="h-3.5 w-3.5 rounded text-teal-600"
              />
              Live Sync
            </label>
            <Button size="sm" variant="outline" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
            <Button size="sm" onClick={() => runSimulation()} loading={loading}>
              <Sparkles className="h-3.5 w-3.5" />
              Run ML Simulation
            </Button>
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs">
        <span className="font-semibold text-slate-500">Quick Scenarios:</span>
        {SCENARIO_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setExtraEscorts(p.escorts);
              setBillingSpeedup(p.billing);
              setPharmacySpeedup(p.pharmacy);
              setSurgeLoad(p.surge);
              runSimulation({
                extra_transport_escorts: p.escorts,
                billing_speedup_pct: p.billing,
                pharmacy_speedup_pct: p.pharmacy,
                surge_load_pct: p.surge,
              });
            }}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-navy-800 transition hover:border-teal-400 hover:bg-teal-50"
          >
            {p.label}
          </button>
        ))}
      </div>
      {simError && (
        <div className="mx-5 mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {simError}
        </div>
      )}
      <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-navy-900">
              <span className="flex items-center gap-1.5"><Sliders className="h-3.5 w-3.5 text-teal-600" /> Extra Transport Escorts</span>
              <span className="text-teal-700">+{extraEscorts} staff</span>
            </div>
            <input type="range" min={0} max={6} value={extraEscorts} onChange={(e) => setExtraEscorts(Number(e.target.value))} className="w-full accent-teal-600" />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-navy-900">
              <span>Billing Process Speedup</span>
              <span className="text-teal-700">-{billingSpeedup}% cycle time</span>
            </div>
            <input type="range" min={0} max={45} step={5} value={billingSpeedup} onChange={(e) => setBillingSpeedup(Number(e.target.value))} className="w-full accent-teal-600" />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-navy-900">
              <span>Pharmacy Prep Speedup</span>
              <span className="text-teal-700">-{pharmacySpeedup}% cycle time</span>
            </div>
            <input type="range" min={0} max={45} step={5} value={pharmacySpeedup} onChange={(e) => setPharmacySpeedup(Number(e.target.value))} className="w-full accent-teal-600" />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-navy-900">
              <span>Discharge Volume Surge / Dip</span>
              <span className={surgeLoad > 0 ? "text-rose-600" : "text-teal-700"}>
                {surgeLoad >= 0 ? `+${surgeLoad}%` : `${surgeLoad}%`}
              </span>
            </div>
            <input type="range" min={-30} max={50} step={5} value={surgeLoad} onChange={(e) => setSurgeLoad(Number(e.target.value))} className="w-full accent-navy-800" />
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-xl bg-gradient-to-br from-navy-900 to-navy-950 p-5 text-white">
          {result ? (
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4">
              <div className="flex items-center justify-between text-xs text-teal-300">
                <span>Evaluated across {result.cases_evaluated} active case(s)</span>
                <TrendingDown className="h-4 w-4" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                  <div className="text-[11px] text-slate-400">Baseline Risk</div>
                  <div className="text-xl font-bold text-white">{result.baseline.avg_delay_risk_pct}%</div>
                  <div className="text-[11px] text-slate-400">{result.baseline.avg_clearance_minutes} min</div>
                </div>
                <div className="rounded-lg border border-teal-400/40 bg-teal-500/15 p-3">
                  <div className="text-[11px] text-teal-200">Simulated Risk</div>
                  <div className="text-xl font-bold text-teal-300">{result.simulated.avg_delay_risk_pct}%</div>
                  <div className="text-[11px] text-teal-200">{result.simulated.avg_clearance_minutes} min</div>
                </div>
              </div>
              <div className="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold">
                Projected Impact:{" "}
                <span className="text-teal-300">
                  {result.delta.delay_risk_change_pct > 0 ? `+${result.delta.delay_risk_change_pct}%` : `${result.delta.delay_risk_change_pct}%`} risk
                </span>{" "}
                •{" "}
                <span className="text-emerald-300">
                  {result.delta.minutes_saved >= 0
                    ? `${result.delta.minutes_saved}m saved per case`
                    : `${Math.abs(result.delta.minutes_saved)}m added`}
                </span>
              </div>
            </motion.div>
          ) : (
            <div className="text-center text-sm text-slate-300">
              Adjust operational sliders on the left and click <strong className="text-teal-300">Run ML Simulation</strong> to project impact with live XGBoost inference.
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
