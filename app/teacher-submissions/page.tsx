"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import {
  ArrowLeft,
  ClipboardCheck,
  Loader2,
  Search,
  BookOpen,
  Save,
  RefreshCw,
  MessageSquare,
  Users,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Calendar,
} from "lucide-react";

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
};

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
};

type SubmissionStatus =
  | "not_submitted"
  | "submitted"
  | "late"
  | "reviewed"
  | "returned";

type Submission = {
  id: string;
  homework_id: string;
  student_id: string;
  submission_text: string | null;
  status: SubmissionStatus;
  feedback: string | null;
  marks: number | null;
};

type SubmissionDraft = {
  status: SubmissionStatus;
  submission_text: string;
  feedback: string;
  marks: string;
};

const statusLabels: Record<SubmissionStatus, string> = {
  not_submitted: "Not Submitted",
  submitted: "Submitted",
  late: "Late",
  reviewed: "Reviewed",
  returned: "Returned",
};

const getInitials = (name: string | null) => {
  const clean = (name || "").trim();
  if (!clean) return "S";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const ZAMORA_TEACHER_SUBMISSIONS_CSS = `
  .zts-shell {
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

  .zts-shell *,
  .zts-shell *::before,
  .zts-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zts-shell {
      padding: 26px 24px 64px;
    }
  }

  .zts-container {
    width: 100%;
    max-width: 1150px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zts-nav {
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

  .zts-nav-left {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .zts-back-link {
    display: inline-flex;
    align-items: center;
    gap: 7px;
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

  .zts-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zts-nav-brand {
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
  .zts-hero {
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
    .zts-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 36px;
    }
  }

  .zts-pill {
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

  .zts-hero-title {
    margin: 11px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 31px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zts-hero-subtitle {
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zts-refresh-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 42px;
    padding: 0 18px;
    border: 1px solid #dfd2b8;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.92);
    color: #6c5127;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(105, 86, 48, 0.06);
    transition: all 0.18s ease;
    flex-shrink: 0;
  }

  .zts-refresh-btn:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  /* ALERTS */
  .zts-alert {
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

  .zts-alert.error {
    border: 1px solid #f4cfd6;
    background: #fff2f4;
    color: #a83850;
  }

  .zts-alert.success {
    border: 1px solid #c5e6d5;
    background: #eefaf4;
    color: #236b4c;
  }

  /* SELECTOR CARD */
  .zts-card {
    padding: 20px 18px;
    margin-bottom: 20px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zts-card {
      padding: 24px;
    }
  }

  .zts-label {
    display: block;
    margin-bottom: 7px;
    color: #555266;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zts-input {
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

  .zts-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zts-textarea {
    resize: vertical;
    line-height: 1.6;
  }

  .zts-hw-summary {
    margin-top: 14px;
    padding: 15px 16px;
    border: 1px solid #e6d7b8;
    border-radius: 14px;
    background: linear-gradient(145deg, #fdf8ee, #f8efe0);
  }

  .zts-hw-summary-title {
    margin: 0 0 5px;
    color: #3a374c;
    font-size: 15.5px;
    font-weight: 800;
  }

  .zts-hw-summary-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    color: #8b672e;
    font-size: 12px;
    font-weight: 700;
  }

  .zts-hw-summary-desc {
    margin: 10px 0 0;
    padding-top: 10px;
    border-top: 1px solid #eadcc1;
    color: #5c596d;
    font-size: 13px;
    line-height: 1.6;
    white-space: pre-wrap;
  }

  /* 4-CARD KPI STRIP */
  .zts-kpi-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 20px;
  }

  @media (min-width: 680px) {
    .zts-kpi-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
    }
  }

  .zts-kpi {
    padding: 16px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: #ffffff;
    box-shadow: 0 5px 16px rgba(96, 78, 44, 0.035);
  }

  .zts-kpi-icon {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    display: grid;
    place-items: center;
    margin-bottom: 10px;
  }

  .zts-kpi-val {
    margin: 0;
    color: #363447;
    font-size: 24px;
    font-weight: 800;
    line-height: 1.1;
  }

  .zts-kpi-label {
    margin: 4px 0 0;
    color: #848799;
    font-size: 11.5px;
    font-weight: 700;
  }

  /* FILTERS BAR */
  .zts-filters {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
    margin-bottom: 20px;
  }

  @media (min-width: 680px) {
    .zts-filters {
      grid-template-columns: 1fr 230px;
    }
  }

  .zts-search-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 14px;
    border: 1px solid #e2d7c3;
    border-radius: 12px;
    background: #ffffff;
    color: #8f6d37;
  }

  .zts-search-wrap input {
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

  /* STUDENT SUBMISSION CARDS */
  .zts-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-bottom: 32px;
  }

  .zts-sub-card {
    overflow: hidden;
    border: 1px solid #e7decb;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 20px rgba(96, 78, 44, 0.04);
  }

  .zts-sub-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 15px 18px;
    border-bottom: 1px solid #efe7d6;
    background: linear-gradient(145deg, #fdfbf6, #f8f1e4);
  }

  .zts-student-meta {
    display: flex;
    align-items: center;
    gap: 11px;
  }

  .zts-avatar {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    border-radius: 12px;
    border: 1px solid #dfc693;
    background: linear-gradient(145deg, #f8e9cb, #e6cc93);
    color: #6b4f26;
    font-size: 13px;
    font-weight: 800;
    display: grid;
    place-items: center;
  }

  .zts-student-name {
    margin: 0;
    color: #363447;
    font-size: 15px;
    font-weight: 800;
  }

  .zts-student-adm {
    margin: 2px 0 0;
    color: #848799;
    font-size: 11.5px;
  }

  /* STATUS BADGES */
  .zts-badge {
    display: inline-flex;
    align-items: center;
    padding: 5px 12px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.3px;
  }

  .zts-badge.not_submitted {
    background: #fff1f3;
    border: 1px solid #f4cfd6;
    color: #a83850;
  }

  .zts-badge.submitted {
    background: #eef5fd;
    border: 1px solid #cdddf5;
    color: #275b9c;
  }

  .zts-badge.late {
    background: #fdf6e6;
    border: 1px solid #eedbb0;
    color: #946822;
  }

  .zts-badge.reviewed {
    background: #eefaf4;
    border: 1px solid #c5e6d5;
    color: #236b4c;
  }

  .zts-badge.returned {
    background: #f5effb;
    border: 1px solid #dfd0f2;
    color: #6b3fa0;
  }

  .zts-sub-body {
    display: flex;
    flex-direction: column;
    gap: 15px;
    padding: 18px;
  }

  .zts-two-col {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  @media (min-width: 640px) {
    .zts-two-col {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .zts-save-row {
    display: flex;
    justify-content: flex-end;
    padding-top: 4px;
  }

  .zts-save-btn {
    width: 100%;
    min-height: 43px;
    padding: 0 22px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(167, 134, 75, 0.24);
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }

  @media (min-width: 640px) {
    .zts-save-btn {
      width: auto;
    }
  }

  .zts-save-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(167, 134, 75, 0.34);
  }

  .zts-save-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  /* EMPTY & LOADING */
  .zts-empty {
    padding: 40px 20px;
    border: 1px dashed #decfa9;
    border-radius: 16px;
    background: #fcfaf4;
    text-align: center;
    color: #9b7435;
  }

  .zts-empty h2 {
    margin: 12px 0 6px;
    color: #3a374c;
    font-size: 17px;
  }

  .zts-empty p {
    max-width: 440px;
    margin: 0 auto;
    color: #848799;
    font-size: 13px;
    line-height: 1.6;
  }

  .zts-loading {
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

  .zts-spin {
    animation: ztsSpin 1s linear infinite;
  }

  @keyframes ztsSpin {
    to {
      transform: rotate(360deg);
    }
  }

  .zts-footer {
    margin-top: 34px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    color: #848799;
    text-align: center;
    font-size: 11.5px;
    font-weight: 600;
  }
`;

export default function TeacherSubmissionsPage() {
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [institutionId, setInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("ZAMORA");
  const [teacherId, setTeacherId] = useState("");
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [homework, setHomework] = useState<Homework[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  const [selectedHomeworkId, setSelectedHomeworkId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, SubmissionDraft>>({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const client = supabase;

  useEffect(() => {
    let active = true;

    async function loadPage() {
      if (!client) {
        setError("Supabase connection is not configured.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const {
          data: { user },
          error: authError,
        } = await client.auth.getUser();

        if (authError || !user) {
          window.location.href = "/login";
          return;
        }

        const { data: profile, error: profileError } = await client
          .from("profiles")
          .select("role, institution_id")
          .eq("id", user.id)
          .single();

        if (profileError || profile?.role !== "teacher") {
          window.location.href = "/dashboard";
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
          await teacherQuery.single();

        if (teacherError || !teacher) {
          throw new Error("Your teacher profile could not be found.");
        }

        const activeInstitutionId =
          teacher.institution_id || profile.institution_id || "";

        if (!activeInstitutionId) {
          throw new Error(
            "Your teacher profile is not linked to an institution."
          );
        }

        const { data: inst } = await client
          .from("institutions")
          .select("name")
          .eq("id", activeInstitutionId)
          .maybeSingle();

        const { data: timetable, error: timetableError } = await client
          .from("timetable")
          .select("class_id")
          .eq("institution_id", activeInstitutionId)
          .eq("teacher_id", teacher.id);

        if (timetableError) throw timetableError;

        const classIds = [
          ...new Set(
            (timetable || [])
              .map((item: { class_id: string | null }) => item.class_id)
              .filter((id: string | null): id is string => Boolean(id))
          ),
        ];

        if (classIds.length === 0) {
          if (active) {
            setInstitutionId(activeInstitutionId);
            if (inst?.name) setInstitutionName(inst.name);
            setTeacherId(teacher.id);
            setClasses([]);
            setHomework([]);
            setStudents([]);
            setSubmissions([]);
            setLoading(false);
          }
          return;
        }

        const [
          { data: classData, error: classError },
          { data: homeworkData, error: homeworkError },
        ] = await Promise.all([
          client
            .from("classes")
            .select("id,name,section")
            .eq("institution_id", activeInstitutionId)
            .in("id", classIds)
            .order("name"),
          client
            .from("homework")
            .select(
              "id,title,description,class_id,subject,due_date,created_at"
            )
            .eq("institution_id", activeInstitutionId)
            .in("class_id", classIds)
            .order("created_at", { ascending: false }),
        ]);

        if (classError) throw classError;
        if (homeworkError) throw homeworkError;

        if (active) {
          setInstitutionId(activeInstitutionId);
          if (inst?.name) setInstitutionName(inst.name);
          setTeacherId(teacher.id);
          setClasses((classData || []) as SchoolClass[]);
          setHomework((homeworkData || []) as Homework[]);
          setSelectedHomeworkId((homeworkData || [])[0]?.id || "");
        }
      } catch (err: any) {
        if (active) setError(err.message || "Unable to load submissions.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPage();

    return () => {
      active = false;
    };
  }, [client]);

  useEffect(() => {
    let active = true;

    async function loadDetails() {
      if (!client || !institutionId || !selectedHomeworkId) {
        setStudents([]);
        setSubmissions([]);
        setDrafts({});
        return;
      }

      const selected = homework.find(
        (item) => item.id === selectedHomeworkId
      );

      if (!selected?.class_id) return;

      setError("");
      setMessage("");

      try {
        const { data: studentData, error: studentError } = await client
          .from("students")
          .select("id,full_name,admission_no")
          .eq("institution_id", institutionId)
          .eq("class_id", selected.class_id)
          .order("full_name");

        if (studentError) throw studentError;

        const studentList = (studentData || []) as Student[];
        const studentIds = studentList.map((student) => student.id);

        let submissionList: Submission[] = [];

        if (studentIds.length > 0) {
          const { data: submissionData, error: submissionError } =
            await client
              .from("homework_submissions")
              .select(
                "id,homework_id,student_id,submission_text,status,feedback,marks"
              )
              .eq("institution_id", institutionId)
              .eq("homework_id", selectedHomeworkId)
              .in("student_id", studentIds);

          if (submissionError) throw submissionError;

          submissionList = (submissionData || []) as Submission[];
        }

        if (!active) return;

        setStudents(studentList);
        setSubmissions(submissionList);

        const nextDrafts: Record<string, SubmissionDraft> = {};

        studentList.forEach((student) => {
          const existing = submissionList.find(
            (item) => item.student_id === student.id
          );

          nextDrafts[student.id] = {
            status: existing?.status || "not_submitted",
            submission_text: existing?.submission_text || "",
            feedback: existing?.feedback || "",
            marks:
              existing?.marks !== null && existing?.marks !== undefined
                ? String(existing.marks)
                : "",
          };
        });

        setDrafts(nextDrafts);
      } catch (err: any) {
        if (active) {
          setError(err.message || "Unable to load student submissions.");
        }
      }
    }

    loadDetails();

    return () => {
      active = false;
    };
  }, [client, institutionId, selectedHomeworkId, homework]);

  const selectedHomework = homework.find(
    (item) => item.id === selectedHomeworkId
  );

  const selectedClass = classes.find(
    (item) => item.id === selectedHomework?.class_id
  );

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const query = search.toLowerCase();

      const matchesSearch =
        (student.full_name || "").toLowerCase().includes(query) ||
        (student.admission_no || "").toLowerCase().includes(query);

      const status = drafts[student.id]?.status || "not_submitted";
      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [students, drafts, search, statusFilter]);

  const counts = useMemo(() => {
    const result = {
      total: students.length,
      submitted: 0,
      missing: 0,
      reviewed: 0,
    };

    students.forEach((student) => {
      const status = drafts[student.id]?.status || "not_submitted";

      if (status === "not_submitted") result.missing++;
      else result.submitted++;

      if (status === "reviewed") result.reviewed++;
    });

    return result;
  }, [students, drafts]);

  function updateDraft(
    studentId: string,
    field: keyof SubmissionDraft,
    value: string
  ) {
    setDrafts((previous) => ({
      ...previous,
      [studentId]: {
        ...(previous[studentId] || {
          status: "not_submitted",
          submission_text: "",
          feedback: "",
          marks: "",
        }),
        [field]: value,
      },
    }));
  }

  async function saveSubmission(student: Student) {
    if (
      !client ||
      !institutionId ||
      !selectedHomeworkId ||
      !selectedHomework?.class_id
    )
      return;

    setSavingId(student.id);
    setError("");
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) throw new Error("Please log in again.");

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (profileError || profile?.role !== "teacher") {
        throw new Error("Teacher access could not be verified.");
      }

      const { data: teacher, error: teacherError } = await client
        .from("teachers")
        .select("id")
        .eq("profile_id", user.id)
        .eq("institution_id", institutionId)
        .single();

      if (teacherError || !teacher || teacher.id !== teacherId) {
        throw new Error("Your teacher account could not be verified.");
      }

      const { data: timetable, error: timetableError } = await client
        .from("timetable")
        .select("class_id")
        .eq("institution_id", institutionId)
        .eq("teacher_id", teacher.id)
        .eq("class_id", selectedHomework.class_id);

      if (timetableError) throw timetableError;

      if (!timetable || timetable.length === 0) {
        throw new Error("You are not assigned to this class.");
      }

      const { data: studentCheck, error: studentCheckError } = await client
        .from("students")
        .select("id")
        .eq("id", student.id)
        .eq("institution_id", institutionId)
        .eq("class_id", selectedHomework.class_id)
        .single();

      if (studentCheckError || !studentCheck) {
        throw new Error("This student does not belong to this class.");
      }

      const draft = drafts[student.id];

      if (!draft) throw new Error("Submission details are missing.");

      const marksValue =
        draft.marks.trim() === "" ? null : Number(draft.marks);

      if (
        marksValue !== null &&
        (!Number.isFinite(marksValue) || marksValue < 0)
      ) {
        throw new Error("Please enter valid marks (zero or higher).");
      }

      const existing = submissions.find(
        (item) => item.student_id === student.id
      );

      if (draft.status === "not_submitted") {
        if (existing) {
          const { error: deleteError } = await client
            .from("homework_submissions")
            .delete()
            .eq("id", existing.id)
            .eq("institution_id", institutionId);

          if (deleteError) throw deleteError;
        }
      } else {
        const payload = {
          institution_id: institutionId,
          homework_id: selectedHomeworkId,
          student_id: student.id,
          submission_text: draft.submission_text.trim() || null,
          status: draft.status,
          feedback: draft.feedback.trim() || null,
          marks: marksValue,
          reviewed_at:
            draft.status === "reviewed" ? new Date().toISOString() : null,
        };

        if (existing) {
          const { error: updateError } = await client
            .from("homework_submissions")
            .update(payload)
            .eq("id", existing.id)
            .eq("institution_id", institutionId);

          if (updateError) throw updateError;
        } else {
          const { error: insertError } = await client
            .from("homework_submissions")
            .insert(payload);

          if (insertError) throw insertError;
        }
      }

      const { data: refreshed, error: refreshError } = await client
        .from("homework_submissions")
        .select(
          "id,homework_id,student_id,submission_text,status,feedback,marks"
        )
        .eq("institution_id", institutionId)
        .eq("homework_id", selectedHomeworkId)
        .eq("student_id", student.id);

      if (refreshError) throw refreshError;

      setSubmissions((previous) => [
        ...previous.filter((item) => item.student_id !== student.id),
        ...((refreshed || []) as Submission[]),
      ]);

      setMessage(`${student.full_name || "Student"}'s submission saved.`);
    } catch (err: any) {
      setError(err.message || "Unable to save submission.");
    } finally {
      setSavingId(null);
    }
  }

  if (loading) {
    return (
      <main className="zts-loading">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_SUBMISSIONS_CSS }}
        />
        <Loader2 className="zts-spin" size={34} color="#b99250" />
        <p style={{ fontSize: 14, fontWeight: 600 }}>
          Loading student submissions...
        </p>
      </main>
    );
  }

  return (
    <main className="zts-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_SUBMISSIONS_CSS }}
      />

      <div className="zts-container">
        {/* TOP NAVIGATION */}
        <nav className="zts-nav">
          <div className="zts-nav-left">
            <Link href="/teacher-dashboard" className="zts-back-link">
              <ArrowLeft size={15} />
              <span>Teacher Portal</span>
            </Link>
            <Link href="/teacher-homework" className="zts-back-link">
              <BookOpen size={14} />
              <span>Homework</span>
            </Link>
          </div>

          <div className="zts-nav-brand">
            <ClipboardCheck size={17} />
            <span>{institutionName}</span>
          </div>
        </nav>

        {/* HERO HEADER */}
        <section className="zts-hero">
          <div>
            <span className="zts-pill">
              <Sparkles size={12} />
              TEACHER SERVICES
            </span>
            <h1 className="zts-hero-title">Student Submissions</h1>
            <p className="zts-hero-subtitle">
              Review submitted homework, check missing assignments, award marks,
              and provide constructive feedback.
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="zts-refresh-btn"
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
        </section>

        {/* ALERTS */}
        {error && (
          <div className="zts-alert error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="zts-alert success" role="status">
            <CheckCircle2 size={18} />
            <span>{message}</span>
          </div>
        )}

        {homework.length === 0 ? (
          <section className="zts-empty">
            <BookOpen style={{ margin: "0 auto" }} size={38} />
            <h2>No Homework Available</h2>
            <p>
              Homework assigned to your classes will appear here so you can
              review student submissions.
            </p>
          </section>
        ) : (
          <>
            {/* HOMEWORK SELECTOR CARD */}
            <section className="zts-card">
              <label className="zts-label">Select Homework Assignment</label>
              <select
                value={selectedHomeworkId}
                onChange={(e) => setSelectedHomeworkId(e.target.value)}
                className="zts-input"
              >
                {homework.map((item) => {
                  const classItem = classes.find(
                    (c) => c.id === item.class_id
                  );

                  return (
                    <option key={item.id} value={item.id}>
                      {item.title} — {classItem?.name || "Class"}
                      {classItem?.section ? ` (${classItem.section})` : ""}
                    </option>
                  );
                })}
              </select>

              {selectedHomework && (
                <div className="zts-hw-summary">
                  <p className="zts-hw-summary-title">
                    {selectedHomework.title}
                  </p>
                  <div className="zts-hw-summary-meta">
                    <span>{selectedHomework.subject || "No subject"}</span>
                    <span>•</span>
                    <span>
                      {selectedClass?.name || "Class"}
                      {selectedClass?.section
                        ? ` (${selectedClass.section})`
                        : ""}
                    </span>
                    {selectedHomework.due_date && (
                      <>
                        <span>•</span>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <Calendar size={13} />
                          Due: {selectedHomework.due_date}
                        </span>
                      </>
                    )}
                  </div>
                  {selectedHomework.description && (
                    <p className="zts-hw-summary-desc">
                      {selectedHomework.description}
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* 4-CARD SUMMARY STRIP */}
            <section className="zts-kpi-grid">
              <div className="zts-kpi">
                <div
                  className="zts-kpi-icon"
                  style={{ background: "#fcf4e3", color: "#9b7435" }}
                >
                  <Users size={19} />
                </div>
                <p className="zts-kpi-val">{counts.total}</p>
                <p className="zts-kpi-label">Total Students</p>
              </div>

              <div className="zts-kpi">
                <div
                  className="zts-kpi-icon"
                  style={{ background: "#eef5fd", color: "#275b9c" }}
                >
                  <CheckCircle2 size={19} />
                </div>
                <p className="zts-kpi-val">{counts.submitted}</p>
                <p className="zts-kpi-label">Submitted</p>
              </div>

              <div className="zts-kpi">
                <div
                  className="zts-kpi-icon"
                  style={{ background: "#fff1f3", color: "#a83850" }}
                >
                  <AlertCircle size={19} />
                </div>
                <p className="zts-kpi-val">{counts.missing}</p>
                <p className="zts-kpi-label">Not Submitted</p>
              </div>

              <div className="zts-kpi">
                <div
                  className="zts-kpi-icon"
                  style={{ background: "#f5effb", color: "#6b3fa0" }}
                >
                  <ClipboardCheck size={19} />
                </div>
                <p className="zts-kpi-val">{counts.reviewed}</p>
                <p className="zts-kpi-label">Reviewed</p>
              </div>
            </section>

            {/* SEARCH & STATUS FILTER */}
            <section className="zts-filters">
              <div className="zts-search-wrap">
                <Search size={17} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student name or admission number..."
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="zts-input"
              >
                <option value="all">All Statuses</option>
                <option value="not_submitted">Not Submitted</option>
                <option value="submitted">Submitted</option>
                <option value="late">Late</option>
                <option value="reviewed">Reviewed</option>
                <option value="returned">Returned</option>
              </select>
            </section>

            {/* STUDENT SUBMISSIONS LIST */}
            {students.length === 0 ? (
              <div className="zts-empty">
                <p>No students are assigned to this homework class.</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="zts-empty">
                <p>No students match your search or status filter.</p>
              </div>
            ) : (
              <section className="zts-list">
                {filteredStudents.map((student) => {
                  const draft = drafts[student.id] || {
                    status: "not_submitted" as SubmissionStatus,
                    submission_text: "",
                    feedback: "",
                    marks: "",
                  };

                  return (
                    <article key={student.id} className="zts-sub-card">
                      <div className="zts-sub-head">
                        <div className="zts-student-meta">
                          <div className="zts-avatar">
                            {getInitials(student.full_name)}
                          </div>
                          <div>
                            <h3 className="zts-student-name">
                              {student.full_name || "Unnamed Student"}
                            </h3>
                            <p className="zts-student-adm">
                              Admission No: {student.admission_no}
                            </p>
                          </div>
                        </div>

                        <span className={`zts-badge ${draft.status}`}>
                          {statusLabels[draft.status]}
                        </span>
                      </div>

                      <div className="zts-sub-body">
                        <div>
                          <label className="zts-label">
                            Student Submission
                          </label>
                          <textarea
                            value={draft.submission_text}
                            onChange={(e) =>
                              updateDraft(
                                student.id,
                                "submission_text",
                                e.target.value
                              )
                            }
                            rows={3}
                            placeholder="Read or enter the student's submitted work..."
                            className="zts-input zts-textarea"
                          />
                        </div>

                        <div className="zts-two-col">
                          <div>
                            <label className="zts-label">
                              Submission Status
                            </label>
                            <select
                              value={draft.status}
                              onChange={(e) =>
                                updateDraft(
                                  student.id,
                                  "status",
                                  e.target.value
                                )
                              }
                              className="zts-input"
                            >
                              {Object.entries(statusLabels).map(
                                ([value, label]) => (
                                  <option key={value} value={value}>
                                    {label}
                                  </option>
                                )
                              )}
                            </select>
                          </div>

                          <div>
                            <label className="zts-label">Marks</label>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={draft.marks}
                              onChange={(e) =>
                                updateDraft(
                                  student.id,
                                  "marks",
                                  e.target.value
                                )
                              }
                              placeholder="Enter marks"
                              className="zts-input"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            className="zts-label"
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <MessageSquare size={14} />
                            <span>Teacher Feedback</span>
                          </label>
                          <textarea
                            value={draft.feedback}
                            onChange={(e) =>
                              updateDraft(
                                student.id,
                                "feedback",
                                e.target.value
                              )
                            }
                            rows={2}
                            placeholder="Write feedback for this student..."
                            className="zts-input zts-textarea"
                          />
                        </div>

                        <div className="zts-save-row">
                          <button
                            type="button"
                            onClick={() => saveSubmission(student)}
                            disabled={savingId === student.id}
                            className="zts-save-btn"
                          >
                            {savingId === student.id ? (
                              <>
                                <Loader2 className="zts-spin" size={16} />
                                <span>Saving...</span>
                              </>
                            ) : (
                              <>
                                <Save size={16} />
                                <span>Save Submission</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </section>
            )}
          </>
        )}

        <footer className="zts-footer">
          © 2026 ZAMORA · Teacher Services
        </footer>
      </div>
    </main>
  );
}
