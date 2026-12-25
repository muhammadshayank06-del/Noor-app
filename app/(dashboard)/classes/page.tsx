"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
  academic_year: string;
  institution_id?: string | null;
};

type InstitutionOption = {
  id: string;
  name: string;
  code: string | null;
};

type AuthContext = {
  role: "platform_owner" | "admin";
  institutionId: string | null;
};

const ZAMORA_CLASSES_CSS = `
  .zamora-classes-page {
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
    padding: 24px 16px 56px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-classes-page *,
  .zamora-classes-page *::before,
  .zamora-classes-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-classes-page {
      padding: 32px 24px 68px;
    }
  }

  /* Hero Banner */
  .zc-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 24px 22px;
    margin-bottom: 20px;
    border: 1px solid #dfc99f;
    border-radius: 18px;
    background:
      radial-gradient(ellipse at 90% 10%, #f1dfbb 0%, transparent 42%),
      radial-gradient(ellipse at 10% 100%, #e9e7f3 0%, transparent 45%),
      linear-gradient(120deg, #fffdf7 0%, #f7f0e3 55%, #f4edf0 100%);
    box-shadow: 0 10px 28px rgba(128, 107, 66, 0.08), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zc-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 34px;
    }
  }

  .zc-badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 11px;
    margin-bottom: 10px;
    border: 1px solid #ddc99f;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.85);
    color: #92713f;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zc-badge-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c5a05d;
  }

  .zc-title {
    margin: 0;
    color: #454258;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  @media (min-width: 640px) {
    .zc-title {
      font-size: 28px;
    }
  }

  .zc-subtitle {
    margin: 6px 0 0;
    max-width: 580px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.55;
  }

  /* Tenant Context Bar */
  .zc-tenant-bar {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px 18px;
    margin-bottom: 18px;
    border: 1px solid #e3d5ba;
    border-radius: 14px;
    background: #fffdf7;
  }

  @media (min-width: 640px) {
    .zc-tenant-bar {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .zc-tenant-label {
    font-size: 12px;
    font-weight: 800;
    color: #6b4f26;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zc-tenant-select {
    min-height: 40px;
    padding: 8px 12px;
    border: 1px solid #d9c6a3;
    border-radius: 10px;
    background: #ffffff;
    color: #30344b;
    font-size: 13.5px;
    font-weight: 600;
    outline: none;
  }

  /* KPI Summary Cards */
  .zc-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 18px;
  }

  @media (min-width: 640px) {
    .zc-stats-grid {
      gap: 16px;
    }
  }

  .zc-stat-card {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 16px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zc-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 16px;
    right: 16px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zc-stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .zc-stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .zc-stat-label {
    margin: 0;
    color: #85899b;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zc-stat-value {
    margin: 6px 0 0;
    color: #3d3a4f;
    font-size: 22px;
    font-weight: 800;
    line-height: 1.15;
  }

  @media (min-width: 640px) {
    .zc-stat-value {
      font-size: 25px;
    }
  }

  .zc-stat-icon {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 12px;
  }

  .zc-stat-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zc-stat-icon.green {
    background: #dff0e7;
    color: #32866a;
  }

  /* Panels */
  .zc-panel {
    padding: 20px;
    margin-bottom: 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  @media (min-width: 640px) {
    .zc-panel {
      padding: 24px;
    }
  }

  .zc-panel-header {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  @media (min-width: 640px) {
    .zc-panel-header {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .zc-mode-toggle {
    display: inline-flex;
    padding: 4px;
    border: 1px solid #e3d8c5;
    border-radius: 12px;
    background: #f6efe2;
    gap: 4px;
    width: fit-content;
  }

  .zc-mode-btn {
    padding: 7px 14px;
    border: 0;
    border-radius: 9px;
    background: transparent;
    color: #6b5f4b;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
  }

  .zc-mode-btn.active {
    background: #ffffff;
    color: #454258;
    box-shadow: 0 2px 6px rgba(89, 72, 39, 0.12);
  }

  .zc-panel-title {
    margin: 0;
    color: #454258;
    font-size: 17px;
    font-weight: 800;
  }

  .zc-panel-subtitle {
    margin: 5px 0 0;
    color: #85899b;
    font-size: 13px;
    line-height: 1.5;
  }

  /* Form Elements */
  .zc-form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    margin-top: 18px;
  }

  @media (min-width: 768px) {
    .zc-form-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zc-bulk-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    margin-top: 18px;
  }

  @media (min-width: 768px) {
    .zc-bulk-grid {
      grid-template-columns: 2fr 1fr;
      gap: 16px;
    }
  }

  .zc-label {
    display: block;
    margin-bottom: 7px;
    color: #5c576b;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zc-hint {
    margin: 6px 0 0;
    color: #85899b;
    font-size: 12px;
    line-height: 1.45;
  }

  .zc-input {
    width: 100%;
    min-width: 0;
    min-height: 44px;
    padding: 10px 14px;
    border: 1px solid #e3d8c5;
    border-radius: 12px;
    background: #ffffff;
    color: #30344b;
    font-family: inherit;
    font-size: 14px;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zc-textarea {
    min-height: 150px;
    resize: vertical;
    line-height: 1.5;
  }

  .zc-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zc-form-actions {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 16px;
  }

  @media (min-width: 640px) {
    .zc-form-actions {
      flex-direction: row;
      align-items: center;
    }
  }

  .zc-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 46px;
    padding: 0 22px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(167, 134, 75, 0.25);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }

  @media (min-width: 640px) {
    .zc-btn-primary {
      width: auto;
      min-width: 180px;
    }
  }

  .zc-btn-primary:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(167, 134, 75, 0.35);
  }

  .zc-btn-primary:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zc-btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 46px;
    padding: 0 18px;
    border: 1px solid #e1d5c0;
    border-radius: 12px;
    background: #ffffff;
    color: #5c5569;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    transition: border-color 0.18s ease, background 0.18s ease;
  }

  @media (min-width: 640px) {
    .zc-btn-secondary {
      width: auto;
    }
  }

  .zc-btn-secondary:hover:not(:disabled) {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zc-notice {
    margin-top: 14px;
    padding: 12px 15px;
    border: 1px solid #dfc99f;
    border-radius: 12px;
    background: #fdf8ee;
    color: #6b4f26;
    font-size: 13px;
    font-weight: 600;
  }

  /* Table & Mobile Cards */
  .zc-list-card {
    overflow: hidden;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: #fffefa;
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zc-list-head {
    padding: 20px;
    border-bottom: 1px solid #ebe2d2;
    background: linear-gradient(120deg, #fffdf8, #f8f2e6);
  }

  .zc-desktop-table-wrap {
    display: none;
  }

  .zc-mobile-list {
    display: flex;
    flex-direction: column;
  }

  @media (min-width: 680px) {
    .zc-desktop-table-wrap {
      display: block;
      overflow-x: auto;
    }

    .zc-mobile-list {
      display: none;
    }
  }

  .zc-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }

  .zc-table th {
    padding: 14px 20px;
    border-bottom: 1px solid #ebe2d2;
    background: #faf5eb;
    color: #8b734b;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.7px;
    text-transform: uppercase;
  }

  .zc-table td {
    padding: 15px 20px;
    border-bottom: 1px solid #f2ece0;
    color: #3d3a4f;
    font-size: 14px;
    vertical-align: middle;
  }

  .zc-table tr:last-child td {
    border-bottom: 0;
  }

  .zc-table tr:hover td {
    background: #fffcf5;
  }

  /* Mobile Class Card Item */
  .zc-mobile-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 18px;
    border-bottom: 1px solid #f2ece0;
  }

  .zc-mobile-item:last-child {
    border-bottom: 0;
  }

  .zc-class-title {
    margin: 0;
    color: #3d3a4f;
    font-size: 15px;
    font-weight: 800;
  }

  .zc-class-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 5px;
    color: #85899b;
    font-size: 12.5px;
  }

  .zc-section-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border: 1px solid #e2d3b5;
    border-radius: 999px;
    background: #faf2e1;
    color: #806131;
    font-size: 11px;
    font-weight: 700;
  }

  .zc-actions-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .zc-btn-edit {
    padding: 7px 13px;
    border: 1px solid #d5dff2;
    border-radius: 9px;
    background: #eff5ff;
    color: #2659a8;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .zc-btn-edit:hover:not(:disabled) {
    background: #e1ecff;
  }

  .zc-btn-delete {
    padding: 7px 13px;
    border: 1px solid #f4c7cb;
    border-radius: 9px;
    background: #fff1f2;
    color: #b42318;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .zc-btn-delete:hover:not(:disabled) {
    background: #ffe4e6;
  }

  .zc-btn-edit:disabled,
  .zc-btn-delete:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zc-empty-msg {
    padding: 24px 20px;
    margin: 0;
    color: #85899b;
    font-size: 13.5px;
  }
`;

export default function ClassesPage() {
  const router = useRouter();

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>("");
  const [userRole, setUserRole] = useState<"platform_owner" | "admin" | null>(null);

  const [mode, setMode] = useState<"single" | "bulk">("single");
  const [name, setName] = useState("");
  const [section, setSection] = useState("");
  const [bulkInput, setBulkInput] = useState("");
  const [academicYear, setAcademicYear] = useState("2026-2027");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function verifyAdmin(): Promise<AuthContext | null> {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      return null;
    }

    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError || !userData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, institution_id")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    const role = profile.role as "platform_owner" | "admin";
    setUserRole(role);
    setAuthorized(true);

    return {
      role,
      institutionId: profile.institution_id ?? null,
    };
  }

  async function fetchClassesForInstitution(targetInstitutionId: string) {
    if (!supabase) return;

    if (!targetInstitutionId) {
      setClasses([]);
      return;
    }

    const { data, error } = await supabase
      .from("classes")
      .select("id, name, section, academic_year, institution_id")
      .eq("institution_id", targetInstitutionId)
      .order("name", { ascending: true });

    if (error) {
      setNotice(error.message);
    } else {
      setClasses(data || []);
    }
  }

  async function initializePage() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return;
    }

    const auth = await verifyAdmin();

    if (!auth) {
      setLoading(false);
      return;
    }

    if (auth.role === "admin") {
      if (!auth.institutionId) {
        setNotice(
          "Your admin account is not linked to an institution. Please contact the Platform Owner."
        );
        setLoading(false);
        return;
      }

      setSelectedInstitutionId(auth.institutionId);
      await fetchClassesForInstitution(auth.institutionId);
      setLoading(false);
      return;
    }

    // Platform Owner: load available institutions so they can manage any campus
    const { data: instList, error: instError } = await supabase
      .from("institutions")
      .select("id, name, code")
      .order("name", { ascending: true });

    if (instError) {
      setNotice(instError.message);
      setLoading(false);
      return;
    }

    const available = instList || [];
    setInstitutions(available);

    const defaultInstId = available[0]?.id || "";
    setSelectedInstitutionId(defaultInstId);

    if (defaultInstId) {
      await fetchClassesForInstitution(defaultInstId);
    } else {
      setNotice(
        "No institutions found yet. Create an institution in the Platform Owner Console first."
      );
    }

    setLoading(false);
  }

  useEffect(() => {
    initializePage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleInstitutionSwitch(newInstitutionId: string) {
    setSelectedInstitutionId(newInstitutionId);
    setEditingId(null);
    setName("");
    setSection("");
    setBulkInput("");
    setNotice("");
    setLoading(true);
    await fetchClassesForInstitution(newInstitutionId);
    setLoading(false);
  }

  function startEditing(schoolClass: SchoolClass) {
    setMode("single");
    setEditingId(schoolClass.id);
    setName(schoolClass.name);
    setSection(schoolClass.section || "");
    setAcademicYear(schoolClass.academic_year);
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEditing() {
    setEditingId(null);
    setName("");
    setSection("");
    setAcademicYear("2026-2027");
    setNotice("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !name.trim() || !academicYear.trim()) {
      setNotice("Please enter the class name and academic year.");
      return;
    }

    setSaving(true);
    setNotice("");

    const auth = await verifyAdmin();

    if (!auth) {
      setSaving(false);
      return;
    }

    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;

    if (!activeInstitutionId) {
      setNotice("Please select an institution before saving a class.");
      setSaving(false);
      return;
    }

    const classData = {
      name: name.trim(),
      section: section.trim() || null,
      academic_year: academicYear.trim(),
      institution_id: activeInstitutionId,
    };

    const result = editingId
      ? await supabase
          .from("classes")
          .update(classData)
          .eq("id", editingId)
          .eq("institution_id", activeInstitutionId)
      : await supabase.from("classes").insert(classData);

    if (result.error) {
      setNotice(result.error.message);
    } else {
      setNotice(
        editingId ? "Class updated successfully." : "Class added successfully."
      );

      setEditingId(null);
      setName("");
      setSection("");
      setAcademicYear("2026-2027");

      await fetchClassesForInstitution(activeInstitutionId);
    }

    setSaving(false);
  }

  async function handleBulkSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !academicYear.trim()) {
      setNotice("Please enter the academic year.");
      return;
    }

    const sb = supabase;
    const rawLines = bulkInput
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (rawLines.length === 0) {
      setNotice("Please enter at least one class name (one per line).");
      return;
    }

    setSaving(true);
    setNotice("");

    const auth = await verifyAdmin();
    if (!auth) {
      setSaving(false);
      return;
    }

    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;

    if (!activeInstitutionId) {
      setNotice("Please select an institution before adding classes.");
      setSaving(false);
      return;
    }

    const year = academicYear.trim();
    const existingKeys = new Set(
      classes.map(
        (c) =>
          `${c.name.trim().toLowerCase()}|${(c.section || "").trim().toLowerCase()}|${c.academic_year.trim().toLowerCase()}`
      )
    );

    const newRows: Array<{
      name: string;
      section: string | null;
      academic_year: string;
      institution_id: string;
    }> = [];
    let skipped = 0;

    for (const line of rawLines) {
      // Supports "Class 9", "Class 9 - A", or "Class 9, B"
      const parts = line.split(/\s*[-,|]\s*/).filter(Boolean);
      const className = (parts[0] || "").trim();
      const classSection = parts.length > 1 ? parts.slice(1).join(" ").trim() : null;

      if (!className) continue;

      const key = `${className.toLowerCase()}|${(classSection || "").toLowerCase()}|${year.toLowerCase()}`;
      if (existingKeys.has(key)) {
        skipped++;
        continue;
      }

      existingKeys.add(key);
      newRows.push({
        name: className,
        section: classSection,
        academic_year: year,
        institution_id: activeInstitutionId,
      });
    }

    if (newRows.length === 0) {
      setNotice(
        `All ${skipped} class(es) already exist for ${year}—nothing new to add.`
      );
      setSaving(false);
      return;
    }

    const { error } = await sb.from("classes").insert(newRows);

    if (error) {
      setNotice(error.message);
    } else {
      setNotice(
        `Successfully created ${newRows.length} class(es)!${
          skipped > 0 ? ` (${skipped} duplicate(s) skipped)` : ""
        }`
      );
      setBulkInput("");
      await fetchClassesForInstitution(activeInstitutionId);
    }

    setSaving(false);
  }

  async function deleteClass(schoolClass: SchoolClass) {
    if (!supabase) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete ${schoolClass.name}${
        schoolClass.section ? ` - ${schoolClass.section}` : ""
      }?`
    );

    if (!confirmed) return;

    setDeletingId(schoolClass.id);
    setNotice("");

    const auth = await verifyAdmin();

    if (!auth) {
      setDeletingId(null);
      return;
    }

    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;

    if (!activeInstitutionId) {
      setNotice("Institution context missing.");
      setDeletingId(null);
      return;
    }

    const { count: studentCount, error: studentError } = await supabase
      .from("students")
      .select("id", { count: "exact", head: true })
      .eq("class_id", schoolClass.id);

    if (studentError) {
      setNotice(studentError.message);
      setDeletingId(null);
      return;
    }

    const { count: examCount, error: examError } = await supabase
      .from("examinations")
      .select("id", { count: "exact", head: true })
      .eq("class_id", schoolClass.id);

    if (examError) {
      setNotice(examError.message);
      setDeletingId(null);
      return;
    }

    if ((studentCount || 0) > 0 || (examCount || 0) > 0) {
      setNotice(
        "This class cannot be deleted because students or examinations are linked to it."
      );
      setDeletingId(null);
      return;
    }

    const { error } = await supabase
      .from("classes")
      .delete()
      .eq("id", schoolClass.id)
      .eq("institution_id", activeInstitutionId);

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Class deleted successfully.");

      if (editingId === schoolClass.id) {
        cancelEditing();
      }

      await fetchClassesForInstitution(activeInstitutionId);
    }

    setDeletingId(null);
  }

  if (!authorized && loading) {
    return (
      <main className="zamora-classes-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_CLASSES_CSS }} />
        <section className="zc-hero">
          <div>
            <div className="zc-badge">
              <span className="zc-badge-dot" />
              ZAMORA Management
            </div>
            <h1 className="zc-title">Class Management</h1>
            <p className="zc-subtitle">Verifying administrator access...</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="zamora-classes-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_CLASSES_CSS }} />

      {/* HERO BANNER */}
      <section className="zc-hero">
        <div>
          <div className="zc-badge">
            <span className="zc-badge-dot" />
            ZAMORA Management
          </div>
          <h1 className="zc-title">Class Management</h1>
          <p className="zc-subtitle">
            Create and manage college classes, sections, and active academic
            years.
          </p>
        </div>
      </section>

      {/* PLATFORM OWNER INSTITUTION SELECTOR */}
      {userRole === "platform_owner" && institutions.length > 0 && (
        <section className="zc-tenant-bar">
          <span className="zc-tenant-label">Viewing Institution Campus</span>
          <select
            className="zc-tenant-select"
            value={selectedInstitutionId}
            onChange={(e) => handleInstitutionSwitch(e.target.value)}
          >
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name}
                {inst.code ? ` (${inst.code})` : ""}
              </option>
            ))}
          </select>
        </section>
      )}

      {/* KPI SUMMARY CARDS */}
      <section className="zc-stats-grid">
        <div className="zc-stat-card gold">
          <div>
            <p className="zc-stat-label">Total Classes</p>
            <p className="zc-stat-value">{loading ? "-" : classes.length}</p>
          </div>
          <div className="zc-stat-icon gold">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </div>
        </div>

        <div className="zc-stat-card green">
          <div>
            <p className="zc-stat-label">Academic Session</p>
            <p className="zc-stat-value">{academicYear || "2026-2027"}</p>
          </div>
          <div className="zc-stat-icon green">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
        </div>
      </section>

      {/* ADD / EDIT / BULK CREATE CLASS FORM */}
      <section className="zc-panel">
        <div className="zc-panel-header">
          <div>
            <h2 className="zc-panel-title">
              {editingId
                ? "Edit Class"
                : mode === "bulk"
                ? "Create Multiple Classes at Once"
                : "Add New Class"}
            </h2>
            <p className="zc-panel-subtitle">
              {editingId
                ? "Update the selected class name, section, or academic year."
                : mode === "bulk"
                ? "Enter one class per line. Add optional sections with a dash or comma (e.g., Class 9 - A)."
                : "Enter class details below to add a new class to the portal."}
            </p>
          </div>

          {!editingId && (
            <div className="zc-mode-toggle" role="tablist" aria-label="Class creation mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "single"}
                onClick={() => {
                  setMode("single");
                  setNotice("");
                }}
                className={`zc-mode-btn${mode === "single" ? " active" : ""}`}
              >
                Single Class
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "bulk"}
                onClick={() => {
                  setMode("bulk");
                  setNotice("");
                }}
                className={`zc-mode-btn${mode === "bulk" ? " active" : ""}`}
              >
                Multiple Classes
              </button>
            </div>
          )}
        </div>

        {mode === "single" || editingId ? (
          <form onSubmit={handleSubmit}>
            <div className="zc-form-grid">
              <div>
                <label className="zc-label">Class Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Class 12"
                  className="zc-input"
                />
              </div>

              <div>
                <label className="zc-label">Section (Optional)</label>
                <input
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="e.g. A or B"
                  className="zc-input"
                />
              </div>

              <div>
                <label className="zc-label">Academic Year</label>
                <input
                  required
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="2026-2027"
                  className="zc-input"
                />
              </div>
            </div>

            <div className="zc-form-actions">
              <button
                type="submit"
                disabled={saving || !selectedInstitutionId}
                className="zc-btn-primary"
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  aria-hidden="true"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Class"
                  : "Add Class"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={saving}
                  className="zc-btn-secondary"
                >
                  Cancel Editing
                </button>
              )}
            </div>
          </form>
        ) : (
          <form onSubmit={handleBulkSubmit}>
            <div className="zc-bulk-grid">
              <div>
                <label className="zc-label">Class Names (One Per Line)</label>
                <textarea
                  required
                  value={bulkInput}
                  onChange={(e) => setBulkInput(e.target.value)}
                  placeholder={"Nursery\nPrep\nClass 1\nClass 2\nClass 9 - A\nClass 9 - B"}
                  className="zc-input zc-textarea"
                />
                <p className="zc-hint">
                  Duplicate classes for the same academic year are automatically skipped.
                </p>
              </div>

              <div>
                <label className="zc-label">Academic Year</label>
                <input
                  required
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="2026-2027"
                  className="zc-input"
                />
              </div>
            </div>

            <div className="zc-form-actions">
              <button
                type="submit"
                disabled={saving || !selectedInstitutionId}
                className="zc-btn-primary"
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  aria-hidden="true"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                {saving ? "Creating Classes..." : "Create All Classes"}
              </button>

              <button
                type="button"
                onClick={() => setBulkInput("")}
                disabled={saving || !bulkInput}
                className="zc-btn-secondary"
              >
                Clear List
              </button>
            </div>
          </form>
        )}

        {notice && (
          <div role="status" className="zc-notice">
            {notice}
          </div>
        )}
      </section>

      {/* EXISTING CLASSES LIST */}
      <section className="zc-list-card">
        <div className="zc-list-head">
          <h2 className="zc-panel-title">Existing Classes</h2>
          <p className="zc-panel-subtitle">
            All active classes and sections currently registered in this
            institution.
          </p>
        </div>

        {loading ? (
          <p className="zc-empty-msg">Loading classes...</p>
        ) : classes.length === 0 ? (
          <p className="zc-empty-msg">No classes found for this institution.</p>
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="zc-desktop-table-wrap">
              <table className="zc-table">
                <thead>
                  <tr>
                    <th>Class Name</th>
                    <th>Section</th>
                    <th>Academic Year</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {classes.map((schoolClass) => (
                    <tr key={schoolClass.id}>
                      <td style={{ fontWeight: 700 }}>{schoolClass.name}</td>
                      <td>
                        {schoolClass.section ? (
                          <span className="zc-section-pill">
                            Section {schoolClass.section}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>{schoolClass.academic_year}</td>
                      <td>
                        <div className="zc-actions-row">
                          <button
                            type="button"
                            onClick={() => startEditing(schoolClass)}
                            disabled={!!deletingId}
                            className="zc-btn-edit"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteClass(schoolClass)}
                            disabled={deletingId === schoolClass.id}
                            className="zc-btn-delete"
                          >
                            {deletingId === schoolClass.id
                              ? "Deleting..."
                              : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS (NO HORIZONTAL OVERFLOW) */}
            <div className="zc-mobile-list">
              {classes.map((schoolClass) => (
                <div key={schoolClass.id} className="zc-mobile-item">
                  <div>
                    <p className="zc-class-title">{schoolClass.name}</p>
                    <div className="zc-class-meta">
                      {schoolClass.section && (
                        <span className="zc-section-pill">
                          Section {schoolClass.section}
                        </span>
                      )}
                      <span>{schoolClass.academic_year}</span>
                    </div>
                  </div>

                  <div className="zc-actions-row">
                    <button
                      type="button"
                      onClick={() => startEditing(schoolClass)}
                      disabled={!!deletingId}
                      className="zc-btn-edit"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteClass(schoolClass)}
                      disabled={deletingId === schoolClass.id}
                      className="zc-btn-delete"
                    >
                      {deletingId === schoolClass.id ? "..." : "Delete"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
