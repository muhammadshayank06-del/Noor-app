"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type InstitutionOption = {
  id: string;
  name: string;
  code: string | null;
};

type Homework = {
  id: string;
  institution_id?: string | null;
  title: string;
  description: string | null;
  class_id: string | null;
  subject: string;
  due_date: string | null;
  created_at: string;
};

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
};

type Submission = {
  id: string;
  homework_id: string;
  student_id: string;
  submission_text: string | null;
  status: "submitted" | "late" | "reviewed" | "returned";
  feedback: string | null;
  marks: number | null;
};

type SubmissionDraft = {
  status: "not_submitted" | "submitted" | "late" | "reviewed" | "returned";
  submission_text: string;
  feedback: string;
  marks: string;
};

const emptyDraft: SubmissionDraft = {
  status: "not_submitted",
  submission_text: "",
  feedback: "",
  marks: "",
};

const ZAMORA_HOMEWORK_CSS = `
  .zamora-homework-page {
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
    padding: 24px 16px 64px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-homework-page *,
  .zamora-homework-page *::before,
  .zamora-homework-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-homework-page {
      padding: 32px 24px 76px;
    }
  }

  /* Hero Banner */
  .zh-hero {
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
    .zh-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 34px;
    }
  }

  .zh-badge {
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

  .zh-badge-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c5a05d;
  }

  .zh-title {
    margin: 0;
    color: #454258;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  @media (min-width: 640px) {
    .zh-title {
      font-size: 28px;
    }
  }

  .zh-subtitle {
    margin: 6px 0 0;
    max-width: 560px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.55;
  }

  /* Campus Switcher */
  .zh-campus-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 18px;
    margin-bottom: 18px;
    border: 1px solid #e3d5ba;
    border-radius: 14px;
    background: #fffdf7;
  }

  .zh-campus-label {
    font-size: 12px;
    font-weight: 800;
    color: #6b4f26;
    text-transform: uppercase;
    letter-spacing: 0.4px;
  }

  /* Notice Banner */
  .zh-notice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border: 1px solid #dfc99f;
    border-radius: 14px;
    background: #fdf8ee;
    color: #6b4f26;
    font-size: 13px;
    font-weight: 600;
  }

  .zh-notice-close {
    border: 0;
    background: transparent;
    color: #8c682b;
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
    line-height: 1;
  }

  /* KPI Summary Cards */
  .zh-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 20px;
  }

  @media (min-width: 720px) {
    .zh-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zh-stat-card {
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

  .zh-stat-card.span-mobile {
    grid-column: span 2;
  }

  @media (min-width: 720px) {
    .zh-stat-card.span-mobile {
      grid-column: span 1;
    }
  }

  .zh-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zh-stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .zh-stat-card.indigo::before {
    background: linear-gradient(90deg, #8e86b8, #584e87);
  }

  .zh-stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .zh-stat-label {
    margin: 0;
    color: #85899b;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zh-stat-value {
    margin: 6px 0 0;
    color: #3d3a4f;
    font-size: 24px;
    font-weight: 800;
    line-height: 1.1;
  }

  .zh-stat-icon {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 12px;
  }

  .zh-stat-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zh-stat-icon.indigo {
    background: #eae7f5;
    color: #5c538a;
  }

  .zh-stat-icon.green {
    background: #dff0e7;
    color: #32866a;
  }

  /* Form / Section Card */
  .zh-panel {
    padding: 20px;
    margin-bottom: 20px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  @media (min-width: 640px) {
    .zh-panel {
      padding: 24px 26px;
    }
  }

  .zh-panel-title {
    margin: 0;
    color: #454258;
    font-size: 17px;
    font-weight: 800;
  }

  .zh-panel-subtitle {
    margin: 5px 0 0;
    color: #85899b;
    font-size: 13px;
    line-height: 1.5;
  }

  .zh-form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    margin-top: 18px;
  }

  @media (min-width: 768px) {
    .zh-form-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    .zh-full-span {
      grid-column: span 2;
    }
  }

  .zh-label {
    display: block;
    margin-bottom: 7px;
    color: #5c576b;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zh-input,
  .zh-textarea,
  .zh-select {
    width: 100%;
    min-width: 0;
    padding: 11px 14px;
    border: 1px solid #e3d8c5;
    border-radius: 12px;
    background: #ffffff;
    color: #30344b;
    font-family: inherit;
    font-size: 14px;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zh-input,
  .zh-select {
    min-height: 44px;
  }

  .zh-textarea {
    resize: vertical;
    line-height: 1.55;
  }

  .zh-input:focus,
  .zh-textarea:focus,
  .zh-select:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zh-btn-primary {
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

  .zh-btn-primary:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(167, 134, 75, 0.35);
  }

  .zh-btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  /* Search & Filter Toolbar */
  .zh-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 16px;
    margin-bottom: 18px;
  }

  /* Homework Cards Grid */
  .zh-cards-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  @media (min-width: 768px) {
    .zh-cards-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zh-card {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 18px 20px;
    border: 1px solid #ebe2d2;
    border-radius: 14px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zh-card:hover {
    border-color: #d7be92;
    box-shadow: 0 6px 18px rgba(128, 107, 66, 0.07);
  }

  .zh-card-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .zh-card-title {
    margin: 0;
    color: #3d3a4f;
    font-size: 16.5px;
    font-weight: 800;
    line-height: 1.35;
  }

  .zh-subject-pill {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border: 1px solid #e4d8c3;
    border-radius: 999px;
    background: #faf4e8;
    color: #7c5e2c;
    font-size: 11px;
    font-weight: 800;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .zh-meta-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
    margin-top: 12px;
  }

  .zh-meta-pill {
    display: inline-flex;
    align-items: center;
    padding: 4px 9px;
    border: 1px solid #ece4d5;
    border-radius: 8px;
    background: #fbf8f1;
    color: #5c576b;
    font-size: 12px;
    font-weight: 600;
  }

  .zh-card-desc {
    margin: 12px 0 0;
    color: #4f4c61;
    font-size: 13.5px;
    line-height: 1.55;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .zh-actions-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
    padding-top: 13px;
    border-top: 1px solid #f1eadc;
  }

  .zh-btn-edit {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 7px 14px;
    border: 1px solid #d5d0e8;
    border-radius: 10px;
    background: #f3f1fa;
    color: #4b4376;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .zh-btn-edit:hover {
    background: #e7e3f6;
  }

  .zh-btn-delete {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 7px 14px;
    border: 1px solid #f4c7cb;
    border-radius: 10px;
    background: #fff1f2;
    color: #b42318;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .zh-btn-delete:hover {
    background: #ffe4e6;
  }

  .zh-btn-submissions {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 7px 14px;
    border: 1px solid #c5e6d5;
    border-radius: 10px;
    background: #e4f4ec;
    color: #2b7556;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .zh-btn-submissions:hover {
    background: #d2ece0;
  }

  .zh-btn-neutral {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 38px;
    padding: 8px 15px;
    border: 1px solid #dfc99f;
    border-radius: 10px;
    background: #ffffff;
    color: #6b4f26;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }

  .zh-btn-neutral:hover {
    background: #fff9ec;
  }

  .zh-edit-field {
    margin-top: 12px;
  }

  /* Submissions Drawer Panel */
  .zh-submissions-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 16px;
    margin-bottom: 18px;
    border-bottom: 1px solid #ebe2d2;
  }

  .zh-submissions-stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .zh-student-card {
    padding: 18px 20px;
    border: 1px solid #ebe2d2;
    border-radius: 14px;
    background: #ffffff;
  }

  .zh-student-top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 12px;
  }

  .zh-student-name {
    margin: 0;
    color: #3d3a4f;
    font-size: 15.5px;
    font-weight: 800;
  }

  .zh-adm-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border: 1px solid #e4d8c3;
    border-radius: 8px;
    background: #faf4e8;
    color: #7c5e2c;
    font-size: 11.5px;
    font-weight: 700;
  }

  .zh-student-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
  }

  @media (min-width: 768px) {
    .zh-student-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
  }

  .zh-empty-msg {
    margin: 8px 0 0;
    color: #85899b;
    font-size: 13.5px;
  }
`;

export default function HomeworkPage() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [userRole, setUserRole] = useState<"platform_owner" | "admin" | null>(
    null
  );
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState("");

  const [homework, setHomework] = useState<Homework[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("");
  const [classId, setClassId] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editSubject, setEditSubject] = useState("");
  const [editClassId, setEditClassId] = useState("");
  const [editDueDate, setEditDueDate] = useState("");

  const [selectedHomework, setSelectedHomework] = useState<Homework | null>(
    null
  );
  const [drafts, setDrafts] = useState<Record<string, SubmissionDraft>>({});
  const [savingStudent, setSavingStudent] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [submissionLoading, setSubmissionLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");

  const loadData = useCallback(async (targetInstitutionId: string) => {
    if (!supabase || !targetInstitutionId) {
      setClasses([]);
      setHomework([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const [classResult, homeworkResult] = await Promise.all([
      supabase
        .from("classes")
        .select("id, name, section")
        .eq("institution_id", targetInstitutionId)
        .order("name"),

      supabase
        .from("homework")
        .select("*")
        .eq("institution_id", targetInstitutionId)
        .order("created_at", { ascending: false }),
    ]);

    if (classResult.error) {
      setNotice(classResult.error.message);
      setLoading(false);
      return;
    }

    if (homeworkResult.error) {
      setNotice(homeworkResult.error.message);
      setLoading(false);
      return;
    }

    setClasses((classResult.data || []) as SchoolClass[]);
    setHomework((homeworkResult.data || []) as Homework[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    async function initialize() {
      if (!supabase) {
        setNotice("Supabase is not configured.");
        setLoading(false);
        return;
      }

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, institution_id")
        .eq("id", authData.user.id)
        .maybeSingle();

      if (
        profileError ||
        !profile ||
        !["admin", "platform_owner"].includes(profile.role)
      ) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (!active) return;

      const role = profile.role as "platform_owner" | "admin";
      setUserRole(role);
      setAuthorized(true);

      if (role === "admin") {
        const instId = profile.institution_id
          ? String(profile.institution_id)
          : "";
        if (!instId) {
          setNotice(
            "Your admin account is not linked to an institution. Please contact the Platform Owner."
          );
          setLoading(false);
          return;
        }
        setSelectedInstitutionId(instId);
        await loadData(instId);
        return;
      }

      // Platform Owner: load all institutions for campus switcher
      const { data: instList, error: instError } = await supabase
        .from("institutions")
        .select("id, name, code")
        .order("name", { ascending: true });

      if (!active) return;

      if (instError) {
        setNotice(instError.message);
        setLoading(false);
        return;
      }

      const available = (instList as InstitutionOption[]) || [];
      setInstitutions(available);

      const defaultInstId = available[0]?.id || "";
      setSelectedInstitutionId(defaultInstId);

      if (defaultInstId) {
        await loadData(defaultInstId);
      } else {
        setNotice(
          "No institutions found yet. Create an institution in the Platform Owner Console first."
        );
        setLoading(false);
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [router, loadData]);

  async function handleInstitutionSwitch(newInstitutionId: string) {
    setSelectedInstitutionId(newInstitutionId);
    setClassId("");
    setClassFilter("all");
    setSearch("");
    setEditingId(null);
    setSelectedHomework(null);
    setStudents([]);
    setSubmissions([]);
    setDrafts({});
    setNotice("");
    await loadData(newInstitutionId);
  }

  async function addHomework(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase || !selectedInstitutionId) {
      setNotice("Please select an institution first.");
      return;
    }

    if (!title.trim() || !subject.trim() || !classId) {
      setNotice("Please enter the title, subject and select a class.");
      return;
    }

    setSaving(true);
    setNotice("");

    const { error } = await supabase.from("homework").insert({
      institution_id: selectedInstitutionId,
      title: title.trim(),
      description: description.trim() || null,
      subject: subject.trim(),
      class_id: classId,
      due_date: dueDate || null,
    });

    if (error) {
      setNotice(error.message);
    } else {
      setTitle("");
      setDescription("");
      setSubject("");
      setClassId("");
      setDueDate("");
      setNotice("Homework added successfully!");
      await loadData(selectedInstitutionId);
    }

    setSaving(false);
  }

  function startEditing(item: Homework) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditSubject(item.subject);
    setEditClassId(item.class_id || "");
    setEditDueDate(item.due_date || "");
    setEditDescription(item.description || "");
    setNotice("");
  }

  function cancelEditing() {
    setEditingId(null);
    setEditTitle("");
    setEditSubject("");
    setEditClassId("");
    setEditDueDate("");
    setEditDescription("");
  }

  async function saveHomework(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase || !editingId || !selectedInstitutionId) return;

    if (!editTitle.trim() || !editSubject.trim() || !editClassId) {
      setNotice("Please enter the title, subject and select a class.");
      return;
    }

    setSaving(true);
    setNotice("");

    const { error } = await supabase
      .from("homework")
      .update({
        title: editTitle.trim(),
        subject: editSubject.trim(),
        class_id: editClassId,
        due_date: editDueDate || null,
        description: editDescription.trim() || null,
      })
      .eq("id", editingId)
      .eq("institution_id", selectedInstitutionId);

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Homework updated successfully!");
      cancelEditing();
      await loadData(selectedInstitutionId);
    }

    setSaving(false);
  }

  async function deleteHomework(id: string) {
    if (!supabase || !selectedInstitutionId) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this homework?"
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("homework")
      .delete()
      .eq("id", id)
      .eq("institution_id", selectedInstitutionId);

    if (error) {
      setNotice(error.message);
    } else {
      if (editingId === id) cancelEditing();

      if (selectedHomework?.id === id) {
        setSelectedHomework(null);
        setStudents([]);
        setSubmissions([]);
        setDrafts({});
      }

      setHomework((previous) => previous.filter((item) => item.id !== id));

      setNotice("Homework deleted successfully.");
    }
  }

  function getClassName(id: string | null) {
    if (!id) return "No class assigned";

    const schoolClass = classes.find((item) => item.id === id);

    if (!schoolClass) return "Class unavailable";

    return (
      schoolClass.name +
      (schoolClass.section ? ` - ${schoolClass.section}` : "")
    );
  }

  async function openSubmissions(item: Homework) {
    if (!supabase || !selectedInstitutionId) return;

    if (!item.class_id) {
      setNotice("This homework does not have a class assigned.");
      return;
    }

    setSelectedHomework(item);
    setSubmissionLoading(true);
    setNotice("");
    setStudents([]);
    setSubmissions([]);
    setDrafts({});

    const { data: studentData, error: studentError } = await supabase
      .from("students")
      .select("id, full_name, admission_no")
      .eq("class_id", item.class_id)
      .eq("institution_id", selectedInstitutionId)
      .order("full_name");

    if (studentError) {
      setNotice(studentError.message);
      setSubmissionLoading(false);
      return;
    }

    const studentList = (studentData || []) as Student[];
    setStudents(studentList);

    if (studentList.length === 0) {
      setNotice("No students are currently assigned to this class.");
      setSubmissionLoading(false);
      return;
    }

    const { data: submissionData, error: submissionError } = await supabase
      .from("homework_submissions")
      .select("*")
      .eq("homework_id", item.id)
      .in(
        "student_id",
        studentList.map((student) => student.id)
      );

    if (submissionError) {
      setNotice(submissionError.message);
      setSubmissionLoading(false);
      return;
    }

    const submissionList = (submissionData || []) as Submission[];
    setSubmissions(submissionList);

    const nextDrafts: Record<string, SubmissionDraft> = {};

    for (const student of studentList) {
      const record = submissionList.find(
        (submission) => submission.student_id === student.id
      );

      nextDrafts[student.id] = record
        ? {
            status: record.status,
            submission_text: record.submission_text || "",
            feedback: record.feedback || "",
            marks: record.marks === null ? "" : String(record.marks),
          }
        : { ...emptyDraft };
    }

    setDrafts(nextDrafts);
    setSubmissionLoading(false);
  }

  function updateDraft(
    studentId: string,
    field: keyof SubmissionDraft,
    value: string
  ) {
    setDrafts((previous) => ({
      ...previous,
      [studentId]: {
        ...(previous[studentId] || emptyDraft),
        [field]: value,
      },
    }));
  }

  async function saveStudentSubmission(student: Student) {
    if (!supabase || !selectedHomework || !selectedInstitutionId) return;

    const draft = drafts[student.id];
    if (!draft) return;

    if (draft.marks.trim() && !Number.isFinite(Number(draft.marks))) {
      setNotice("Please enter a valid number for marks.");
      return;
    }

    setSavingStudent(student.id);
    setNotice("");

    const existing = submissions.find(
      (record) => record.student_id === student.id
    );

    if (draft.status === "not_submitted") {
      if (existing) {
        const { error } = await supabase
          .from("homework_submissions")
          .delete()
          .eq("id", existing.id);

        if (error) {
          setNotice(error.message);
          setSavingStudent(null);
          return;
        }

        // Remove from local state without reloading the whole panel
        setSubmissions((prev) => prev.filter((r) => r.id !== existing.id));
      }

      setNotice(
        `Not submitted status saved for ${
          student.full_name || student.admission_no
        }.`
      );
      setSavingStudent(null);
      return;
    }

    const submissionData = {
      homework_id: selectedHomework.id,
      student_id: student.id,
      submission_text: draft.submission_text.trim() || null,
      status: draft.status,
      feedback: draft.feedback.trim() || null,
      marks: draft.marks.trim() ? Number(draft.marks) : null,
      reviewed_at:
        draft.status === "reviewed" ? new Date().toISOString() : null,
    };

    if (existing) {
      const { data, error } = await supabase
        .from("homework_submissions")
        .update(submissionData)
        .eq("id", existing.id)
        .select("*")
        .single();

      if (error) {
        setNotice(error.message);
      } else {
        const updated = data as Submission;
        setSubmissions((prev) =>
          prev.map((r) => (r.id === updated.id ? updated : r))
        );
        setNotice(
          `Submission updated for ${student.full_name || student.admission_no}.`
        );
      }
    } else {
      const { data, error } = await supabase
        .from("homework_submissions")
        .insert(submissionData)
        .select("*")
        .single();

      if (error) {
        setNotice(error.message);
      } else {
        const inserted = data as Submission;
        setSubmissions((prev) => [...prev, inserted]);
        setNotice(
          `Submission saved for ${student.full_name || student.admission_no}.`
        );
      }
    }

    setSavingStudent(null);
  }

  const filteredHomework = homework.filter((item) => {
    if (classFilter !== "all" && item.class_id !== classFilter) {
      return false;
    }

    const query = search.toLowerCase();
    if (!query) return true;

    return (
      item.title.toLowerCase().includes(query) ||
      item.subject.toLowerCase().includes(query) ||
      getClassName(item.class_id).toLowerCase().includes(query)
    );
  });

  const dueDateCount = homework.filter((item) => Boolean(item.due_date)).length;

  if (!authorized) {
    return (
      <main className="zamora-homework-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_HOMEWORK_CSS }} />
        <section className="zh-hero">
          <div>
            <div className="zh-badge">
              <span className="zh-badge-dot" />
              ZAMORA Management
            </div>
            <h1 className="zh-title">Homework Management</h1>
            <p className="zh-subtitle">Verifying administrator access...</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="zamora-homework-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_HOMEWORK_CSS }} />

      {/* HERO BANNER */}
      <section className="zh-hero">
        <div>
          <div className="zh-badge">
            <span className="zh-badge-dot" />
            ZAMORA Management
          </div>
          <h1 className="zh-title">Homework Management</h1>
          <p className="zh-subtitle">
            Assign classwork and home tasks, monitor due dates, and review
            student submissions with grades and feedback.
          </p>
        </div>
      </section>

      {/* PLATFORM OWNER INSTITUTION CAMPUS SELECTOR */}
      {userRole === "platform_owner" && institutions.length > 0 && (
        <section className="zh-campus-bar">
          <span className="zh-campus-label">Viewing Institution Campus</span>
          <select
            className="zh-select"
            style={{ width: "auto", minWidth: "240px", fontWeight: 700 }}
            value={selectedInstitutionId}
            onChange={(e) => void handleInstitutionSwitch(e.target.value)}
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

      {/* NOTICE BANNER */}
      {notice && (
        <div role="status" className="zh-notice">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="zh-notice-close"
            aria-label="Dismiss notice"
          >
            ×
          </button>
        </div>
      )}

      {/* KPI SUMMARY CARDS */}
      <section className="zh-stats-grid">
        <div className="zh-stat-card gold">
          <div>
            <p className="zh-stat-label">Assigned Tasks</p>
            <p className="zh-stat-value">{loading ? "-" : homework.length}</p>
          </div>
          <div className="zh-stat-icon gold">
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

        <div className="zh-stat-card indigo">
          <div>
            <p className="zh-stat-label">Classes</p>
            <p className="zh-stat-value">{loading ? "-" : classes.length}</p>
          </div>
          <div className="zh-stat-icon indigo">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
        </div>

        <div className="zh-stat-card green span-mobile">
          <div>
            <p className="zh-stat-label">Scheduled Due</p>
            <p className="zh-stat-value">{loading ? "-" : dueDateCount}</p>
          </div>
          <div className="zh-stat-icon green">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
          </div>
        </div>
      </section>

      {/* ASSIGN NEW HOMEWORK CARD */}
      <section className="zh-panel">
        <h2 className="zh-panel-title">Assign New Homework</h2>
        <p className="zh-panel-subtitle">
          Create a homework assignment for a specific class with instructions
          and an optional due date.
        </p>

        <form onSubmit={addHomework} className="zh-form-grid">
          <div>
            <label className="zh-label">Homework Title *</label>
            <input
              className="zh-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter homework title"
              required
            />
          </div>

          <div>
            <label className="zh-label">Subject *</label>
            <input
              className="zh-input"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Mathematics"
              required
            />
          </div>

          <div>
            <label className="zh-label">Select Class *</label>
            <select
              className="zh-select"
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              required
            >
              <option value="">Choose a class</option>
              {classes.map((schoolClass) => (
                <option key={schoolClass.id} value={schoolClass.id}>
                  {schoolClass.name}
                  {schoolClass.section ? ` - ${schoolClass.section}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="zh-label">Due Date</label>
            <input
              className="zh-input"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          <div className="zh-full-span">
            <label className="zh-label">Description / Instructions</label>
            <textarea
              className="zh-textarea"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write homework details and instructions..."
            />
          </div>

          <div className="zh-full-span">
            <button type="submit" disabled={saving} className="zh-btn-primary">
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
              {saving ? "Saving..." : "Assign Homework"}
            </button>
          </div>
        </form>
      </section>

      {/* ASSIGNED HOMEWORK CARD */}
      <section className="zh-panel">
        <h2 className="zh-panel-title">Assigned Homework</h2>
        <p className="zh-panel-subtitle">
          Search, filter by class, edit, or inspect student submissions for any
          assignment.
        </p>

        <div className="zh-toolbar">
          <input
            className="zh-input"
            style={{ flex: "1 1 240px" }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, subject or class..."
          />
          <select
            className="zh-select"
            style={{ width: "auto", minWidth: "200px" }}
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
          >
            <option value="all">All Classes</option>
            {classes.map((schoolClass) => (
              <option key={schoolClass.id} value={schoolClass.id}>
                {schoolClass.name}
                {schoolClass.section ? ` - ${schoolClass.section}` : ""}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="zh-empty-msg">Loading homework...</p>
        ) : filteredHomework.length === 0 ? (
          <p className="zh-empty-msg">No homework found.</p>
        ) : (
          <div className="zh-cards-grid">
            {filteredHomework.map((item) => (
              <article key={item.id} className="zh-card">
                {editingId === item.id ? (
                  <form onSubmit={saveHomework}>
                    <h3 className="zh-card-title">Edit Homework</h3>

                    <div className="zh-edit-field">
                      <label className="zh-label">Title *</label>
                      <input
                        className="zh-input"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        required
                      />
                    </div>

                    <div className="zh-edit-field">
                      <label className="zh-label">Subject *</label>
                      <input
                        className="zh-input"
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value)}
                        required
                      />
                    </div>

                    <div className="zh-edit-field">
                      <label className="zh-label">Class *</label>
                      <select
                        className="zh-select"
                        value={editClassId}
                        onChange={(e) => setEditClassId(e.target.value)}
                        required
                      >
                        <option value="">Choose a class</option>
                        {classes.map((schoolClass) => (
                          <option key={schoolClass.id} value={schoolClass.id}>
                            {schoolClass.name}
                            {schoolClass.section
                              ? ` - ${schoolClass.section}`
                              : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="zh-edit-field">
                      <label className="zh-label">Due Date</label>
                      <input
                        className="zh-input"
                        type="date"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                      />
                    </div>

                    <div className="zh-edit-field">
                      <label className="zh-label">Description</label>
                      <textarea
                        className="zh-textarea"
                        rows={3}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                      />
                    </div>

                    <div className="zh-actions-row">
                      <button
                        type="submit"
                        disabled={saving}
                        className="zh-btn-primary"
                        style={{ width: "auto", minHeight: 38 }}
                      >
                        {saving ? "Saving..." : "Save Changes"}
                      </button>

                      <button
                        type="button"
                        onClick={cancelEditing}
                        className="zh-btn-neutral"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div>
                      <div className="zh-card-top">
                        <h3 className="zh-card-title">{item.title}</h3>
                        <span className="zh-subject-pill">{item.subject}</span>
                      </div>

                      <div className="zh-meta-pills">
                        <span className="zh-meta-pill">
                          Class: {getClassName(item.class_id)}
                        </span>
                        <span className="zh-meta-pill">
                          Due: {item.due_date || "Not set"}
                        </span>
                      </div>

                      {item.description && (
                        <p className="zh-card-desc">{item.description}</p>
                      )}
                    </div>

                    <div className="zh-actions-row">
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        className="zh-btn-edit"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => void deleteHomework(item.id)}
                        className="zh-btn-delete"
                      >
                        Delete
                      </button>

                      <button
                        type="button"
                        onClick={() => void openSubmissions(item)}
                        className="zh-btn-submissions"
                      >
                        Manage Submissions
                      </button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* STUDENT SUBMISSIONS DRAWER / PANEL */}
      {selectedHomework && (
        <section className="zh-panel">
          <div className="zh-submissions-header">
            <div>
              <h2 className="zh-panel-title">
                Student Submissions — {selectedHomework.title}
              </h2>
              <p className="zh-panel-subtitle">
                Class: <strong>{getClassName(selectedHomework.class_id)}</strong>{" "}
                • Students: <strong>{students.length}</strong> • Recorded
                submissions: <strong>{submissions.length}</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedHomework(null);
                setStudents([]);
                setSubmissions([]);
                setDrafts({});
              }}
              className="zh-btn-neutral"
            >
              Close Submissions
            </button>
          </div>

          {submissionLoading ? (
            <p className="zh-empty-msg">Loading students and submissions...</p>
          ) : students.length === 0 ? (
            <p className="zh-empty-msg">No students found in this class.</p>
          ) : (
            <div className="zh-submissions-stack">
              {students.map((student) => {
                const draft = drafts[student.id] || emptyDraft;

                return (
                  <article key={student.id} className="zh-student-card">
                    <div className="zh-student-top">
                      <h3 className="zh-student-name">
                        {student.full_name || "Unnamed Student"}
                      </h3>
                      <span className="zh-adm-pill">
                        Admission No: {student.admission_no}
                      </span>
                    </div>

                    <div className="zh-student-grid">
                      <div>
                        <label className="zh-label">Submission Status</label>
                        <select
                          className="zh-select"
                          value={draft.status}
                          onChange={(e) =>
                            updateDraft(student.id, "status", e.target.value)
                          }
                        >
                          <option value="not_submitted">Not Submitted</option>
                          <option value="submitted">Submitted</option>
                          <option value="late">Late</option>
                          <option value="reviewed">Reviewed</option>
                          <option value="returned">Returned</option>
                        </select>
                      </div>

                      <div>
                        <label className="zh-label">Marks</label>
                        <input
                          className="zh-input"
                          type="number"
                          min="0"
                          step="0.01"
                          value={draft.marks}
                          onChange={(e) =>
                            updateDraft(student.id, "marks", e.target.value)
                          }
                          placeholder="Enter marks"
                        />
                      </div>

                      <div>
                        <label className="zh-label">Submission Details</label>
                        <textarea
                          className="zh-textarea"
                          rows={3}
                          value={draft.submission_text}
                          onChange={(e) =>
                            updateDraft(
                              student.id,
                              "submission_text",
                              e.target.value
                            )
                          }
                          placeholder="Enter submission details..."
                        />
                      </div>

                      <div>
                        <label className="zh-label">Feedback</label>
                        <textarea
                          className="zh-textarea"
                          rows={3}
                          value={draft.feedback}
                          onChange={(e) =>
                            updateDraft(student.id, "feedback", e.target.value)
                          }
                          placeholder="Enter teacher feedback..."
                        />
                      </div>
                    </div>

                    <div style={{ marginTop: 14 }}>
                      <button
                        type="button"
                        disabled={savingStudent === student.id}
                        onClick={() => void saveStudentSubmission(student)}
                        className="zh-btn-primary"
                        style={{ width: "auto", minHeight: 40 }}
                      >
                        {savingStudent === student.id
                          ? "Saving..."
                          : "Save Student Record"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
