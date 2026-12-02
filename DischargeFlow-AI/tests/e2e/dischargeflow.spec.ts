import { test, expect } from "@playwright/test";

test.describe("DischargeFlow AI End-to-End Journeys", () => {
  test("staff self-registration, dashboard 3D pipeline, command palette, patient & discharge workflow, and logout", async ({
    page,
  }) => {
    const serverErrors: string[] = [];
    page.on("response", (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
    });
    const uniqueEmail = `e2e.doc.${Date.now()}@metrogeneral.org`;

    // 0. Check public 3D Landing Showcase (/welcome) -> Launch Workspace -> /login
    await page.goto("/welcome");
    await expect(page.getByText(/Zero Discharge Bottlenecks/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Complete 3D Architectural Digital Twin Showcase/i)).toBeVisible();
    await page.getByRole("button", { name: "Launch Workspace" }).click();
    await expect(page.getByText("Welcome back")).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: "Register" }).first().click();
    await expect(page.getByText("Create Staff Account")).toBeVisible();

    await page.locator('input[name="first_name"]').fill("Elena");
    await page.locator('input[name="last_name"]').fill("Vance");
    await page.locator('input[name="email"]').fill(uniqueEmail);
    await page.locator('input[name="password"]').fill("ClinicalPass#2026");
    await page.locator('input[name="confirm_password"]').fill("ClinicalPass#2026");
    await page.getByRole("button", { name: "Register & Enter Command Center" }).click();

    // 2. Dashboard loads with 3D pipeline & KPIs
    await expect(page.getByText("Hospital Discharge Command Center")).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Automated Multi-Department Discharge Orchestration")).toBeVisible();
    await expect(page.getByText("Total Admitted")).toBeVisible();

    // 3. Test Command Palette (Ctrl+K)
    await page.keyboard.press("Control+k");
    await expect(page.getByPlaceholder(/Jump to module/i)).toBeVisible();
    await page.getByPlaceholder(/Jump to module/i).fill("Patients");
    await page.getByRole("button", { name: "Patients", exact: true }).click();
    await expect(page.getByText("Patient Directory")).toBeVisible();

    // 4. Search seeded patient
    await page.getByPlaceholder(/Search by MRN/i).fill("MRN-10001");
    await expect(page.getByText("James Miller")).toBeVisible();

    // 5. Register a new patient via header button
    await page.getByRole("button", { name: "Register Patient" }).first().click();
    await expect(page.getByText("Register New Patient")).toBeVisible();
    await page.locator('input[name="first_name"]').fill("Playwright");
    await page.locator('input[name="last_name"]').fill("Verified");
    await page.locator('input[name="date_of_birth"]').fill("1984-07-19");
    await page.getByRole("button", { name: "Save Patient Record" }).click();
    await expect(page.getByRole("heading", { name: "Playwright Verified", exact: true })).toBeVisible({ timeout: 10000 });

    // 6. Discharge Queue -> Tracker -> Run AI Risk Score
    await page.getByRole("link", { name: "Discharge Queue" }).click();
    await expect(page.getByText("Discharge Management Queue")).toBeVisible();
    await page.getByRole("button", { name: "Open Tracker" }).first().click();
    await expect(page.getByText("Step 1: Medical Ready")).toBeVisible();
    await expect(page.getByText(/Live Workflow Chronology/i)).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: "Run AI Risk Score" }).click();
    await expect(page.getByText("Top SHAP Feature Drivers")).toBeVisible({ timeout: 15000 });

    // 7. Navigate to AI Bottlenecks, Beds, Notifications, Reports
    await page.getByRole("link", { name: "AI Bottlenecks" }).click();
    await expect(page.getByText("Explainable Bottleneck Intelligence")).toBeVisible({ timeout: 20000 });
    await page.getByRole("button", { name: "Run Batch AI Triage" }).click();
    await expect(page.getByText("Live AI Priority Triage Sweep")).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("AI Operational Recommendations")).toBeVisible();
    await expect(page.getByText("Department Bottleneck Ranking")).toBeVisible();
    await expect(page.getByText("Estimated vs Actual Discharge Completion Times")).toBeVisible();
    await expect(page.getByText("Registered ML Models & Time-Split Evaluation")).toBeVisible();
    await expect(page.getByText("PM4Py 3D Process Discovery")).toBeVisible();
    await page.getByRole("button", { name: "Run ML Simulation" }).click();
    await expect(page.getByText("Projected Impact:")).toBeVisible({ timeout: 10000 });

    await page.getByRole("link", { name: "Bed Management" }).click();
    await expect(page.getByText("Select a Hospital Ward Deck")).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: /Cardiac Step-Down/i }).click();
    await expect(page.getByRole("button", { name: "All Wards" })).toBeVisible();
    await expect(page.getByPlaceholder(/Search bed #/i)).toBeVisible();
    await page.getByRole("button", { name: /CSD-01/i }).click();
    await expect(page.getByText("3D Smart Bed Suite — CSD-01")).toBeVisible();
    await expect(page.getByRole("button", { name: /Telemetry HUD/i })).toBeVisible();
    await expect(page.getByText(/Parallel Department Clearances|Active Inpatient Encounter/i).first()).toBeVisible();
    await page.getByRole("button", { name: "Close modal" }).click();

    await page.getByRole("link", { name: "Notifications" }).click();
    await expect(page.getByText("Notifications & SLA Alerts")).toBeVisible();

    await page.getByRole("link", { name: "Reports & Exports" }).click();
    await expect(page.getByText("Reports & Operational Analytics")).toBeVisible();
    await expect(page.getByText("Clearance Staff Velocity Leaderboard")).toBeVisible();
    await expect(page.getByText("Discharge Rush-Hour Wave (2h Windows)")).toBeVisible();

    // 8. Logout
    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page.getByText("Welcome back")).toBeVisible();
    expect(serverErrors).toEqual([]);
  });

  test("demo login, all 20 admin/department modules, and responsive mobile layout check", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/login");
    await expect(page.getByText("Welcome back")).toBeVisible();
    await page.getByRole("button", { name: "Hospital Admin" }).click();
    await page.locator("form").getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByText("Hospital Discharge Command Center")).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: /Department Workload Matrix/i })).toBeVisible();
    await expect(page.getByText(/AI Engine Ready/i)).toBeVisible();

    // Open Live Shift Handoff Briefing 3D glass modal
    await page.getByRole("button", { name: /Shift Handoff Briefing/i }).click();
    await expect(page.getByText("Live Shift Handoff & Operational Briefing")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("Shift Operational Readiness Index")).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();

    // Visit remaining operational & admin pages to confirm zero runtime errors and real data loading
    const navChecks: Array<[string, RegExp]> = [
      ["Admissions", /Admission Management/i],
      ["Department Hub", /Department Clearance Dashboards/i],
      ["Billing Clearance", /Billing & Revenue Clearance/i],
      ["Pharmacy Clearance", /Pharmacy & Medication Reconciliation/i],
      ["Nursing Clearance", /Nursing Clearance/i],
      ["Transport Desk", /Patient Transport/i],
      ["Audit Logs", /Immutable Audit Trails/i],
      ["Users & Roles", /User & Role-Based Access Control/i],
      ["System Settings", /Hospital & System Settings/i],
    ];
    for (const [linkName, headingRegex] of navChecks) {
      await page.getByRole("link", { name: linkName }).click();
      await expect(page.getByText(headingRegex).first()).toBeVisible({ timeout: 10000 });
      if (linkName === "Department Hub") {
        await expect(page.getByText("3D Inter-Departmental SLA Command Hub")).toBeVisible();
        await expect(page.getByRole("button", { name: /Escalate to Supervisors/i })).toBeVisible();
      }
      if (linkName === "Billing Clearance") {
        await expect(page.getByText("Financial Clearance & Insurance Verification")).toBeVisible();
        await expect(page.getByPlaceholder(/Filter patient, MRN, case #, invoice/i)).toBeVisible();
      }
      if (linkName === "Pharmacy Clearance") {
        await expect(page.getByText("Medication Reconciliation & Rx Dispensing")).toBeVisible();
      }
      if (linkName === "Nursing Clearance") {
        await expect(page.getByText("Vitals Verification & Patient Education Desk")).toBeVisible();
      }
      if (linkName === "Audit Logs") {
        await expect(page.getByRole("button", { name: /Export Filtered CSV/i })).toBeVisible();
      }
      if (linkName === "Users & Roles") {
        await expect(page.getByPlaceholder(/Filter staff, email, dept/i)).toBeVisible();
      }
    }

    // Mobile responsive viewport check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByText("Hospital Discharge Command Center")).toBeVisible({ timeout: 10000 });
    expect(errors).toEqual([]);
  });
});
