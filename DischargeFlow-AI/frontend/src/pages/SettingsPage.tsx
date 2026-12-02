import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Plus, Save } from "lucide-react";
import { auditAndSettingsApi, hospitalApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { Button, Card, CardHeader, LoadingState, Modal, PageHeader } from "@/components/ui/Primitives";
import { Glass3DHero, Tilt3DCard } from "@/components/ui/MotionPrimitives";

export function SettingsPage() {
  const queryClient = useQueryClient();
  const [wardModal, setWardModal] = useState(false);
  const [wardName, setWardName] = useState("");
  const [wardCode, setWardCode] = useState("");
  const [wardType, setWardType] = useState("GENERAL");
  const [wardFloor, setWardFloor] = useState("1st Floor");
  const [editingSettingId, setEditingSettingId] = useState<string | null>(null);
  const [settingKey, setSettingKey] = useState("");
  const [settingVal, setSettingVal] = useState("{}");
  const [settingDesc, setSettingDesc] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data: settings, isLoading } = useQuery({ queryKey: ["settings"], queryFn: auditAndSettingsApi.settings });
  const { data: wards } = useQuery({ queryKey: ["wards"], queryFn: () => hospitalApi.wards({ page_size: "50" }) });

  const handleCreateWard = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await hospitalApi.createWard({
        name: wardName,
        code: wardCode,
        ward_type: wardType,
        floor: wardFloor,
      });
      queryClient.invalidateQueries({ queryKey: ["wards"] });
      setWardModal(false);
      setWardName("");
      setWardCode("");
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const resetSettingForm = () => {
    setEditingSettingId(null);
    setSettingKey("");
    setSettingVal("{}");
    setSettingDesc("");
  };

  const handleSaveSetting = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    let parsedVal: unknown;
    try {
      parsedVal = JSON.parse(settingVal);
    } catch {
      setError("Setting value must be valid JSON (e.g., {\"threshold\": 15}).");
      return;
    }
    try {
      if (editingSettingId) {
        await auditAndSettingsApi.updateSetting(editingSettingId, {
          key: settingKey,
          value: parsedVal,
          description: settingDesc,
        });
      } else {
        await auditAndSettingsApi.createSetting({
          key: settingKey,
          value: parsedVal,
          description: settingDesc,
        });
      }
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      resetSettingForm();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hospital & System Settings"
        description="Configure hospital wards, SLA automation keys, and operational parameters."
        actions={
          <Button onClick={() => setWardModal(true)}>
            <Plus className="h-4 w-4" />
            Add Hospital Ward
          </Button>
        }
      />

      <Glass3DHero
        imageSrc="/images/ward-bed-3d.jpg"
        imageAlt="Hospital Infrastructure Configuration"
        badge="Hospital Infrastructure & SLA Policy"
        title="Ward Capacity & Automation Policy Studio"
        description="Configure inpatient clinical wings, default SLA escalation thresholds, and automated notification rules."
        metrics={[
          { label: "Wards", value: wards?.results.length ?? 0 },
          { label: "Total Beds", value: (wards?.results || []).reduce((acc, w) => acc + (w.capacity || 0), 0), accent: "text-teal-300" },
          { label: "Policy Keys", value: settings?.results.length ?? 0, accent: "text-sky-300" },
          { label: "Sync Mode", value: "Live", accent: "text-emerald-300" },
        ]}
      />

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Tilt3DCard intensity={4}>
          <Card className="border-0 shadow-none">
            <CardHeader title="Configured Hospital Wards" />
            <div className="divide-y divide-slate-100">
              {(wards?.results || []).map((w) => (
                <div key={w.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div>
                    <div className="font-semibold text-navy-900">{w.name} ({w.code})</div>
                    <div className="text-xs text-slate-500">{w.ward_type} • {w.floor}</div>
                  </div>
                  <span className="text-xs font-medium text-teal-700">Capacity: {w.capacity}</span>
                </div>
              ))}
            </div>
          </Card>
        </Tilt3DCard>

        <Tilt3DCard intensity={4}>
          <Card className="border-0 shadow-none">
            <CardHeader title="Operational System Settings" />
            <div className="divide-y divide-slate-100">
              {(settings?.results || []).map((s: any) => (
                <div key={s.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-mono text-xs font-bold text-navy-900">{s.key}</div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setError(null);
                        setEditingSettingId(s.id);
                        setSettingKey(s.key);
                        setSettingVal(JSON.stringify(s.value, null, 2));
                        setSettingDesc(s.description || "");
                      }}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">{s.description}</div>
                  <pre className="mt-2 rounded bg-slate-50 p-2 text-xs text-navy-800">{JSON.stringify(s.value, null, 2)}</pre>
                </div>
              ))}
            </div>
            <form onSubmit={handleSaveSetting} className="space-y-3 border-t border-slate-100 p-5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold uppercase text-slate-500">
                  {editingSettingId ? `Editing Setting: ${settingKey}` : "Add / Register Setting"}
                </div>
                {editingSettingId && (
                  <button
                    type="button"
                    onClick={resetSettingForm}
                    className="text-xs font-medium text-slate-500 hover:text-navy-900"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
              <input required placeholder="Setting Key (e.g., escalation_minutes)" value={settingKey} onChange={(e) => setSettingKey(e.target.value)} readOnly={Boolean(editingSettingId)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm read-only:bg-slate-50" />
              <textarea required rows={3} placeholder='JSON Value (e.g., {"threshold": 15})' value={settingVal} onChange={(e) => setSettingVal(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
              <input placeholder="Description" value={settingDesc} onChange={(e) => setSettingDesc(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <Button type="submit" size="sm">
                <Save className="h-3.5 w-3.5" />
                {editingSettingId ? "Update Setting" : "Save Setting"}
              </Button>
            </form>
          </Card>
        </Tilt3DCard>
      </div>

      <Modal open={wardModal} onClose={() => setWardModal(false)} title="Create Hospital Ward">
        <form onSubmit={handleCreateWard} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Ward Name *</label>
            <input required value={wardName} onChange={(e) => setWardName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Ward Code *</label>
              <input required value={wardCode} onChange={(e) => setWardCode(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Ward Type</label>
              <select value={wardType} onChange={(e) => setWardType(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="GENERAL">General Medicine</option>
                <option value="ICU">ICU</option>
                <option value="SURGICAL">Surgical</option>
                <option value="STEP_DOWN">Step-Down</option>
                <option value="PEDIATRIC">Pediatric</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Floor</label>
            <input value={wardFloor} onChange={(e) => setWardFloor(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setWardModal(false)}>Cancel</Button>
            <Button type="submit">Create Ward</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
