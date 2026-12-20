"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Plus,
  Search,
  Loader2,
  Trash2,
  ClipboardList,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type Homework = {
  id: string;
  title: string;
  description: string | null;
  class_id: string | null;
  subject: string;
  due_date: string | null;
  created_at: string;
  assigned_by: string | null;
};

const ZAMORA_TEACHER_HOMEWORK_CSS = `
  .zth-shell {
    min-height: 100vh;
    width: 100%;
    overflow-x: hidden;
    background:
      radial-gradient(circle at 12% 0%, #fcf7ec 0%, transparent 45%),
      radial-gradient(circle at 92% 14%, #f4eff8 0%, transparent 42%),
      #faf8f3;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    padding: 16px 14px 56px;
  }

  .zth-shell *,
  .zth-shell *::before,
  .zth-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zth-shell {
      padding: 26px 24px 64px;
    }
  }

  .zth-container {
    width: 100%;
    max-width: 1150px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zth-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 16px;
    margin-bottom: 18px;
    border: 1px solid #e7decb;
    border-radius: 15px;
    background: rgba(255, 254, 250, 0.92);
    backdrop-filter: blur(8px);
    box-shadow: 0 4px 16px rgba(105, 86, 48, 0.04);
  }

  .zth-back-link {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border: 1px solid #dfd2b8;
    border-radius: 999px;
    background: linear-gradient(145deg, #fffdf8, #f7efe0);
    color: #6c5127;
    font-size: 12.5px;
    font-weight: 700;
    text-decoration: none !important;
    transition: all 0.18s ease;
  }

  .zth-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zth-nav-brand {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: #8f6d37;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.8px;
    text-transform: uppercase;
  }

  /* HERO HEADER */
  .zth-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 24px 20px;
    margin-bottom: 20px;
    border: 1px solid #e2cfa9;
    border-radius: 20px;
    background:
      radial-gradient(ellipse at 92% 12%, #f5e5c3 0%, transparent 45%),
      radial-gradient(ellipse at 8% 95%, #edeaf6 0%, transparent 48%),
      linear-gradient(125deg, #fffefb 0%, #faf3e4 56%, #f6eff3 100%);
    box-shadow: 0 10px 28px rgba(132, 108, 63, 0.07), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zth-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 36px;
    }
  }

  .zth-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 11px;
    border: 1px solid #dec99d;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.9);
    color: #8f6d37;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zth-hero-title {
    margin: 11px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 31px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zth-hero-subtitle {
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zth-hero-emblem {
    display: none;
  }

  @media (min-width: 768px) {
    .zth-hero-emblem {
      width: 84px;
      height: 84px;
      flex-shrink: 0;
      border-radius: 24px;
      border: 1px solid #e2cfa8;
      background: linear-gradient(145deg, #fffdf9, #f5e6c8);
      color: #a67f3e;
      display: grid;
      place-items: center;
      box-shadow: 0 8px 20px rgba(166, 127, 62, 0.14);
    }
  }

  /* ALERTS */
  .zth-alert {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border-radius: 13px;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.5;
  }

  .zth-alert.error {
    border: 1px solid #f4cfd6;
    background: #fff2f4;
    color: #a83850;
  }

  .zth-alert.success {
    border: 1px solid #c5e6d5;
    background: #eefaf4;
    color: #236b4c;
  }

  /* FORM CARD */
  .zth-card {
    padding: 20px 18px;
    margin-bottom: 24px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zth-card {
      padding: 26px;
      margin-bottom: 28px;
    }
  }

  .zth-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 20px;
  }

  .zth-section-title-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .zth-section-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    border-radius: 12px;
    border: 1px solid #e6d7b8;
    background: #fcf6e8;
    color: #9b7435;
    display: grid;
    place-items: center;
  }

  .zth-section-head h2 {
    margin: 0;
    color: #3a374c;
    font-size: 18.5px;
    font-weight: 800;
  }

  .zth-section-head p {
    margin: 3px 0 0;
    color: #848799;
    font-size: 12.5px;
  }

  .zth-form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 15px;
  }

  @media (min-width: 680px) {
    .zth-form-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 17px;
    }
  }

  .zth-field {
    display: flex;
    flex-direction: column;
    gap: 7px;
    color: #555266;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zth-field.full {
    grid-column: 1 / -1;
  }

  .zth-input {
    width: 100%;
    min-width: 0;
    padding: 11px 14px;
    border: 1px solid #e2d7c3;
    border-radius: 12px;
    background: #fffefb;
    color: #30344b;
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 500;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zth-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zth-textarea {
    resize: vertical;
    line-height: 1.6;
  }

  .zth-submit-btn {
    margin-top: 20px;
    min-height: 44px;
    padding: 0 22px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 18px rgba(167, 134, 75, 0.24);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }

  .zth-submit-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 22px rgba(167, 134, 75, 0.34);
  }

  .zth-submit-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  /* FILTERS BAR */
  .zth-filters {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
    margin-bottom: 18px;
  }

  @media (min-width: 680px) {
    .zth-filters {
      grid-template-columns: 1fr 250px;
    }
  }

  .zth-search-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 14px;
    border: 1px solid #e2d7c3;
    border-radius: 12px;
    background: #ffffff;
    color: #8f6d37;
  }

  .zth-search-wrap input {
    width: 100%;
    min-width: 0;
    padding: 11px 0;
    border: 0;
    background: transparent;
    color: #30344b;
    font-family: inherit;
    font-size: 13.5px;
    outline: none;
  }

  /* HOMEWORK CARDS GRID */
  .zth-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  @media (min-width: 680px) {
    .zth-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zth-hw-card {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-width: 0;
    padding: 20px;
    border: 1px solid #e7decb;
    border-radius: 18px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 20px rgba(96, 78, 44, 0.04);
    transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zth-hw-card:hover {
    transform: translateY(-2px);
    border-color: #cfb074;
    box-shadow: 0 10px 26px rgba(150, 120, 66, 0.1);
  }

  .zth-hw-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .zth-subject-badge {
    display: inline-flex;
    align-items: center;
    padding: 5px 11px;
    border: 1px solid #e4cfa3;
    border-radius: 8px;
    background: #f8edd5;
    color: #8b672e;
    font-size: 11px;
    font-weight: 800;
  }

  .zth-delete-btn {
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    border: 1px solid #f4cfd6;
    border-radius: 10px;
    background: #fff4f6;
    color: #b84258;
    display: grid;
    place-items: center;
    cursor: pointer;
    transition: all 0.16s ease;
  }

  .zth-delete-btn:hover:not(:disabled) {
    background: #ffe4e9;
    border-color: #e8a8b5;
  }

  .zth-delete-btn:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .zth-hw-title {
    margin: 14px 0 8px;
    color: #363447;
    font-size: 16.5px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  .zth-hw-desc {
    margin: 0;
    min-height: 38px;
    color: #787b8d;
    font-size: 13px;
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .zth-hw-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 16px;
    padding-top: 14px;
    border-top: 1px solid #f0e8d8;
  }

  .zth-hw-meta span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #6d6a7d;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zth-submissions-link {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 14px;
    padding-top: 13px;
    border-top: 1px solid #f0e8d8;
    color: #8f6b32;
    font-size: 12px;
    font-weight: 800;
    text-decoration: none !important;
    transition: color 0.16s ease;
  }

  .zth-submissions-link:hover {
    color: #694c1f;
  }

  /* EMPTY & LOADING STATES */
  .zth-empty {
    padding: 38px 20px;
    border: 1px dashed #decfa9;
    border-radius: 16px;
    background: #fcfaf4;
    text-align: center;
    color: #9b7435;
  }

  .zth-empty h2,
  .zth-empty h3 {
    margin: 12px 0 6px;
    color: #3a374c;
    font-size: 16.5px;
  }

  .zth-empty p {
    max-width: 440px;
    margin: 0 auto;
    color: #848799;
    font-size: 13px;
    line-height: 1.6;
  }

  .zth-loading {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    background: #faf8f3;
    color: #4b485c;
    font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  }

  .zth-spin {
    animation: zthSpin 1s linear infinite;
  }

  @keyframes zthSpin {
    to {
      transform: rotate(360deg);
    }
  }

  .zth-footer {
    margin-top: 34px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    color: #848799;
    text-align: center;
    font-size: 11.5px;
    font-weight: 600;
  }
`;

export default function TeacherHomeworkPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const [institutionId, setInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("ZAMORA");
  const [teacherId, setTeacherId] = useState("");
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [homework, setHomework] = useState<Homework[]>([]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("");
  const [classId, setClassId] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [search, setSearch] = useState("");
  const [selectedClass, setSelectedClass] = useState("all");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadPage = useCallback(async () => {
    const client = supabase;

    if (!client) {
      setError("Database connection is not configured.");
      setLoading(false);
      return;
    }

    try {
      setError("");

      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (profile?.role === "admin" || profile?.role === "platform_owner") {
        router.replace("/");
        return;
      }

      if (profile?.role === "student") {
        router.replace("/student-dashboard");
        return;
      }

      if (profile?.role !== "teacher") {
        router.replace("/login");
        return;
      }

      let teacherQuery = client
        .from("teachers")
        .select("id, institution_id")
        .eq("profile_id", user.id);

      if (profile.institution_id) {
        teacherQuery = teacherQuery.eq("institution_id", profile.institution_id);
      }

      const { data: teacher, error: teacherError } =
        await teacherQuery.maybeSingle();

      if (teacherError) throw teacherError;

      if (!teacher) {
        throw new Error("Your teacher profile could not be found.");
      }

      const activeInstitutionId =
        teacher.institution_id || profile.institution_id || "";

      if (!activeInstitutionId) {
        throw new Error(
          "Your teacher profile is not linked to an institution."
        );
      }

      setInstitutionId(activeInstitutionId);
      setTeacherId(teacher.id);

      const { data: inst } = await client
        .from("institutions")
        .select("name")
        .eq("id", activeInstitutionId)
        .maybeSingle();

      if (inst?.name) {
        setInstitutionName(inst.name);
      }

      const { data: timetable, error: timetableError } = await client
        .from("timetable")
        .select("class_id")
        .eq("institution_id", activeInstitutionId)
        .eq("teacher_id", teacher.id);

      if (timetableError) throw timetableError;

      const classIds = Array.from(
        new Set((timetable ?? []).map((item) => item.class_id).filter(Boolean))
      );

      if (classIds.length === 0) {
        setClasses([]);
        setHomework([]);
        return;
      }

      const { data: classData, error: classError } = await client
        .from("classes")
        .select("id, name, section")
        .eq("institution_id", activeInstitutionId)
        .in("id", classIds)
        .order("name");

      if (classError) throw classError;

      const assignedClasses = (classData ?? []) as SchoolClass[];

      setClasses(assignedClasses);

      const { data: homeworkData, error: homeworkError } = await client
        .from("homework")
        .select(
          "id, title, description, class_id, subject, due_date, created_at, assigned_by"
        )
        .eq("institution_id", activeInstitutionId)
        .in("class_id", classIds)
        .order("created_at", { ascending: false });

      if (homeworkError) throw homeworkError;

      setHomework((homeworkData ?? []) as Homework[]);
    } catch (err) {
      console.error("Teacher homework error:", err);

      setError(
        err instanceof Error ? err.message : "Unable to load homework."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  async function createHomework(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client || !institutionId) {
      setError("Database connection or institution context is missing.");
      return;
    }

    if (!title.trim() || !subject.trim() || !classId) {
      setError("Please complete the title, subject and class fields.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (profile?.role !== "teacher") {
        throw new Error("Only teacher accounts can create teacher homework.");
      }

      const { data: teacher, error: teacherError } = await client
        .from("teachers")
        .select("id")
        .eq("profile_id", user.id)
        .eq("institution_id", institutionId)
        .maybeSingle();

      if (teacherError) throw teacherError;

      if (!teacher || teacher.id !== teacherId) {
        throw new Error("Teacher account verification failed.");
      }

      const { data: assignment, error: assignmentError } = await client
        .from("timetable")
        .select("id")
        .eq("institution_id", institutionId)
        .eq("teacher_id", teacher.id)
        .eq("class_id", classId)
        .limit(1)
        .maybeSingle();

      if (assignmentError) throw assignmentError;

      if (!assignment) {
        throw new Error("You are not assigned to this class.");
      }

      const { error: insertError } = await client.from("homework").insert({
        institution_id: institutionId,
        title: title.trim(),
        description: description.trim() || null,
        subject: subject.trim(),
        class_id: classId,
        due_date: dueDate || null,
        assigned_by: user.id,
      });

      if (insertError) throw insertError;

      setTitle("");
      setDescription("");
      setSubject("");
      setDueDate("");

      setSuccess("Homework created successfully.");

      await loadPage();
    } catch (err) {
      console.error("Create homework error:", err);

      setError(
        err instanceof Error ? err.message : "Unable to create homework."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteHomework(id: string) {
    const client = supabase;

    if (!client || !institutionId) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this homework?"
    );

    if (!confirmed) return;

    setDeleting(id);
    setError("");
    setSuccess("");

    try {
      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (profile?.role !== "teacher") {
        throw new Error("Teacher access is required.");
      }

      const { data: teacher, error: teacherError } = await client
        .from("teachers")
        .select("id")
        .eq("profile_id", user.id)
        .eq("institution_id", institutionId)
        .maybeSingle();

      if (teacherError) throw teacherError;

      if (!teacher || teacher.id !== teacherId) {
        throw new Error("Teacher verification failed.");
      }

      const { data: item, error: itemError } = await client
        .from("homework")
        .select("id, class_id, assigned_by")
        .eq("id", id)
        .eq("institution_id", institutionId)
        .maybeSingle();

      if (itemError) throw itemError;

      if (!item || item.assigned_by !== user.id) {
        throw new Error("You can only delete homework you created.");
      }

      const { data: assignment, error: assignmentError } = await client
        .from("timetable")
        .select("id")
        .eq("institution_id", institutionId)
        .eq("teacher_id", teacher.id)
        .eq("class_id", item.class_id)
        .limit(1)
        .maybeSingle();

      if (assignmentError) throw assignmentError;

      if (!assignment) {
        throw new Error("This class is no longer assigned to you.");
      }

      const { error: deleteError } = await client
        .from("homework")
        .delete()
        .eq("id", id)
        .eq("institution_id", institutionId);

      if (deleteError) throw deleteError;

      setHomework((current) => current.filter((item) => item.id !== id));

      setSuccess("Homework deleted successfully.");
    } catch (err) {
      console.error("Delete homework error:", err);

      setError(
        err instanceof Error ? err.message : "Unable to delete homework."
      );
    } finally {
      setDeleting(null);
    }
  }

  const filteredHomework = homework.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.subject.toLowerCase().includes(search.toLowerCase());

    const matchesClass =
      selectedClass === "all" || item.class_id === selectedClass;

    return matchesSearch && matchesClass;
  });

  function getClassName(id: string | null) {
    const item = classes.find((schoolClass) => schoolClass.id === id);

    if (!item) return "Class";

    return `${item.name}${item.section ? ` - ${item.section}` : ""}`;
  }

  if (loading) {
    return (
      <main className="zth-loading">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_HOMEWORK_CSS }}
        />
        <Loader2 size={36} className="zth-spin" color="#b99250" />
        <p style={{ fontSize: 14, fontWeight: 600 }}>Loading homework...</p>
      </main>
    );
  }

  return (
    <main className="zth-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_HOMEWORK_CSS }}
      />

      <div className="zth-container">
        {/* TOP NAVIGATION */}
        <nav className="zth-nav">
          <Link href="/teacher-dashboard" className="zth-back-link">
            <ArrowLeft size={15} />
            <span>Back to Teacher Portal</span>
          </Link>

          <div className="zth-nav-brand">
            <BookOpen size={17} />
            <span>{institutionName}</span>
          </div>
        </nav>

        {/* HERO HEADER */}
        <section className="zth-hero">
          <div>
            <span className="zth-pill">
              <Sparkles size={12} />
              TEACHER SERVICES
            </span>
            <h1 className="zth-hero-title">Homework &amp; Assignments</h1>
            <p className="zth-hero-subtitle">
              Create, organize, and manage homework assignments for your
              assigned classes.
            </p>
          </div>

          <div className="zth-hero-emblem" aria-hidden="true">
            <ClipboardList size={42} strokeWidth={1.6} />
          </div>
        </section>

        {/* STATUS MESSAGES */}
        {error && (
          <div className="zth-alert error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="zth-alert success" role="status">
            <CheckCircle2 size={18} />
            <span>{success}</span>
          </div>
        )}

        {classes.length === 0 ? (
          <section className="zth-empty">
            <AlertCircle size={35} style={{ margin: "0 auto" }} />
            <h2>No assigned classes</h2>
            <p>
              Your administrator must assign at least one class through the
              timetable before you can create homework.
            </p>
          </section>
        ) : (
          <>
            {/* CREATE HOMEWORK FORM */}
            <section className="zth-card">
              <div className="zth-section-head">
                <div className="zth-section-title-group">
                  <div className="zth-section-icon">
                    <Plus size={20} />
                  </div>
                  <div>
                    <h2>Create Homework</h2>
                    <p>Prepare a new assignment for your students</p>
                  </div>
                </div>
              </div>

              <form onSubmit={createHomework}>
                <div className="zth-form-grid">
                  <label className="zth-field">
                    <span>Homework Title *</span>
                    <input
                      className="zth-input"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="e.g. Chapter 3 Exercise"
                      required
                      maxLength={150}
                    />
                  </label>

                  <label className="zth-field">
                    <span>Subject *</span>
                    <input
                      className="zth-input"
                      value={subject}
                      onChange={(event) => setSubject(event.target.value)}
                      placeholder="e.g. English"
                      required
                      maxLength={100}
                    />
                  </label>

                  <label className="zth-field">
                    <span>Assigned Class *</span>
                    <select
                      className="zth-input"
                      value={classId}
                      onChange={(event) => setClassId(event.target.value)}
                      required
                    >
                      <option value="">Select assigned class</option>
                      {classes.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                          {item.section ? ` - ${item.section}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="zth-field">
                    <span>Due Date</span>
                    <input
                      type="date"
                      className="zth-input"
                      value={dueDate}
                      onChange={(event) => setDueDate(event.target.value)}
                    />
                  </label>

                  <label className="zth-field full">
                    <span>Instructions / Description</span>
                    <textarea
                      className="zth-input zth-textarea"
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Write homework instructions for students..."
                      rows={4}
                    />
                  </label>
                </div>

                <button
                  className="zth-submit-btn"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <Loader2 size={17} className="zth-spin" />
                      <span>Creating...</span>
                    </>
                  ) : (
                    <>
                      <Plus size={18} />
                      <span>Create Homework</span>
                    </>
                  )}
                </button>
              </form>
            </section>

            {/* HOMEWORK LIST */}
            <section style={{ marginBottom: 32 }}>
              <div className="zth-section-head">
                <div className="zth-section-title-group">
                  <div className="zth-section-icon">
                    <BookOpen size={20} />
                  </div>
                  <div>
                    <h2>My Homework</h2>
                    <p>
                      {homework.length} assignment
                      {homework.length === 1 ? "" : "s"} in your assigned
                      classes
                    </p>
                  </div>
                </div>
              </div>

              <div className="zth-filters">
                <div className="zth-search-wrap">
                  <Search size={17} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search homework or subject..."
                  />
                </div>

                <select
                  className="zth-input"
                  value={selectedClass}
                  onChange={(event) => setSelectedClass(event.target.value)}
                >
                  <option value="all">All assigned classes</option>
                  {classes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                      {item.section ? ` - ${item.section}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {filteredHomework.length === 0 ? (
                <div className="zth-empty">
                  <ClipboardList size={35} style={{ margin: "0 auto" }} />
                  <h3>No homework found</h3>
                  <p>
                    Create a homework assignment or adjust your search filters.
                  </p>
                </div>
              ) : (
                <div className="zth-grid">
                  {filteredHomework.map((item) => (
                    <article className="zth-hw-card" key={item.id}>
                      <div>
                        <div className="zth-hw-top">
                          <span className="zth-subject-badge">
                            {item.subject}
                          </span>

                          <button
                            type="button"
                            className="zth-delete-btn"
                            onClick={() => void deleteHomework(item.id)}
                            disabled={deleting === item.id}
                            title="Delete homework"
                            aria-label={`Delete ${item.title}`}
                          >
                            {deleting === item.id ? (
                              <Loader2 size={16} className="zth-spin" />
                            ) : (
                              <Trash2 size={16} />
                            )}
                          </button>
                        </div>

                        <h3 className="zth-hw-title">{item.title}</h3>

                        <p className="zth-hw-desc">
                          {item.description || "No additional instructions."}
                        </p>
                      </div>

                      <div>
                        <div className="zth-hw-meta">
                          <span>
                            <BookOpen size={14} />
                            {getClassName(item.class_id)}
                          </span>

                          <span>
                            <Calendar size={14} />
                            {item.due_date
                              ? new Date(
                                  `${item.due_date}T00:00:00`
                                ).toLocaleDateString()
                              : "No due date"}
                          </span>

                          <span>
                            <Clock size={14} />
                            Created{" "}
                            {new Date(item.created_at).toLocaleDateString()}
                          </span>
                        </div>

                        <Link
                          href="/teacher-submissions"
                          className="zth-submissions-link"
                        >
                          <span>View student submissions</span>
                          <ArrowRight size={15} />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        <footer className="zth-footer">
          © 2026 ZAMORA · School &amp; College Management
        </footer>
      </div>
    </main>
  );
}
