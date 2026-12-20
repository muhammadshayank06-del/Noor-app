"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  FileDown,
  FileSpreadsheet,
  Layers,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type Examination = {
  id: string;
  name: string;
  class_id: string | null;
  academic_year?: string | null;
};

type ExamSchedule = {
  id: string;
  examination_id: string;
  class_id: string | null;
  subject_name: string;
  exam_date: string | null;
  start_time?: string | null;
  end_time?: string | null;
  room_no?: string | null;
  total_marks: number;
};

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
  class_id: string | null;
};

type ExamResult = {
  id: string;
  examination_id: string;
  student_id: string;
  subject: string;
  mcqs_marks?: number | null;
  theory_marks?: number | null;
  total_marks: number;
  obtained_marks: number;
};

type SubjectMarksDraft = {
  mcqs: string;
  theory: string;
  obtained: string;
  total: string;
};

const ALL_STANDARD_SUBJECTS = [
  "Mathematics",
  "English",
  "Urdu",
  "Physics",
  "Chemistry",
  "Biology",
  "Computer Science",
  "General Science",
  "Islamiyat",
  "Pakistan Studies",
  "Social Studies",
  "Economics",
  "Accounting",
  "Business Studies",
  "Statistics",
  "History",
  "Geography",
  "Arabic",
];

export default function TeacherExaminationsPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [institutionId, setInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("ZAMORA");
  const [teacherName, setTeacherName] = useState("Faculty Member");
  const [assignedClassIds, setAssignedClassIds] = useState<string[]>([]);
  const [assignedSubjects, setAssignedSubjects] = useState<string[]>([]);

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [schedules, setSchedules] = useState<ExamSchedule[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [hasSplitColumns, setHasSplitColumns] = useState(true);

  const [activeTab, setActiveTab] = useState<"marks" | "datesheet">("marks");
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Multi-Subject Selection & Custom Subject State
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([
    "Mathematics",
    "English",
    "Urdu",
  ]);
  const [customSubjectInput, setCustomSubjectInput] = useState("");
  const [customSubjectsList, setCustomSubjectsList] = useState<string[]>([]);

  // Multi-Subject Entry State
  const [formExamId, setFormExamId] = useState("");
  const [formStudentId, setFormStudentId] = useState("");
  const [subjectDrafts, setSubjectDrafts] = useState<Record<string, SubjectMarksDraft>>({});

  // Single-Row Inline Edit State
  const [editingResultId, setEditingResultId] = useState<string | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editMcqs, setEditMcqs] = useState("");
  const [editTheory, setEditTheory] = useState("");
  const [editObtained, setEditObtained] = useState("");
  const [editTotal, setEditTotal] = useState("100");

  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingExcel, setUploadingExcel] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState(false);

  async function verifyTeacher(): Promise<{ userId: string; activeInstitutionId: string } | null> {
    if (!supabase) {
      setNotice({ type: "err", text: "Supabase is not configured." });
      setLoading(false);
      return null;
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, full_name, institution_id")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["teacher", "admin", "platform_owner"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    let resolvedInstId = profile.institution_id || "";

    if (!resolvedInstId && profile.role === "platform_owner") {
      const savedInst =
        typeof window !== "undefined"
          ? window.localStorage.getItem("zamora_active_institution_id")
          : null;
      if (savedInst) {
        resolvedInstId = savedInst;
      } else {
        const { data: firstInst } = await supabase
          .from("institutions")
          .select("id")
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();
        if (firstInst?.id) {
          resolvedInstId = firstInst.id;
        }
      }
    }

    if (!resolvedInstId) {
      setNotice({
        type: "err",
        text: "Your account is not linked to an institution. Contact your administrator.",
      });
      setLoading(false);
      return null;
    }

    if (profile.full_name) {
      setTeacherName(profile.full_name);
    }

    setInstitutionId(resolvedInstId);

    const { data: inst } = await supabase
      .from("institutions")
      .select("name")
      .eq("id", resolvedInstId)
      .maybeSingle();

    if (inst?.name) {
      setInstitutionName(inst.name);
    }

    return { userId: authData.user.id, activeInstitutionId: resolvedInstId };
  }

  async function loadData(userId: string, activeInstitutionId: string) {
    if (!supabase) return;

    // Check optional teacher_assignments and timetable tables for class/subject scoping
    let scopedClassIds: string[] = [];
    let scopedSubjects: string[] = [];

    const assignRes = await supabase
      .from("teacher_assignments")
      .select("class_id, subject")
      .eq("institution_id", activeInstitutionId)
      .eq("teacher_id", userId);

    if (!assignRes.error && assignRes.data && assignRes.data.length > 0) {
      scopedClassIds = Array.from(
        new Set(assignRes.data.map((a) => a.class_id).filter(Boolean) as string[])
      );
      scopedSubjects = Array.from(
        new Set(assignRes.data.map((a) => a.subject?.trim()).filter(Boolean) as string[])
      );
    } else {
      const { data: teacherRec } = await supabase
        .from("teachers")
        .select("id")
        .eq("institution_id", activeInstitutionId)
        .eq("profile_id", userId)
        .maybeSingle();

      if (teacherRec?.id) {
        const { data: ttRows } = await supabase
          .from("timetable")
          .select("class_id")
          .eq("institution_id", activeInstitutionId)
          .eq("teacher_id", teacherRec.id);

        if (ttRows && ttRows.length > 0) {
          scopedClassIds = Array.from(
            new Set(ttRows.map((t) => t.class_id).filter(Boolean) as string[])
          );
        }
      }
    }

    setAssignedClassIds(scopedClassIds);
    setAssignedSubjects(scopedSubjects);

    const [classRes, examRes, scheduleRes, studentRes] = await Promise.all([
      supabase
        .from("classes")
        .select("id, name, section")
        .eq("institution_id", activeInstitutionId)
        .order("name"),
      supabase
        .from("examinations")
        .select("id, name, class_id, academic_year")
        .eq("institution_id", activeInstitutionId)
        .order("created_at", { ascending: false }),
      supabase
        .from("exam_schedules")
        .select(
          "id, examination_id, class_id, subject_name, exam_date, start_time, end_time, room_no, total_marks"
        )
        .eq("institution_id", activeInstitutionId)
        .order("exam_date", { ascending: true }),
      supabase
        .from("students")
        .select("id, full_name, admission_no, class_id")
        .eq("institution_id", activeInstitutionId)
        .order("full_name"),
    ]);

    let splitSupported = true;
    let loadedResults: ExamResult[] = [];
    let resultsErrorMessage: string | null = null;

    const primaryRes = await supabase
      .from("exam_results")
      .select(
        "id, examination_id, student_id, subject, mcqs_marks, theory_marks, total_marks, obtained_marks"
      )
      .eq("institution_id", activeInstitutionId)
      .order("created_at", { ascending: false });

    if (primaryRes.error && primaryRes.error.message.includes("column")) {
      splitSupported = false;
      const fallbackRes = await supabase
        .from("exam_results")
        .select("id, examination_id, student_id, subject, total_marks, obtained_marks")
        .eq("institution_id", activeInstitutionId)
        .order("created_at", { ascending: false });

      if (fallbackRes.error) {
        resultsErrorMessage = fallbackRes.error.message;
      } else {
        loadedResults = (fallbackRes.data || []).map((r) => ({
          id: r.id,
          examination_id: r.examination_id,
          student_id: r.student_id,
          subject: r.subject,
          total_marks: Number(r.total_marks),
          obtained_marks: Number(r.obtained_marks),
          mcqs_marks: 0,
          theory_marks: Number(r.obtained_marks),
        }));
      }
    } else if (primaryRes.error) {
      resultsErrorMessage = primaryRes.error.message;
    } else {
      loadedResults = (primaryRes.data || []) as ExamResult[];
    }

    setHasSplitColumns(splitSupported);

    if (classRes.error || examRes.error || studentRes.error || resultsErrorMessage) {
      setNotice({
        type: "err",
        text:
          classRes.error?.message ||
          examRes.error?.message ||
          studentRes.error?.message ||
          resultsErrorMessage ||
          "Could not load examination records.",
      });
    } else {
      const allClasses = classRes.data || [];
      const visibleClasses =
        scopedClassIds.length > 0
          ? allClasses.filter((c) => scopedClassIds.includes(c.id))
          : allClasses;

      const allExams = examRes.data || [];
      const visibleExams =
        scopedClassIds.length > 0
          ? allExams.filter((e) => !e.class_id || scopedClassIds.includes(e.class_id))
          : allExams;

      const loadedSchedules = (scheduleRes.data || []) as ExamSchedule[];
      setClasses(visibleClasses);
      setExaminations(visibleExams);
      setSchedules(loadedSchedules);
      setStudents(studentRes.data || []);
      setResults(loadedResults);

      if (!selectedClassId && visibleClasses.length === 1) {
        setSelectedClassId(visibleClasses[0].id);
      }

      if (!selectedExamId && visibleExams.length > 0) {
        const firstExamId = visibleExams[0].id;
        setSelectedExamId(firstExamId);
        setFormExamId(firstExamId);

        if (scopedSubjects.length > 0) {
          setSelectedSubjects(scopedSubjects);
        } else {
          const scheduledForExam = loadedSchedules
            .filter((s) => s.examination_id === firstExamId)
            .map((s) => s.subject_name.trim())
            .filter(Boolean);

          if (scheduledForExam.length > 0) {
            setSelectedSubjects(Array.from(new Set(scheduledForExam)));
          }
        }
      }
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function initialize() {
      const verified = await verifyTeacher();
      if (!active) return;
      if (verified) {
        setAuthorized(true);
        await loadData(verified.userId, verified.activeInstitutionId);
      }
    }
    void initialize();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  // Helper to ensure an Examination ID exists even if none is created/selected yet
  async function ensureActiveExamId(
    preferredId: string,
    activeInstitutionId: string
  ): Promise<string | null> {
    if (preferredId) return preferredId;
    if (examinations.length > 0) return examinations[0].id;
    if (!supabase) return null;

    const { data, error } = await supabase
      .from("examinations")
      .insert({
        institution_id: activeInstitutionId,
        name: "Annual Examination",
        academic_year: "2026-2027",
      })
      .select("id, name, class_id, academic_year")
      .single();

    if (error || !data) {
      throw new Error(
        error?.message || "Please ask the Admin to create an Examination first."
      );
    }

    setExaminations((prev) => [data as Examination, ...prev]);
    setSelectedExamId(data.id);
    setFormExamId(data.id);
    return data.id;
  }

  const selectedExam = examinations.find((e) => e.id === selectedExamId) || null;
  const selectedClassObj = classes.find((c) => c.id === selectedClassId) || null;

  const suggestedScheduleItems = schedules.filter((s) => {
    if (selectedExamId && s.examination_id !== selectedExamId) return false;
    if (selectedClassId && s.class_id && s.class_id !== selectedClassId) return false;
    if (
      assignedClassIds.length > 0 &&
      s.class_id &&
      !assignedClassIds.includes(s.class_id)
    ) {
      return false;
    }
    return true;
  });

  const allAvailableSubjects = Array.from(
    new Set([
      ...assignedSubjects,
      ...suggestedScheduleItems.map((s) => s.subject_name.trim()),
      ...results
        .filter((r) => !selectedExamId || r.examination_id === selectedExamId)
        .map((r) => r.subject.trim()),
      ...customSubjectsList,
      ...selectedSubjects,
      ...ALL_STANDARD_SUBJECTS,
    ])
  ).filter(Boolean);

  // Sync subjectDrafts whenever selectedSubjects, formStudentId, or formExamId changes
  useEffect(() => {
    setSubjectDrafts((prev) => {
      const next: Record<string, SubjectMarksDraft> = {};
      for (const subj of selectedSubjects) {
        const existingRecord = formStudentId
          ? results.find(
              (r) =>
                r.examination_id === formExamId &&
                r.student_id === formStudentId &&
                r.subject.trim().toLowerCase() === subj.toLowerCase()
            )
          : undefined;

        const sched = suggestedScheduleItems.find(
          (s) => s.subject_name.trim().toLowerCase() === subj.toLowerCase()
        );
        const defaultTot = sched ? String(sched.total_marks || 100) : "100";

        if (existingRecord) {
          next[subj] = {
            mcqs:
              existingRecord.mcqs_marks != null
                ? String(existingRecord.mcqs_marks)
                : "0",
            theory:
              existingRecord.theory_marks != null
                ? String(existingRecord.theory_marks)
                : String(existingRecord.obtained_marks),
            obtained: String(existingRecord.obtained_marks),
            total: String(existingRecord.total_marks),
          };
        } else if (prev[subj]) {
          next[subj] = prev[subj];
        } else {
          next[subj] = {
            mcqs: "",
            theory: "",
            obtained: "",
            total: defaultTot,
          };
        }
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSubjects, formStudentId, formExamId, results]);

  function toggleSubjectSelection(subjName: string) {
    setSelectedSubjects((prev) => {
      const exists = prev.some((s) => s.toLowerCase() === subjName.toLowerCase());
      if (exists) {
        return prev.filter((s) => s.toLowerCase() !== subjName.toLowerCase());
      }
      return [...prev, subjName];
    });
  }

  function handleAddCustomSubject() {
    const clean = customSubjectInput.trim();
    if (!clean) return;
    if (!customSubjectsList.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setCustomSubjectsList((prev) => [clean, ...prev]);
    }
    if (!selectedSubjects.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSelectedSubjects((prev) => [...prev, clean]);
    }
    setCustomSubjectInput("");
  }

  function handleSelectAllScheduled() {
    const schedNames = Array.from(
      new Set(suggestedScheduleItems.map((s) => s.subject_name.trim()).filter(Boolean))
    );
    if (schedNames.length > 0) {
      setSelectedSubjects(schedNames);
      setNotice({
        type: "ok",
        text: `Selected all ${schedNames.length} scheduled subject(s) from the Date Sheet.`,
      });
    } else {
      setNotice({
        type: "err",
        text: "No scheduled subjects found for this filter. You can select subjects manually below.",
      });
    }
  }

  function updateDraftField(
    subj: string,
    field: keyof SubjectMarksDraft,
    value: string
  ) {
    setSubjectDrafts((prev) => {
      const current = prev[subj] || {
        mcqs: "",
        theory: "",
        obtained: "",
        total: "100",
      };
      const updated: SubjectMarksDraft = { ...current, [field]: value };

      if (field === "mcqs" || field === "theory") {
        const m = updated.mcqs.trim() === "" ? 0 : Number(updated.mcqs);
        const t = updated.theory.trim() === "" ? 0 : Number(updated.theory);
        if (
          Number.isFinite(m) &&
          Number.isFinite(t) &&
          (updated.mcqs.trim() !== "" || updated.theory.trim() !== "")
        ) {
          updated.obtained = String(m + t);
        } else if (updated.mcqs.trim() === "" && updated.theory.trim() === "") {
          updated.obtained = "";
        }
      }

      return { ...prev, [subj]: updated };
    });
  }

  function startSingleEdit(row: ExamResult) {
    setEditingResultId(row.id);
    setFormExamId(row.examination_id);
    setFormStudentId(row.student_id);
    setEditSubject(row.subject);
    setEditMcqs(row.mcqs_marks != null ? String(row.mcqs_marks) : "0");
    setEditTheory(
      row.theory_marks != null ? String(row.theory_marks) : String(row.obtained_marks)
    );
    setEditObtained(String(row.obtained_marks));
    setEditTotal(String(row.total_marks));
    setNotice({
      type: "ok",
      text: `Editing ${row.subject} marks for ${studentName(row.student_id)}`,
    });
    window.scrollTo({ top: 240, behavior: "smooth" });
  }

  function cancelSingleEdit() {
    setEditingResultId(null);
    setEditSubject("");
    setEditMcqs("");
    setEditTheory("");
    setEditObtained("");
    setEditTotal("100");
  }

  function handleEditMcqsChange(val: string) {
    setEditMcqs(val);
    const m = val.trim() === "" ? 0 : Number(val);
    const t = editTheory.trim() === "" ? 0 : Number(editTheory);
    if (Number.isFinite(m) && Number.isFinite(t) && (val.trim() !== "" || editTheory.trim() !== "")) {
      setEditObtained(String(m + t));
    }
  }

  function handleEditTheoryChange(val: string) {
    setEditTheory(val);
    const m = editMcqs.trim() === "" ? 0 : Number(editMcqs);
    const t = val.trim() === "" ? 0 : Number(val);
    if (Number.isFinite(m) && Number.isFinite(t) && (editMcqs.trim() !== "" || val.trim() !== "")) {
      setEditObtained(String(m + t));
    }
  }

  async function handleSaveAllSubjects(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setNotice({ type: "err", text: "Supabase is not configured." });
      return;
    }

    const verified = await verifyTeacher();
    if (!verified) return;
    const { userId, activeInstitutionId } = verified;

    if (editingResultId) {
      const total = Number(editTotal);
      const mcqs = editMcqs.trim() === "" ? 0 : Number(editMcqs);
      const theory = editTheory.trim() === "" ? 0 : Number(editTheory);
      const obtained = editObtained.trim() !== "" ? Number(editObtained) : mcqs + theory;

      if (!formExamId || !formStudentId || !editSubject.trim()) {
        setNotice({ type: "err", text: "Examination, Student, and Subject are required." });
        return;
      }
      if (
        !Number.isFinite(total) ||
        !Number.isFinite(mcqs) ||
        !Number.isFinite(theory) ||
        !Number.isFinite(obtained) ||
        total <= 0 ||
        mcqs < 0 ||
        theory < 0 ||
        obtained < 0 ||
        obtained > total
      ) {
        setNotice({
          type: "err",
          text: "Invalid marks. Obtained marks must be between 0 and Total Marks.",
        });
        return;
      }

      setSaving(true);
      setNotice(null);

      const updateData = hasSplitColumns
        ? {
            examination_id: formExamId,
            student_id: formStudentId,
            subject: editSubject.trim(),
            mcqs_marks: mcqs,
            theory_marks: theory,
            total_marks: total,
            obtained_marks: obtained,
          }
        : {
            examination_id: formExamId,
            student_id: formStudentId,
            subject: editSubject.trim(),
            total_marks: total,
            obtained_marks: obtained,
          };

      const { error } = await supabase
        .from("exam_results")
        .update(updateData)
        .eq("id", editingResultId)
        .eq("institution_id", activeInstitutionId);

      if (error) {
        setNotice({ type: "err", text: error.message });
      } else {
        setNotice({ type: "ok", text: "Student marks updated successfully." });
        cancelSingleEdit();
        await loadData(userId, activeInstitutionId);
      }
      setSaving(false);
      return;
    }

    if (!formStudentId) {
      setNotice({
        type: "err",
        text: "Please select a Student first.",
      });
      return;
    }

    if (selectedSubjects.length === 0) {
      setNotice({
        type: "err",
        text: "Please select at least one subject from the Multi-Subject Selector above.",
      });
      return;
    }

    const entriesToSave: Array<{
      subject: string;
      mcqs: number;
      theory: number;
      obtained: number;
      total: number;
    }> = [];

    for (const subj of selectedSubjects) {
      const d = subjectDrafts[subj];
      if (!d) continue;
      if (d.mcqs.trim() === "" && d.theory.trim() === "" && d.obtained.trim() === "") {
        continue;
      }

      const total = Number(d.total) || 100;
      const mcqs = d.mcqs.trim() === "" ? 0 : Number(d.mcqs);
      const theory = d.theory.trim() === "" ? 0 : Number(d.theory);
      const obtained = d.obtained.trim() !== "" ? Number(d.obtained) : mcqs + theory;

      if (
        !Number.isFinite(total) ||
        !Number.isFinite(mcqs) ||
        !Number.isFinite(theory) ||
        !Number.isFinite(obtained) ||
        total <= 0 ||
        mcqs < 0 ||
        theory < 0 ||
        obtained < 0 ||
        obtained > total
      ) {
        setNotice({
          type: "err",
          text: `Invalid marks for "${subj}". Obtained (${obtained}) must be between 0 and Total (${total}).`,
        });
        return;
      }

      entriesToSave.push({
        subject: subj.trim(),
        mcqs,
        theory,
        obtained,
        total,
      });
    }

    if (entriesToSave.length === 0) {
      setNotice({
        type: "err",
        text: "Please enter marks for at least one selected subject before saving.",
      });
      return;
    }

    setSaving(true);
    setNotice(null);

    try {
      const resolvedExamId = await ensureActiveExamId(
        formExamId || selectedExamId,
        activeInstitutionId
      );
      if (!resolvedExamId) throw new Error("Unable to resolve an Examination.");

      for (const item of entriesToSave) {
        const existing = results.find(
          (r) =>
            r.examination_id === resolvedExamId &&
            r.student_id === formStudentId &&
            r.subject.trim().toLowerCase() === item.subject.toLowerCase()
        );

        const payloadFields = hasSplitColumns
          ? {
              mcqs_marks: item.mcqs,
              theory_marks: item.theory,
              total_marks: item.total,
              obtained_marks: item.obtained,
            }
          : {
              total_marks: item.total,
              obtained_marks: item.obtained,
            };

        if (existing) {
          const { error } = await supabase
            .from("exam_results")
            .update(payloadFields)
            .eq("id", existing.id)
            .eq("institution_id", activeInstitutionId);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("exam_results").insert({
            institution_id: activeInstitutionId,
            examination_id: resolvedExamId,
            student_id: formStudentId,
            subject: item.subject,
            ...payloadFields,
          });
          if (error) throw error;
        }
      }

      setNotice({
        type: "ok",
        text: `Saved ${entriesToSave.length} subject mark(s) at once for ${studentName(formStudentId)}!`,
      });
      await loadData(userId, activeInstitutionId);
    } catch (err: unknown) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save subject marks.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteResult(row: ExamResult) {
    if (!supabase) return;
    const confirmed = window.confirm(
      `Delete ${row.subject} result (${row.obtained_marks}/${row.total_marks}) for ${studentName(row.student_id)}?`
    );
    if (!confirmed) return;

    const verified = await verifyTeacher();
    if (!verified) return;
    const { userId, activeInstitutionId } = verified;

    setDeletingId(row.id);
    setNotice(null);

    const { error } = await supabase
      .from("exam_results")
      .delete()
      .eq("id", row.id)
      .eq("institution_id", activeInstitutionId);

    if (error) {
      setNotice({ type: "err", text: error.message });
    } else {
      setNotice({ type: "ok", text: "Exam result deleted." });
      if (editingResultId === row.id) cancelSingleEdit();
      await loadData(userId, activeInstitutionId);
    }
    setDeletingId(null);
  }

  // --- OFFLINE EXCEL / CSV TEMPLATE DOWNLOAD ---
  function handleDownloadExcelSheet() {
    const activeExam = selectedExam || examinations[0] || null;
    const examFilePrefix = activeExam
      ? activeExam.name.replace(/\s+/g, "_")
      : `${institutionName.replace(/\s+/g, "_")}_Examination`;

    const classLabel = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? `-${selectedClassObj.section}` : ""}`
      : "Assigned-Classes";

    const targetStudents = visibleStudents.filter((s) =>
      selectedClassId ? s.class_id === selectedClassId : true
    );

    const subjectsList =
      selectedSubjects.length > 0
        ? selectedSubjects
        : suggestedScheduleItems.length > 0
        ? Array.from(new Set(suggestedScheduleItems.map((s) => s.subject_name.trim())))
        : ["Mathematics", "English", "Urdu"];

    const headers = [
      "Admission_No",
      "Student_Name",
      "Subject",
      "MCQs_Marks",
      "Theory_Marks",
      "Total_Marks",
      "Obtained_Marks",
    ];

    const rows: string[][] = [];

    if (targetStudents.length > 0) {
      for (const st of targetStudents) {
        for (const subjName of subjectsList) {
          const existing = activeExam
            ? results.find(
                (r) =>
                  r.examination_id === activeExam.id &&
                  r.student_id === st.id &&
                  r.subject.trim().toLowerCase() === subjName.toLowerCase()
              )
            : undefined;

          const sched = suggestedScheduleItems.find(
            (s) => s.subject_name.trim().toLowerCase() === subjName.toLowerCase()
          );
          const defaultTot = sched ? String(sched.total_marks || 100) : "100";

          if (existing) {
            rows.push([
              `"${(st.admission_no || "").replace(/"/g, '""')}"`,
              `"${(st.full_name || "Unnamed Student").replace(/"/g, '""')}"`,
              `"${subjName.replace(/"/g, '""')}"`,
              String(existing.mcqs_marks ?? 0),
              String(existing.theory_marks ?? existing.obtained_marks),
              String(existing.total_marks),
              String(existing.obtained_marks),
            ]);
          } else {
            rows.push([
              `"${(st.admission_no || "").replace(/"/g, '""')}"`,
              `"${(st.full_name || "Unnamed Student").replace(/"/g, '""')}"`,
              `"${subjName.replace(/"/g, '""')}"`,
              "",
              "",
              defaultTot,
              "",
            ]);
          }
        }
      }
    } else {
      for (const subjName of subjectsList) {
        rows.push(['"ADM-001"', '"Student Name"', `"${subjName}"`, "20", "65", "100", "85"]);
      }
    }

    const csvContent =
      "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${examFilePrefix}_${classLabel}_${subjectsList.length}_Subjects_Marks.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setNotice({
      type: "ok",
      text: `Downloaded Excel Marks Sheet for ${subjectsList.length} subject(s) (${classLabel}). Fill marks offline, save, and click "Choose File & Upload"!`,
    });
  }

  function parseCsvLine(line: string): string[] {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  }

  async function handleExcelFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;

    const verified = await verifyTeacher();
    if (!verified) {
      e.target.value = "";
      return;
    }
    const { userId, activeInstitutionId } = verified;

    setUploadingExcel(true);
    setNotice(null);

    try {
      const targetExamId = await ensureActiveExamId(
        selectedExamId || formExamId,
        activeInstitutionId
      );
      if (!targetExamId) {
        throw new Error("Could not find or create an Examination record.");
      }

      const text = await file.text();
      const lines = text
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        throw new Error("The uploaded file is empty or has no data rows.");
      }

      const headerCols = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
      const has7Cols =
        headerCols.some((h) => h.includes("mcq")) || headerCols.length >= 7;

      const dataLines = lines.slice(1);
      let processedCount = 0;
      let skippedBlankMarks = 0;
      const unmatchedStudents: string[] = [];

      for (const line of dataLines) {
        const cols = parseCsvLine(line);
        const admNo = (cols[0] || "").trim();
        const stName = (cols[1] || "").trim();
        const subj = (cols[2] || "").trim();

        let mcqs = 0;
        let theory = 0;
        let total = 100;
        let obtained: number | null = null;

        if (has7Cols) {
          const rawMcqs = (cols[3] || "").trim();
          const rawTheory = (cols[4] || "").trim();
          const rawTotal = (cols[5] || "").trim();
          const rawObtained = (cols[6] || "").trim();

          if (rawMcqs === "" && rawTheory === "" && rawObtained === "") {
            skippedBlankMarks++;
            continue;
          }

          mcqs = rawMcqs === "" ? 0 : Number(rawMcqs);
          theory = rawTheory === "" ? 0 : Number(rawTheory);
          total = Number(rawTotal) || 100;
          obtained =
            rawObtained !== "" ? Number(rawObtained) : mcqs + theory;
        } else {
          const rawTotal = (cols[3] || "").trim();
          const rawObtained = (cols[4] || "").trim();
          if (rawObtained === "") {
            skippedBlankMarks++;
            continue;
          }
          total = Number(rawTotal) || 100;
          obtained = Number(rawObtained);
          theory = obtained;
        }

        if (!subj || obtained === null) continue;
        if (
          !Number.isFinite(mcqs) ||
          !Number.isFinite(theory) ||
          !Number.isFinite(obtained) ||
          mcqs < 0 ||
          theory < 0 ||
          obtained < 0 ||
          obtained > total
        ) {
          continue;
        }

        const matchedStudent =
          visibleStudents.find(
            (s) =>
              admNo &&
              s.admission_no &&
              s.admission_no.trim().toLowerCase() === admNo.toLowerCase()
          ) ||
          visibleStudents.find(
            (s) =>
              stName &&
              s.full_name &&
              s.full_name.trim().toLowerCase() === stName.toLowerCase()
          );

        if (!matchedStudent) {
          unmatchedStudents.push(admNo || stName || "Unknown");
          continue;
        }

        const existing = results.find(
          (r) =>
            r.examination_id === targetExamId &&
            r.student_id === matchedStudent.id &&
            r.subject.trim().toLowerCase() === subj.toLowerCase()
        );

        const updateFields = hasSplitColumns
          ? {
              mcqs_marks: mcqs,
              theory_marks: theory,
              total_marks: total,
              obtained_marks: obtained,
            }
          : {
              total_marks: total,
              obtained_marks: obtained,
            };

        if (existing) {
          const { error } = await supabase
            .from("exam_results")
            .update(updateFields)
            .eq("id", existing.id)
            .eq("institution_id", activeInstitutionId);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("exam_results").insert({
            institution_id: activeInstitutionId,
            examination_id: targetExamId,
            student_id: matchedStudent.id,
            subject: subj,
            ...updateFields,
          });
          if (error) throw error;
        }

        processedCount++;
      }

      if (processedCount === 0) {
        throw new Error(
          unmatchedStudents.length > 0
            ? `Could not match student(s): ${unmatchedStudents.slice(0, 4).join(", ")}. Check Admission_No in Column A.`
            : "No valid filled marks rows found. Fill MCQs_Marks / Theory_Marks or Obtained_Marks."
        );
      }

      const extraInfo = [
        skippedBlankMarks > 0 ? `${skippedBlankMarks} blank row(s) skipped` : "",
        unmatchedStudents.length > 0
          ? `${unmatchedStudents.length} unmatched student(s)`
          : "",
      ]
        .filter(Boolean)
        .join(" • ");

      setNotice({
        type: "ok",
        text: `Successfully uploaded & updated ${processedCount} student mark(s) from "${file.name}"!${
          extraInfo ? ` (${extraInfo})` : ""
        }`,
      });

      await loadData(userId, activeInstitutionId);
    } catch (err: unknown) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to upload marks sheet.",
      });
    } finally {
      setUploadingExcel(false);
      e.target.value = "";
    }
  }

  // --- LANDSCAPE EXACT-BORDER PDF DOWNLOAD ---
  function handleDownloadLandscapePdf() {
    const classLabel = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? ` (${selectedClassObj.section})` : ""}`
      : "Assigned Classes";
    const isDateSheet = activeTab === "datesheet";
    const docTitle = selectedExam
      ? `${selectedExam.name.toUpperCase()} — ${isDateSheet ? "DATE SHEET" : "CLASS RESULT SHEET"}`
      : isDateSheet
      ? "OFFICIAL EXAMINATION DATE SHEET"
      : "OFFICIAL CLASS RESULT SHEET";
    const academicSession = selectedExam?.academic_year || "2026-2027";
    const cleanFilename = `${selectedExam ? selectedExam.name : "Examination"}_${classLabel}_${
      isDateSheet ? "DateSheet" : "Results"
    }_Landscape`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");

    const rowHeight = 34;
    const headerBlockHeight = 148;
    const tableHeaderHeight = 34;
    const bodyRowsCount = Math.max(
      isDateSheet ? suggestedScheduleItems.length : filteredResults.length,
      1
    );
    const footerBlockHeight = 76;
    const contentHeight =
      headerBlockHeight + tableHeaderHeight + bodyRowsCount * rowHeight + footerBlockHeight;
    const width = Math.max(1220, Math.round(contentHeight * 1.44));
    const height = contentHeight;

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(scale, scale);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#b68d40";
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, width - 8, height - 8);

    ctx.textAlign = "center";
    ctx.fillStyle = "#9c752b";
    ctx.font = "700 11.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `${institutionName.toUpperCase()}  •  FACULTY EXAMINATION PORTAL`,
      width / 2,
      34
    );

    ctx.fillStyle = "#2b2115";
    ctx.font = "800 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(docTitle, width / 2, 64);

    ctx.fillStyle = "#5c4d3c";
    ctx.font = "600 13.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Class: ${classLabel}   |   Session: ${academicSession}   |   Faculty: ${teacherName}`,
      width / 2,
      90
    );

    ctx.strokeStyle = "#e6d7b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, 108);
    ctx.lineTo(width - 32, 108);
    ctx.stroke();

    const tableTop = 122;
    const innerWidth = width - 64;
    ctx.fillStyle = "#f7f2e7";
    ctx.fillRect(32, tableTop, innerWidth, tableHeaderHeight);
    ctx.strokeStyle = "#e4d7be";
    ctx.lineWidth = 1;
    ctx.strokeRect(32, tableTop, innerWidth, tableHeaderHeight);

    let y = tableTop + tableHeaderHeight;

    if (isDateSheet) {
      const cols = [
        { label: "Exam Date", x: 46 },
        { label: "Subject", x: 46 + Math.round(innerWidth * 0.22) },
        { label: "Timing", x: 46 + Math.round(innerWidth * 0.48) },
        { label: "Room", x: 46 + Math.round(innerWidth * 0.68) },
        { label: "Total Marks", x: 46 + Math.round(innerWidth * 0.84) },
      ];
      ctx.textAlign = "left";
      ctx.fillStyle = "#5c4d3c";
      ctx.font = "700 12.5px system-ui, -apple-system, sans-serif";
      cols.forEach((c) => ctx.fillText(c.label, c.x, tableTop + 21));

      if (suggestedScheduleItems.length === 0) {
        ctx.fillStyle = "#7c6b56";
        ctx.font = "500 13px system-ui, -apple-system, sans-serif";
        ctx.fillText("No scheduled exam papers found for this filter.", 46, y + 22);
        y += rowHeight;
      } else {
        suggestedScheduleItems.forEach((item) => {
          ctx.strokeStyle = "#f0e8d8";
          ctx.beginPath();
          ctx.moveTo(32, y + rowHeight);
          ctx.lineTo(width - 32, y + rowHeight);
          ctx.stroke();

          ctx.fillStyle = "#2b2115";
          ctx.font = "600 12.5px system-ui, -apple-system, sans-serif";
          ctx.fillText(item.exam_date || "TBA", cols[0].x, y + 22);

          ctx.fillStyle = "#735318";
          ctx.font = "700 13px system-ui, -apple-system, sans-serif";
          ctx.fillText(item.subject_name, cols[1].x, y + 22);

          ctx.fillStyle = "#4a3b28";
          ctx.font = "500 12.5px system-ui, -apple-system, sans-serif";
          const timing =
            item.start_time && item.end_time
              ? `${item.start_time} - ${item.end_time}`
              : item.start_time || "As Scheduled";
          ctx.fillText(timing, cols[2].x, y + 22);
          ctx.fillText(item.room_no || "Main Hall", cols[3].x, y + 22);
          ctx.fillText(String(item.total_marks || 100), cols[4].x, y + 22);

          y += rowHeight;
        });
      }
    } else {
      const cols = [
        { label: "Adm No", x: 46 },
        { label: "Student Name", x: 46 + Math.round(innerWidth * 0.11) },
        { label: "Class", x: 46 + Math.round(innerWidth * 0.30) },
        { label: "Subject", x: 46 + Math.round(innerWidth * 0.42) },
        { label: "MCQs", x: 46 + Math.round(innerWidth * 0.58) },
        { label: "Theory", x: 46 + Math.round(innerWidth * 0.66) },
        { label: "Obtained / Total", x: 46 + Math.round(innerWidth * 0.75) },
        { label: "Grade", x: 46 + Math.round(innerWidth * 0.89) },
      ];
      ctx.textAlign = "left";
      ctx.fillStyle = "#5c4d3c";
      ctx.font = "700 12.5px system-ui, -apple-system, sans-serif";
      cols.forEach((c) => ctx.fillText(c.label, c.x, tableTop + 21));

      if (filteredResults.length === 0) {
        ctx.fillStyle = "#7c6b56";
        ctx.font = "500 13px system-ui, -apple-system, sans-serif";
        ctx.fillText("No examination results recorded for this filter.", 46, y + 22);
        y += rowHeight;
      } else {
        filteredResults.forEach((row) => {
          const pct = (Number(row.obtained_marks) / (Number(row.total_marks) || 1)) * 100;
          const mcqsVal = row.mcqs_marks ?? 0;
          const theoryVal = row.theory_marks ?? row.obtained_marks;

          ctx.strokeStyle = "#f0e8d8";
          ctx.beginPath();
          ctx.moveTo(32, y + rowHeight);
          ctx.lineTo(width - 32, y + rowHeight);
          ctx.stroke();

          ctx.fillStyle = "#5c4d3c";
          ctx.font = "600 12px system-ui, -apple-system, sans-serif";
          ctx.fillText(studentAdmission(row.student_id), cols[0].x, y + 22);

          ctx.fillStyle = "#2b2115";
          ctx.font = "700 13px system-ui, -apple-system, sans-serif";
          ctx.fillText(studentName(row.student_id), cols[1].x, y + 22);

          ctx.font = "400 12.5px system-ui, -apple-system, sans-serif";
          ctx.fillText(studentClassLabel(row.student_id), cols[2].x, y + 22);

          ctx.fillStyle = "#735318";
          ctx.font = "700 13px system-ui, -apple-system, sans-serif";
          ctx.fillText(row.subject, cols[3].x, y + 22);

          ctx.fillStyle = "#4a3b28";
          ctx.font = "600 12.5px system-ui, -apple-system, sans-serif";
          ctx.fillText(String(mcqsVal), cols[4].x, y + 22);
          ctx.fillText(String(theoryVal), cols[5].x, y + 22);

          ctx.fillStyle = "#2b2115";
          ctx.font = "700 13px system-ui, -apple-system, sans-serif";
          ctx.fillText(`${row.obtained_marks} / ${row.total_marks}`, cols[6].x, y + 22);

          ctx.fillStyle = pct >= 50 ? "#1e5b3f" : "#9e2626";
          ctx.fillText(`${pct.toFixed(1)}% (${letterGrade(pct)})`, cols[7].x, y + 22);

          y += rowHeight;
        });
      }
    }

    const footerY = y + 18;
    ctx.strokeStyle = "#ede2cc";
    ctx.beginPath();
    ctx.moveTo(32, footerY);
    ctx.lineTo(width - 32, footerY);
    ctx.stroke();

    ctx.fillStyle = "#5c4d3c";
    ctx.font = "600 12.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Prepared by ${teacherName} • ${institutionName} Faculty Examination Record`,
      32,
      footerY + 24
    );

    ctx.strokeStyle = "#8a7356";
    ctx.beginPath();
    ctx.moveTo(width - 220, footerY + 34);
    ctx.lineTo(width - 32, footerY + 34);
    ctx.stroke();

    ctx.textAlign = "right";
    ctx.fillText("Teacher / Examiner Signature", width - 32, footerY + 49);

    const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.96);
    const base64 = jpegDataUrl.split(",")[1];
    const binaryStr = atob(base64);
    const imgBytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      imgBytes[i] = binaryStr.charCodeAt(i);
    }

    const pdfW = width;
    const pdfH = height;
    const encoder = new TextEncoder();

    const obj1 = encoder.encode("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    const obj2 = encoder.encode("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
    const obj3 = encoder.encode(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfW} ${pdfH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
    );
    const obj4Header = encoder.encode(
      `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
    );
    const obj4Footer = encoder.encode("\nendstream\nendobj\n");
    const contentStream = `q\n${pdfW} 0 0 ${pdfH} 0 0 cm\n/Im0 Do\nQ\n`;
    const obj5 = encoder.encode(
      `5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
    );

    const header = encoder.encode("%PDF-1.4\n");
    const parts: Uint8Array[] = [header, obj1, obj2, obj3, obj4Header, imgBytes, obj4Footer, obj5];

    const offsets: number[] = [];
    let pos = header.length;
    offsets[1] = pos;
    pos += obj1.length;
    offsets[2] = pos;
    pos += obj2.length;
    offsets[3] = pos;
    pos += obj3.length;
    offsets[4] = pos;
    pos += obj4Header.length + imgBytes.length + obj4Footer.length;
    offsets[5] = pos;
    pos += obj5.length;

    const xrefStart = pos;
    const pad = (n: number) => String(n).padStart(10, "0");
    const xref = encoder.encode(
      `xref\n0 6\n0000000000 65535 f \n${pad(offsets[1])} 00000 n \n${pad(offsets[2])} 00000 n \n${pad(offsets[3])} 00000 n \n${pad(offsets[4])} 00000 n \n${pad(offsets[5])} 00000 n \ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
    );
    parts.push(xref);

    const totalLen = parts.reduce((sum, p) => sum + p.length, 0);
    const pdfBytes = new Uint8Array(totalLen);
    let offset = 0;
    for (const part of parts) {
      pdfBytes.set(part, offset);
      offset += part.length;
    }

    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${cleanFilename}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setNotice({
      type: "ok",
      text: `Downloaded "${cleanFilename}.pdf" in Landscape orientation cropped strictly to the outer gold border!`,
    });
  }

  function handlePrintLandscape() {
    const originalTitle = document.title;
    document.title = `${institutionName.replace(/\s+/g, "_")}_Faculty_Examinations_Landscape`;
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.title = originalTitle;
      }, 600);
    }, 60);
  }

  function studentName(id: string) {
    const student = students.find((item) => item.id === id);
    return student?.full_name || student?.admission_no || "Unknown student";
  }

  function studentAdmission(id: string) {
    return students.find((item) => item.id === id)?.admission_no || "—";
  }

  function studentClassLabel(id: string) {
    const student = students.find((item) => item.id === id);
    if (!student?.class_id) return "—";
    const cls = classes.find((c) => c.id === student.class_id);
    if (!cls) return "—";
    return `${cls.name}${cls.section ? ` (${cls.section})` : ""}`;
  }

  function examName(id: string) {
    return examinations.find((item) => item.id === id)?.name || "Unknown examination";
  }

  function percentageTone(pct: number) {
    if (pct >= 75) return "high";
    if (pct >= 50) return "mid";
    return "low";
  }

  function letterGrade(pct: number) {
    if (pct >= 90) return "A+";
    if (pct >= 80) return "A";
    if (pct >= 70) return "B";
    if (pct >= 60) return "C";
    if (pct >= 50) return "D";
    return "F";
  }

  const visibleStudents =
    assignedClassIds.length > 0
      ? students.filter((s) => s.class_id && assignedClassIds.includes(s.class_id))
      : students;

  const formAvailableStudents = selectedClassId
    ? visibleStudents.filter((s) => s.class_id === selectedClassId)
    : visibleStudents;

  const filteredResults = results.filter((r) => {
    const st = students.find((s) => s.id === r.student_id);
    if (
      assignedClassIds.length > 0 &&
      (!st?.class_id || !assignedClassIds.includes(st.class_id))
    ) {
      return false;
    }
    if (selectedExamId && r.examination_id !== selectedExamId) return false;
    if (selectedClassId && st?.class_id !== selectedClassId) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      const hay = [
        studentName(r.student_id),
        studentAdmission(r.student_id),
        examName(r.examination_id),
        r.subject,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const averagePercentage =
    filteredResults.length > 0
      ? (
          filteredResults.reduce((sum, r) => {
            const total = Number(r.total_marks) || 1;
            return sum + (Number(r.obtained_marks) / total) * 100;
          }, 0) / filteredResults.length
        ).toFixed(1)
      : "0.0";

  if (!authorized) {
    return (
      <div style={{ padding: 40, background: "#faf8f3", minHeight: "100vh", color: "#5c4d3c" }}>
        Verifying faculty portal access...
      </div>
    );
  }

  return (
    <div style={pageShell} className="zte-shell">
      <style>{`
        .zte-shell, .zte-shell * {
          box-sizing: border-box;
        }
        .zte-kpi-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          margin-top: 18px;
        }
        @media (min-width: 768px) {
          .zte-kpi-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 14px;
          }
        }
        .zte-filter-bar {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
          background: #faf6ed;
          border: 1px solid #eadec6;
          border-radius: 12px;
          padding: 14px;
          margin-bottom: 14px;
        }
        @media (min-width: 768px) {
          .zte-filter-bar {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            padding: 16px;
          }
        }
        .zte-edit-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
        }
        @media (min-width: 640px) {
          .zte-edit-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1024px) {
          .zte-edit-grid {
            grid-template-columns: repeat(5, minmax(0, 1fr));
          }
        }
        .zte-btn-group {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          width: 100%;
        }
        @media (min-width: 640px) {
          .zte-btn-group {
            width: auto;
          }
        }
        .zte-desktop-table {
          display: none;
        }
        .zte-mobile-cards {
          display: grid;
          gap: 10px;
        }
        @media (min-width: 768px) {
          .zte-desktop-table {
            display: block;
            width: 100%;
            overflow-x: auto;
            -webkit-overflow-scrolling: touch;
          }
          .zte-mobile-cards {
            display: none;
          }
        }
        @media print {
          @page {
            size: landscape;
            margin: 0;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          .zamora-global-back-bar,
          .no-print {
            display: none !important;
          }
          .zte-shell {
            padding: 0 !important;
            background: #ffffff !important;
          }
          #printable-teacher-card {
            border: 2px solid #b68d40 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            padding: 16px !important;
          }
          .zte-desktop-table {
            display: block !important;
            overflow: visible !important;
          }
          .zte-mobile-cards {
            display: none !important;
          }
          #printable-teacher-card table {
            min-width: 0 !important;
            width: 100% !important;
          }
        }
      `}</style>

      <div style={containerStyle}>
        {/* LUXURY HERO HEADER */}
        <header style={headerCard} className="no-print">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14 }}>
            <div style={{ minWidth: 0, flex: "1 1 260px" }}>
              <div style={eyebrowBadge}>
                <Sparkles size={13} /> {institutionName.toUpperCase()} FACULTY EXAMINATION PORTAL
              </div>
              <h1 style={titleStyle}>Teacher Examinations & Marks</h1>
              <p style={subtitleStyle}>
                Welcome, <strong>{teacherName}</strong>. View your class Date Sheets and enter or upload MCQs, Theory, Obtained, and Total marks across multiple subjects at once.
              </p>
            </div>
            <div className="zte-btn-group">
              <button
                type="button"
                onClick={() => setActiveTab(activeTab === "marks" ? "datesheet" : "marks")}
                style={goldOutlineBtn}
              >
                {activeTab === "marks" ? (
                  <>
                    <Calendar size={16} /> View Date Sheets ({suggestedScheduleItems.length})
                  </>
                ) : (
                  <>
                    <BookOpen size={16} /> Enter / Upload Marks
                  </>
                )}
              </button>
              <Link href="/teacher-dashboard" style={backBtn}>
                <ArrowLeft size={16} /> Teacher Dashboard
              </Link>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="zte-kpi-grid">
            <div style={kpiBox}>
              <span style={kpiLabel}>Assigned Classes</span>
              <strong style={kpiValue}>{loading ? "—" : classes.length}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Scheduled Papers</span>
              <strong style={kpiValue}>{loading ? "—" : suggestedScheduleItems.length}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Recorded Marks</span>
              <strong style={kpiValue}>{loading ? "—" : filteredResults.length}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Class Average</span>
              <strong style={kpiValue}>{loading ? "—" : `${averagePercentage}%`}</strong>
            </div>
          </div>
        </header>

        {notice && (
          <div
            className="no-print"
            role="status"
            style={{
              ...noticeBanner,
              background: notice.type === "ok" ? "#f4fbf7" : "#fff5f5",
              borderColor: notice.type === "ok" ? "#b7dec8" : "#f1c2c2",
              color: notice.type === "ok" ? "#1e5b3f" : "#992626",
            }}
          >
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              style={{ border: 0, background: "transparent", color: "inherit", fontWeight: 700, fontSize: 18, cursor: "pointer" }}
              aria-label="Close notice"
            >
              ×
            </button>
          </div>
        )}

        {/* TAB SWITCHER BAR */}
        <div className="no-print" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setActiveTab("marks")}
            style={activeTab === "marks" ? goldPrimaryBtn : goldOutlineBtn}
          >
            <BookOpen size={16} /> Marks Entry & Excel Sync
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("datesheet")}
            style={activeTab === "datesheet" ? goldPrimaryBtn : goldOutlineBtn}
          >
            <Calendar size={16} /> Class Date Sheets ({suggestedScheduleItems.length})
          </button>
        </div>

        {/* SHARED EXAMINATION & CLASS FILTER + MULTI-SUBJECT / EXCEL */}
        <section style={cardStyle} className="no-print">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14, marginBottom: 14 }}>
            <div style={{ minWidth: 0, flex: "1 1 260px" }}>
              <h2 style={sectionHeading}>
                <Layers size={20} color="#b68d40" style={{ flexShrink: 0 }} />
                <span>
                  {activeTab === "marks"
                    ? "Step 1: Select Examination, Class & Subjects"
                    : "Filter Class Examination Date Sheet"}
                </span>
              </h2>
              <p style={mutedText}>
                {activeTab === "marks"
                  ? "Select your Examination, Class, and multiple subjects below to enter marks on-page or download an offline Excel marks sheet."
                  : "Select an Examination and Class to inspect scheduled exam dates, timings, and room allocations."}
              </p>
            </div>

            {activeTab === "marks" && (
              <div className="zte-btn-group">
                <button
                  type="button"
                  onClick={handleDownloadExcelSheet}
                  style={excelBtn}
                >
                  <Download size={16} /> Download Excel ({selectedSubjects.length} Subj)
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingExcel}
                  style={goldPrimaryBtn}
                >
                  <Upload size={16} />
                  {uploadingExcel ? "Uploading..." : "Choose File & Upload"}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleExcelFileUpload}
                  style={{ display: "none" }}
                />
              </div>
            )}
          </div>

          <div className="zte-filter-bar">
            <label style={labelStyle}>
              Active Examination
              <select
                value={selectedExamId}
                onChange={(e) => {
                  setSelectedExamId(e.target.value);
                  if (!editingResultId) setFormExamId(e.target.value);
                }}
                style={inputStyle}
              >
                <option value="">All Examinations</option>
                {examinations.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.name} {exam.academic_year ? `(${exam.academic_year})` : ""}
                  </option>
                ))}
              </select>
            </label>

            <label style={labelStyle}>
              Class / Section
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                style={inputStyle}
              >
                <option value="">All Assigned Classes</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} {cls.section ? `- ${cls.section}` : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {activeTab === "marks" && (
            <div style={multiSelectBox}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: "#2b2115" }}>
                  Select Multiple Subjects ({selectedSubjects.length} selected):
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <button
                    type="button"
                    onClick={handleSelectAllScheduled}
                    style={miniGoldBtn}
                  >
                    Select All Scheduled
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSubjects(allAvailableSubjects)}
                    style={miniOutlineBtn}
                  >
                    Select All ({allAvailableSubjects.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSubjects([])}
                    style={miniOutlineBtn}
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                {allAvailableSubjects.map((subjName) => {
                  const isSelected = selectedSubjects.some(
                    (s) => s.toLowerCase() === subjName.toLowerCase()
                  );
                  return (
                    <button
                      key={subjName}
                      type="button"
                      onClick={() => toggleSubjectSelection(subjName)}
                      style={isSelected ? suggestionPillActive : suggestionPill}
                    >
                      {isSelected && <Check size={12} style={{ marginRight: 4, verticalAlign: "-1px" }} />}
                      {subjName}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, paddingTop: 10, borderTop: "1px dashed #e2cfa4" }}>
                <input
                  type="text"
                  value={customSubjectInput}
                  onChange={(e) => setCustomSubjectInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCustomSubject();
                    }
                  }}
                  placeholder="Type custom subject name to add..."
                  style={{ ...inputStyle, marginTop: 0, flex: "1 1 220px" }}
                />
                <button
                  type="button"
                  onClick={handleAddCustomSubject}
                  style={goldOutlineBtn}
                >
                  <Plus size={15} /> Add Subject
                </button>
              </div>
            </div>
          )}
        </section>

        {activeTab === "marks" ? (
          <>
            {/* ALL-SUBJECTS MARKS ENTRY FORM */}
            <section style={cardStyle} className="no-print">
              <div style={{ marginBottom: 14 }}>
                <h2 style={sectionHeading}>
                  {editingResultId
                    ? "Edit Student Subject Marks"
                    : `Step 2: Enter Marks for All Selected Subjects (${selectedSubjects.length})`}
                </h2>
                <p style={mutedText}>
                  Pick a Student and enter <strong>MCQs Marks</strong>, <strong>Theory Marks</strong>, auto-summed <strong>Obtained Marks</strong>, and <strong>Total Marks</strong> across all selected subjects.
                </p>
              </div>

              <form onSubmit={handleSaveAllSubjects}>
                <div className="zte-filter-bar" style={{ background: "transparent", border: 0, padding: 0 }}>
                  <label style={labelStyle}>
                    Examination
                    <select
                      value={formExamId}
                      onChange={(e) => setFormExamId(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="">Auto / Default Examination</option>
                      {examinations.map((exam) => (
                        <option key={exam.id} value={exam.id}>
                          {exam.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={labelStyle}>
                    Student ({formAvailableStudents.length})
                    <select
                      required
                      value={formStudentId}
                      onChange={(e) => setFormStudentId(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="">Select Student</option>
                      {formAvailableStudents.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.full_name || "Unnamed"} ({st.admission_no})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {editingResultId ? (
                  <div className="zte-edit-grid">
                    <label style={labelStyle}>
                      Subject
                      <input
                        required
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value)}
                        style={inputStyle}
                      />
                    </label>
                    <label style={labelStyle}>
                      MCQs Marks
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={editMcqs}
                        onChange={(e) => handleEditMcqsChange(e.target.value)}
                        style={inputStyle}
                      />
                    </label>
                    <label style={labelStyle}>
                      Theory Marks
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={editTheory}
                        onChange={(e) => handleEditTheoryChange(e.target.value)}
                        style={inputStyle}
                      />
                    </label>
                    <label style={labelStyle}>
                      Obtained Marks
                      <input
                        required
                        type="number"
                        min="0"
                        step="any"
                        value={editObtained}
                        onChange={(e) => setEditObtained(e.target.value)}
                        style={inputStyle}
                      />
                    </label>
                    <label style={labelStyle}>
                      Total Marks
                      <input
                        required
                        type="number"
                        min="1"
                        step="any"
                        value={editTotal}
                        onChange={(e) => setEditTotal(e.target.value)}
                        style={inputStyle}
                      />
                    </label>
                  </div>
                ) : selectedSubjects.length === 0 ? (
                  <div style={{ padding: "18px", background: "#faf6ed", borderRadius: 12, border: "1px dashed #dccfb8", color: "#6d5c46", fontSize: 13.5 }}>
                    Select one or more subjects in <strong>Step 1</strong> above to enter marks here.
                  </div>
                ) : (
                  <div style={{ width: "100%", overflowX: "auto", border: "1px solid #eadec6", borderRadius: 12 }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
                      <thead>
                        <tr style={{ background: "#f7f2e7" }}>
                          <th style={thStyle}>Subject</th>
                          <th style={thStyle}>MCQs Marks</th>
                          <th style={thStyle}>Theory Marks</th>
                          <th style={thStyle}>Obtained Marks</th>
                          <th style={thStyle}>Total Marks</th>
                          <th style={thStyle}>Remove</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedSubjects.map((subj) => {
                          const d = subjectDrafts[subj] || {
                            mcqs: "",
                            theory: "",
                            obtained: "",
                            total: "100",
                          };
                          return (
                            <tr key={subj}>
                              <td style={tdStyle}>
                                <span style={subjectPill}>{subj}</span>
                              </td>
                              <td style={tdStyle}>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={d.mcqs}
                                  onChange={(e) => updateDraftField(subj, "mcqs", e.target.value)}
                                  placeholder="MCQs"
                                  style={{ ...inputStyle, marginTop: 0, minHeight: 36, padding: "6px 10px" }}
                                />
                              </td>
                              <td style={tdStyle}>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={d.theory}
                                  onChange={(e) => updateDraftField(subj, "theory", e.target.value)}
                                  placeholder="Theory"
                                  style={{ ...inputStyle, marginTop: 0, minHeight: 36, padding: "6px 10px" }}
                                />
                              </td>
                              <td style={tdStyle}>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={d.obtained}
                                  onChange={(e) => updateDraftField(subj, "obtained", e.target.value)}
                                  placeholder="Auto / Manual"
                                  style={{ ...inputStyle, marginTop: 0, minHeight: 36, padding: "6px 10px", fontWeight: 700 }}
                                />
                              </td>
                              <td style={tdStyle}>
                                <input
                                  type="number"
                                  min="1"
                                  step="any"
                                  value={d.total}
                                  onChange={(e) => updateDraftField(subj, "total", e.target.value)}
                                  placeholder="100"
                                  style={{ ...inputStyle, marginTop: 0, minHeight: 36, padding: "6px 10px" }}
                                />
                              </td>
                              <td style={tdStyle}>
                                <button
                                  type="button"
                                  onClick={() => toggleSubjectSelection(subj)}
                                  style={iconDeleteBtn}
                                  title={`Remove ${subj}`}
                                >
                                  <X size={14} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                  <button type="submit" disabled={saving} style={goldPrimaryBtn}>
                    <Plus size={16} />
                    {saving
                      ? "Saving..."
                      : editingResultId
                      ? "Update Marks"
                      : `Save All ${selectedSubjects.length} Subject Marks`}
                  </button>
                  {editingResultId && (
                    <button type="button" onClick={cancelSingleEdit} style={backBtn}>
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </section>

            {/* RECORDED CLASS RESULTS TABLE */}
            <section style={cardStyle} id="printable-teacher-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
                <div>
                  <h2 style={{ ...sectionHeading, margin: 0 }}>
                    Class Examination Results ({filteredResults.length})
                  </h2>
                  <p style={{ ...mutedText, marginTop: 4 }}>
                    {selectedExam ? selectedExam.name : "All Examinations"} •{" "}
                    {selectedClassObj
                      ? `${selectedClassObj.name}${selectedClassObj.section ? ` (${selectedClassObj.section})` : ""}`
                      : "All Assigned Classes"}
                  </p>
                </div>

                <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <div style={{ position: "relative", width: 220 }}>
                    <Search
                      size={15}
                      color="#8c7a64"
                      style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }}
                    />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search student or subject..."
                      style={{ ...inputStyle, marginTop: 0, paddingLeft: 34 }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadLandscapePdf}
                    style={pdfBtn}
                  >
                    <FileDown size={16} /> Download Landscape PDF
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintLandscape}
                    style={goldOutlineBtn}
                  >
                    <Printer size={16} /> Print Landscape
                  </button>
                </div>
              </div>

              {loading ? (
                <p style={mutedText}>Loading class results...</p>
              ) : filteredResults.length === 0 ? (
                <div style={{ padding: "26px 12px", textAlign: "center", color: "#7c6b56" }}>
                  <FileSpreadsheet size={28} color="#b68d40" style={{ marginBottom: 8 }} />
                  <p style={{ margin: 0, fontWeight: 600 }}>No results found for this filter.</p>
                  <p style={{ margin: "4px 0 0", fontSize: 13 }}>
                    Enter marks above or upload a completed Excel sheet via <strong>Choose File & Upload</strong>.
                  </p>
                </div>
              ) : (
                <>
                  <div className="zte-desktop-table">
                    <table style={tableStyle}>
                      <thead>
                        <tr style={{ background: "#f7f2e7" }}>
                          <th style={thStyle}>Student</th>
                          <th style={thStyle}>Class</th>
                          <th style={thStyle}>Subject</th>
                          <th style={thStyle}>MCQs</th>
                          <th style={thStyle}>Theory</th>
                          <th style={thStyle}>Obtained</th>
                          <th style={thStyle}>Total</th>
                          <th style={thStyle}>Grade</th>
                          <th style={thStyle} className="no-print">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredResults.map((row) => {
                          const pct =
                            (Number(row.obtained_marks) / (Number(row.total_marks) || 1)) * 100;
                          const tone = percentageTone(pct);
                          const mcqsVal = row.mcqs_marks ?? 0;
                          const theoryVal = row.theory_marks ?? row.obtained_marks;
                          return (
                            <tr key={row.id}>
                              <td style={tdStyle}>
                                <strong>{studentName(row.student_id)}</strong>
                                <div style={{ fontSize: 11.5, color: "#7a6850" }}>
                                  {studentAdmission(row.student_id)}
                                </div>
                              </td>
                              <td style={tdStyle}>{studentClassLabel(row.student_id)}</td>
                              <td style={tdStyle}>
                                <span style={subjectPill}>{row.subject}</span>
                              </td>
                              <td style={tdStyle}>{mcqsVal}</td>
                              <td style={tdStyle}>{theoryVal}</td>
                              <td style={tdStyle}>
                                <strong>{row.obtained_marks}</strong>
                              </td>
                              <td style={tdStyle}>{row.total_marks}</td>
                              <td style={tdStyle}>
                                <span
                                  style={{
                                    ...pctBadge,
                                    ...(tone === "high"
                                      ? pctHigh
                                      : tone === "mid"
                                      ? pctMid
                                      : pctLow),
                                  }}
                                >
                                  {pct.toFixed(1)}% ({letterGrade(pct)})
                                </span>
                              </td>
                              <td style={tdStyle} className="no-print">
                                <div style={{ display: "flex", gap: 6 }}>
                                  <button
                                    type="button"
                                    onClick={() => startSingleEdit(row)}
                                    style={iconActionBtn}
                                    title="Edit result"
                                  >
                                    <Edit3 size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteResult(row)}
                                    disabled={deletingId === row.id}
                                    style={iconDeleteBtn}
                                    title="Delete result"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="zte-mobile-cards no-print">
                    {filteredResults.map((row) => {
                      const pct =
                        (Number(row.obtained_marks) / (Number(row.total_marks) || 1)) * 100;
                      const tone = percentageTone(pct);
                      const mcqsVal = row.mcqs_marks ?? 0;
                      const theoryVal = row.theory_marks ?? row.obtained_marks;
                      return (
                        <div key={row.id} style={mobileResultCard}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                            <div style={{ minWidth: 0 }}>
                              <strong style={{ fontSize: 15, color: "#2b2115", display: "block" }}>
                                {studentName(row.student_id)}
                              </strong>
                              <span style={{ fontSize: 12, color: "#7a6850" }}>
                                {studentAdmission(row.student_id)} • {studentClassLabel(row.student_id)}
                              </span>
                            </div>
                            <span
                              style={{
                                ...pctBadge,
                                ...(tone === "high"
                                  ? pctHigh
                                  : tone === "mid"
                                  ? pctMid
                                  : pctLow),
                              }}
                            >
                              {pct.toFixed(1)}% ({letterGrade(pct)})
                            </span>
                          </div>

                          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginTop: 10, padding: "8px 10px", background: "#faf6ed", borderRadius: 10, border: "1px solid #eadec6", fontSize: 12 }}>
                            <div>
                              <span style={{ color: "#7a6850", display: "block", fontSize: 10.5 }}>MCQs</span>
                              <strong>{mcqsVal}</strong>
                            </div>
                            <div>
                              <span style={{ color: "#7a6850", display: "block", fontSize: 10.5 }}>Theory</span>
                              <strong>{theoryVal}</strong>
                            </div>
                            <div>
                              <span style={{ color: "#7a6850", display: "block", fontSize: 10.5 }}>Obtained</span>
                              <strong>{row.obtained_marks}</strong>
                            </div>
                            <div>
                              <span style={{ color: "#7a6850", display: "block", fontSize: 10.5 }}>Total</span>
                              <strong>{row.total_marks}</strong>
                            </div>
                          </div>

                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, paddingTop: 8, borderTop: "1px solid #efe7d8", gap: 8, flexWrap: "wrap" }}>
                            <span style={subjectPill}>{row.subject}</span>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => startSingleEdit(row)}
                                style={iconActionBtn}
                                title="Edit result"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteResult(row)}
                                disabled={deletingId === row.id}
                                style={iconDeleteBtn}
                                title="Delete result"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          </>
        ) : (
          /* TAB 2: SCHEDULED CLASS DATE SHEET */
          <section style={cardStyle} id="printable-teacher-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
              <div>
                <h2 style={{ ...sectionHeading, margin: 0 }}>
                  Examination Date Sheet ({suggestedScheduleItems.length} Papers)
                </h2>
                <p style={{ ...mutedText, marginTop: 4 }}>
                  {selectedExam ? selectedExam.name : "All Examinations"} •{" "}
                  {selectedClassObj
                    ? `${selectedClassObj.name}${selectedClassObj.section ? ` (${selectedClassObj.section})` : ""}`
                    : "All Assigned Classes"}
                </p>
              </div>

              <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  onClick={handleDownloadLandscapePdf}
                  style={pdfBtn}
                >
                  <FileDown size={16} /> Download Landscape PDF
                </button>
                <button
                  type="button"
                  onClick={handlePrintLandscape}
                  style={goldOutlineBtn}
                >
                  <Printer size={16} /> Print Landscape
                </button>
              </div>
            </div>

            {suggestedScheduleItems.length === 0 ? (
              <div style={{ padding: "26px 12px", textAlign: "center", color: "#7c6b56" }}>
                <Calendar size={28} color="#b68d40" style={{ marginBottom: 8 }} />
                <p style={{ margin: 0, fontWeight: 600 }}>No exam papers scheduled for this filter yet.</p>
              </div>
            ) : (
              <div style={{ width: "100%", overflowX: "auto" }}>
                <table style={tableStyle}>
                  <thead>
                    <tr style={{ background: "#f7f2e7" }}>
                      <th style={thStyle}>Exam Date</th>
                      <th style={thStyle}>Subject</th>
                      <th style={thStyle}>Class</th>
                      <th style={thStyle}>Timing</th>
                      <th style={thStyle}>Room / Hall</th>
                      <th style={thStyle}>Total Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suggestedScheduleItems.map((item) => {
                      const cls = classes.find((c) => c.id === item.class_id);
                      return (
                        <tr key={item.id}>
                          <td style={tdStyle}>
                            <strong>{item.exam_date || "TBA"}</strong>
                          </td>
                          <td style={tdStyle}>
                            <span style={subjectPill}>{item.subject_name}</span>
                          </td>
                          <td style={tdStyle}>
                            {cls ? `${cls.name}${cls.section ? ` (${cls.section})` : ""}` : "All Classes"}
                          </td>
                          <td style={tdStyle}>
                            {item.start_time && item.end_time
                              ? `${item.start_time} – ${item.end_time}`
                              : item.start_time || "As Scheduled"}
                          </td>
                          <td style={tdStyle}>{item.room_no || "Main Hall"}</td>
                          <td style={tdStyle}>
                            <strong>{item.total_marks || 100}</strong>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

// --- ZAMORA PEARL & GOLD LUXURY STYLES ---
const pageShell: React.CSSProperties = {
  minHeight: "100vh",
  width: "100%",
  maxWidth: "100vw",
  overflowX: "hidden",
  background: "linear-gradient(180deg, #faf8f3 0%, #f3ede0 100%)",
  color: "#2b2115",
  padding: "16px 12px 56px",
  fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
};

const containerStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: 1240,
  minWidth: 0,
  margin: "0 auto",
  display: "grid",
  gap: 18,
};

const headerCard: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: "20px 16px",
  boxShadow: "0 10px 30px rgba(84, 63, 30, 0.06)",
};

const eyebrowBadge: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "5px 11px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#8f6922",
  fontSize: 10.5,
  fontWeight: 700,
  letterSpacing: 0.9,
  marginBottom: 8,
  maxWidth: "100%",
};

const titleStyle: React.CSSProperties = {
  margin: "0 0 6px",
  fontSize: "clamp(22px, 5.5vw, 28px)",
  fontWeight: 800,
  color: "#2b2115",
  lineHeight: 1.2,
  overflowWrap: "anywhere",
};

const subtitleStyle: React.CSSProperties = {
  margin: 0,
  color: "#6d5c46",
  fontSize: 14,
  lineHeight: 1.5,
};

const kpiBox: React.CSSProperties = {
  minWidth: 0,
  background: "#faf6ed",
  border: "1px solid #eadec6",
  borderRadius: 12,
  padding: "12px 13px",
  display: "flex",
  flexDirection: "column",
  gap: 4,
};

const kpiLabel: React.CSSProperties = {
  fontSize: 11.5,
  color: "#7a6850",
  fontWeight: 600,
};

const kpiValue: React.CSSProperties = {
  fontSize: 20,
  color: "#2b2115",
  fontWeight: 800,
};

const cardStyle: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: "20px 16px",
  boxShadow: "0 8px 24px rgba(84, 63, 30, 0.05)",
};

const multiSelectBox: React.CSSProperties = {
  background: "#faf6ed",
  border: "1px solid #eadec6",
  borderRadius: 12,
  padding: "14px",
};

const sectionHeading: React.CSSProperties = {
  margin: "0 0 6px",
  fontSize: 18,
  fontWeight: 700,
  color: "#2b2115",
  display: "flex",
  alignItems: "center",
  gap: 8,
  lineHeight: 1.25,
};

const mutedText: React.CSSProperties = {
  margin: 0,
  fontSize: 13.5,
  color: "#6d5c46",
  lineHeight: 1.45,
};

const labelStyle: React.CSSProperties = {
  display: "block",
  minWidth: 0,
  fontSize: 12,
  fontWeight: 600,
  color: "#4a3b28",
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  maxWidth: "100%",
  boxSizing: "border-box",
  padding: "9px 11px",
  marginTop: 5,
  border: "1px solid #dccfb8",
  borderRadius: 10,
  background: "#ffffff",
  color: "#2b2115",
  fontSize: 13.5,
  minHeight: 40,
};

const goldPrimaryBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 15px",
  borderRadius: 10,
  border: "1px solid #9f782d",
  background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
  color: "#ffffff",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const pdfBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 13px",
  borderRadius: 10,
  border: "1px solid #8a3a2b",
  background: "#fdf2f0",
  color: "#7a2c1e",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  minHeight: 42,
};

const goldOutlineBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 13px",
  borderRadius: 10,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const excelBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 13px",
  borderRadius: 10,
  border: "1px solid #2b6e49",
  background: "#eef8f2",
  color: "#1f5939",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  minHeight: 42,
};

const backBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 13px",
  borderRadius: 10,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  fontWeight: 600,
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const miniGoldBtn: React.CSSProperties = {
  padding: "4px 10px",
  borderRadius: 8,
  border: "1px solid #9f782d",
  background: "#f7f0df",
  color: "#7d5b1b",
  fontSize: 11.5,
  fontWeight: 700,
  cursor: "pointer",
};

const miniOutlineBtn: React.CSSProperties = {
  padding: "4px 10px",
  borderRadius: 8,
  border: "1px solid #dccfb8",
  background: "#ffffff",
  color: "#5c4d3c",
  fontSize: 11.5,
  fontWeight: 600,
  cursor: "pointer",
};

const suggestionPill: React.CSSProperties = {
  padding: "5px 11px",
  borderRadius: 999,
  border: "1px solid #e2cfa4",
  background: "#ffffff",
  color: "#6b4f26",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};

const suggestionPillActive: React.CSSProperties = {
  padding: "5px 11px",
  borderRadius: 999,
  border: "1px solid #9f782d",
  background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
  color: "#ffffff",
  fontSize: 12,
  fontWeight: 700,
  cursor: "pointer",
};

const iconActionBtn: React.CSSProperties = {
  padding: "7px 9px",
  borderRadius: 8,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const iconDeleteBtn: React.CSSProperties = {
  padding: "7px 9px",
  borderRadius: 8,
  border: "1px solid #f0caca",
  background: "#fff4f4",
  color: "#a82828",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const noticeBanner: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "13px 14px",
  borderRadius: 12,
  border: "1px solid",
  fontSize: 13.5,
  fontWeight: 600,
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  minWidth: 740,
};

const thStyle: React.CSSProperties = {
  padding: "10px 9px",
  textAlign: "left",
  fontSize: 12,
  fontWeight: 700,
  color: "#5c4d3c",
  borderBottom: "1px solid #e4d7be",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: "10px 9px",
  fontSize: 13,
  color: "#2b2115",
  borderBottom: "1px solid #f0e8d8",
};

const subjectPill: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 10px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#735318",
  fontWeight: 700,
  fontSize: 12,
};

const pctBadge: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 10px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 700,
  whiteSpace: "nowrap",
};

const pctHigh: React.CSSProperties = {
  background: "#e7f6ee",
  border: "1px solid #b7dec8",
  color: "#1e5b3f",
};

const pctMid: React.CSSProperties = {
  background: "#fdf5e4",
  border: "1px solid #e5cfa0",
  color: "#8a621b",
};

const pctLow: React.CSSProperties = {
  background: "#fff2f2",
  border: "1px solid #f0c4c4",
  color: "#9e2626",
};

const mobileResultCard: React.CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e6dcc8",
  borderRadius: 14,
  padding: "14px",
};
