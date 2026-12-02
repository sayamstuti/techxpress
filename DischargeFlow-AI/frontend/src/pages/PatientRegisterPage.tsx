import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { patientApi } from "@/services/endpoints";
import { getApiErrorMessage } from "@/services/api";
import { Button, Card, CardHeader, PageHeader } from "@/components/ui/Primitives";
import { Glass3DHero } from "@/components/ui/MotionPrimitives";

const schema = z.object({
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  date_of_birth: z.string().min(1, "Date of birth is required"),
  gender: z.enum(["M", "F", "O"]),
  blood_group: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").or(z.literal("")).optional(),
  address: z.string().optional(),
  emergency_contact_name: z.string().optional(),
  emergency_contact_phone: z.string().optional(),
  insurance_provider: z.string().optional(),
  insurance_policy_number: z.string().optional(),
  allergies: z.string().optional(),
  chronic_conditions: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export function PatientRegisterPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { gender: "M", blood_group: "O+" },
  });

  const onSubmit = async (values: FormValues) => {
    setError(null);
    try {
      const created = await patientApi.create(values);
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      navigate(`/patients/${created.id}`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Register New Patient"
        description="Create a synthetic or clinical patient chart with automated MRN generation."
        actions={
          <Button variant="outline" onClick={() => navigate("/patients")}>
            <ArrowLeft className="h-4 w-4" />
            Back to Patients
          </Button>
        }
      />

      <Glass3DHero
        imageSrc="/images/surgical-suite-3d.jpg"
        imageAlt="Automated Patient Intake"
        badge="Hospital EHR Onboarding"
        title="Rapid Clinical Intake & Auto-MRN Assignment"
        description="Capture verified demographics, allergies, chronic conditions, and payer insurance prior to inpatient bed placement."
      />

      <Card className="max-w-4xl">
        <CardHeader title="Patient Demographics & Clinical Profile" />
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 p-6">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">First Name *</label>
              <input {...register("first_name")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {errors.first_name && <p className="mt-1 text-xs text-rose-600">{errors.first_name.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Last Name *</label>
              <input {...register("last_name")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {errors.last_name && <p className="mt-1 text-xs text-rose-600">{errors.last_name.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Date of Birth *</label>
              <input type="date" {...register("date_of_birth")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {errors.date_of_birth && <p className="mt-1 text-xs text-rose-600">{errors.date_of_birth.message}</p>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Gender *</label>
                <select {...register("gender")} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="M">Male</option>
                  <option value="F">Female</option>
                  <option value="O">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Blood Group</label>
                <select {...register("blood_group")} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="">Unknown</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Phone</label>
              <input {...register("phone")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
              <input type="email" {...register("email")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Insurance Provider</label>
              <input {...register("insurance_provider")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Policy Number</label>
              <input {...register("insurance_policy_number")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Emergency Contact Name</label>
              <input {...register("emergency_contact_name")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Emergency Contact Phone</label>
              <input {...register("emergency_contact_phone")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Address</label>
            <input {...register("address")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Allergies</label>
              <textarea rows={2} {...register("allergies")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Chronic Conditions</label>
              <textarea rows={2} {...register("chronic_conditions")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => navigate("/patients")}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Save Patient Record
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
