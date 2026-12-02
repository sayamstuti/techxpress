import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Search, UserPlus, Eye } from "lucide-react";
import { patientApi } from "@/services/endpoints";
import { Button, Card, EmptyState, LoadingState, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { AnimatedFilterTabs, Glass3DHero } from "@/components/ui/MotionPrimitives";
import { formatDate } from "@/utils/format";

export function PatientsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [gender, setGender] = useState("");
  const [admissionTab, setAdmissionTab] = useState("ALL");

  const { data, isLoading } = useQuery({
    queryKey: ["patients", search, gender],
    queryFn: () =>
      patientApi.list({
        ...(search ? { search } : {}),
        ...(gender ? { gender } : {}),
      }),
  });

  const allPatients = data?.results || [];
  const filteredPatients = useMemo(() => {
    if (admissionTab === "ADMITTED") return allPatients.filter((p) => Boolean(p.active_admission_id));
    if (admissionTab === "OUTPATIENT") return allPatients.filter((p) => !p.active_admission_id);
    return allPatients;
  }, [allPatients, admissionTab]);

  const inpatientCount = allPatients.filter((p) => Boolean(p.active_admission_id)).length;
  const outpatientCount = allPatients.length - inpatientCount;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patient Directory"
        description="Manage registered patients, medical record numbers, and active admissions."
        actions={
          <Button onClick={() => navigate("/patients/register")}>
            <UserPlus className="h-4 w-4" />
            Register Patient
          </Button>
        }
      />

      <Glass3DHero
        imageSrc="/images/surgical-suite-3d.jpg"
        imageAlt="Clinical Registry Command Suite"
        badge="Hospital EHR Master Index"
        title="Clinical Patient Registry & Episode Lookup"
        description="Inspect demographic profiles, insurance pre-authorization coverage, blood types, and live inpatient status."
        metrics={[
          { label: "Total Records", value: allPatients.length },
          { label: "Inpatients", value: inpatientCount, accent: "text-teal-300" },
          { label: "Insured", value: allPatients.filter((p) => Boolean(p.insurance_provider)).length, accent: "text-sky-300" },
          { label: "Outpatients", value: outpatientCount, accent: "text-emerald-300" },
        ]}
      />

      <AnimatedFilterTabs
        layoutId="patients-admission-filter"
        active={admissionTab}
        onChange={setAdmissionTab}
        tabs={[
          { id: "ALL", label: "All Patients", count: allPatients.length },
          { id: "ADMITTED", label: "Active Inpatients", count: inpatientCount },
          { id: "OUTPATIENT", label: "Outpatient / Discharged", count: outpatientCount },
        ]}
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by MRN, name, phone, or insurance..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
          >
            <option value="">All Genders</option>
            <option value="M">Male</option>
            <option value="F">Female</option>
            <option value="O">Other</option>
          </select>
        </div>
      </Card>

      <Card>
        {isLoading ? (
          <LoadingState />
        ) : !filteredPatients.length ? (
          <div className="p-6">
            <EmptyState
              title="No patients found"
              description="Try adjusting your search query or register a new patient."
              action={
                <Button onClick={() => navigate("/patients/register")}>Register Patient</Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">MRN</th>
                  <th className="px-4 py-3">Patient Name</th>
                  <th className="px-4 py-3">DOB / Gender</th>
                  <th className="px-4 py-3">Blood Group</th>
                  <th className="px-4 py-3">Insurance</th>
                  <th className="px-4 py-3">Admission Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPatients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-navy-800">{p.mrn}</td>
                    <td className="px-4 py-3 font-medium text-navy-900">{p.full_name}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(p.date_of_birth)} ({p.gender})
                    </td>
                    <td className="px-4 py-3">{p.blood_group || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{p.insurance_provider || "Self-Pay"}</td>
                    <td className="px-4 py-3">
                      {p.active_admission_id ? (
                        <StatusBadge status="ADMITTED" label="Active Inpatient" />
                      ) : (
                        <StatusBadge status="LOW" label="Outpatient / Discharged" />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/patients/${p.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-navy-800 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5 text-teal-600" />
                        Profile
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
