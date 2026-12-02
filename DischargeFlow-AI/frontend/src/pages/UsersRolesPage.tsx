import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { authApi, hospitalApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { Button, Card, CardHeader, EmptyState, LoadingState, Modal, PageHeader, SearchInput, StatusBadge } from "@/components/ui/Primitives";
import { Glass3DHero, MotionFadeIn, Tilt3DCard } from "@/components/ui/MotionPrimitives";
import { matchesSearchQuery } from "@/utils/format";

export function UsersRolesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [roleId, setRoleId] = useState("");
  const [deptId, setDeptId] = useState("");
  const [password, setPassword] = useState("DischargeFlow#2026");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: users, isLoading } = useQuery({ queryKey: ["users"], queryFn: () => authApi.users({ page_size: "100" }) });
  const { data: roles } = useQuery({ queryKey: ["roles"], queryFn: authApi.roles });
  const { data: depts } = useQuery({ queryKey: ["departments"], queryFn: () => hospitalApi.departments({ page_size: "50" }) });

  const filteredUsers = useMemo(
    () =>
      (users?.results || []).filter(
        (u) =>
          (!roleFilter || u.role_name === roleFilter) &&
          matchesSearchQuery(search, [u.full_name, u.email, u.role_display, u.department_name])
      ),
    [users, roleFilter, search]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await authApi.createUser({
        email,
        first_name: firstName,
        last_name: lastName,
        role: roleId,
        department: deptId || null,
        password,
      });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setOpen(false);
      setEmail("");
      setFirstName("");
      setLastName("");
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (id: string, current: boolean) => {
    await authApi.updateUser(id, { is_active: !current });
    queryClient.invalidateQueries({ queryKey: ["users"] });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="User & Role-Based Access Control"
        description="Manage clinical & administrative staff accounts and enforce RBAC across hospital departments."
        actions={
          <Button onClick={() => { setError(null); setOpen(true); }}>
            <UserPlus className="h-4 w-4" />
            Add Staff User
          </Button>
        }
      />

      <Glass3DHero
        imageSrc="/images/dept-command-3d.jpg"
        imageAlt="Hospital RBAC Security Console"
        badge="Zero-Trust Clinical RBAC"
        title="Hospital Staff Provisioning & Role Matrix"
        description="Enforce least-privilege permissions across Physicians, Billing, Pharmacy, Nursing, Transport, Auditors, and Admins."
        metrics={[
          { label: "Total Users", value: users?.results.length ?? 0 },
          { label: "Active Staff", value: (users?.results || []).filter((u) => u.is_active).length, accent: "text-emerald-300" },
          { label: "RBAC Roles", value: roles?.length ?? 8, accent: "text-teal-300" },
          { label: "JWT Auth", value: "Scoped", accent: "text-sky-300" },
        ]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {(roles || []).map((r, idx) => (
          <MotionFadeIn key={r.id} delay={idx * 0.03}>
            <Tilt3DCard className="p-4">
              <div className="text-xs font-bold text-teal-700">{r.name}</div>
              <div className="mt-0.5 text-sm font-semibold text-navy-900">{r.display_name}</div>
              <div className="mt-1 text-xs text-slate-500">{r.description}</div>
            </Tilt3DCard>
          </MotionFadeIn>
        ))}
      </div>

      <Card>
        <CardHeader
          title="Hospital Staff Directory"
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Filter staff, email, dept..."
                className="w-56"
              />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-navy-900"
              >
                <option value="">All Roles</option>
                {(roles || []).map((r) => (
                  <option key={r.id} value={r.name}>{r.display_name}</option>
                ))}
              </select>
            </div>
          }
        />
        {isLoading ? (
          <LoadingState />
        ) : !filteredUsers.length ? (
          <div className="p-6"><EmptyState title="No staff accounts match the active filters" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3 font-medium text-navy-900">{u.full_name}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{u.email}</td>
                    <td className="px-4 py-3"><StatusBadge status="ADMITTED" label={u.role_display} /></td>
                    <td className="px-4 py-3 text-xs text-slate-600">{u.department_name || "—"}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.is_active ? "AVAILABLE" : "MAINTENANCE"} label={u.is_active ? "Active" : "Disabled"} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => toggleActive(u.id, u.is_active)}>
                        {u.is_active ? "Disable" : "Enable"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Provision Staff User">
        <form onSubmit={handleCreate} className="space-y-4">
          {error && <div className="rounded bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">First Name *</label>
              <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Last Name *</label>
              <input required value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Email *</label>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Role *</label>
              <select required value={roleId} onChange={(e) => setRoleId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="">Select role...</option>
                {(roles || []).map((r) => (
                  <option key={r.id} value={r.id}>{r.display_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Department</label>
              <select value={deptId} onChange={(e) => setDeptId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="">None</option>
                {(depts?.results || []).map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Initial Password *</label>
            <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Create Account</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
