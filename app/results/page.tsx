"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  FileDown,
  FileSpreadsheet,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Upload,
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

export default function ResultsPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [schedules, setSchedules] = useState<ExamSchedule[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [hasSplitColumns, setHasSplitColumns] = useState(true);

  // Active Filter & Excel Sync Context
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [defaultSubjectForTemplate, setDefaultSubjectForTemplate] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Manual Entry / Edit Form State (with MCQs + Theory + Obtained + Total)
  const [editingResultId, setEditingResultId] = useState<string | null>(null);
  const [formExamId, setFormExamId] = useState("");
  const [formStudentId, setFormStudentId] = useState("");
  const [subject, setSubject] = useState("");
  const [mcqsMarks, setMcqsMarks] = useState("");
  const [theoryMarks, setTheoryMarks] = useState("");
  const [totalMarks, setTotalMarks] = useState("100");
  const [obtainedMarks, setObtainedMarks] = useState("");

  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingExcel, setUploadingExcel] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState(false);

  async function verifyAdmin() {
    if (!supabase) {
      setNotice({ type: "err", text: "Supabase is not configured." });
      setLoading(false);
      return false;
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    return true;
  }

  async function loadData() {
    if (!supabase) {
      setNotice({ type: "err", text: "Supabase is not configured." });
      setLoading(false);
      return;
    }

    const [classRes, examRes, scheduleRes, studentRes] = await Promise.all([
      supabase.from("classes").select("id, name, section").order("name"),
      supabase
        .from("examinations")
        .select("id, name, class_id, academic_year")
        .order("created_at", { ascending: false }),
      supabase
        .from("exam_schedules")
        .select("id, examination_id, class_id, subject_name, total_marks")
        .order("exam_date", { ascending: true }),
      supabase
        .from("students")
        .select("id, full_name, admission_no, class_id")
        .order("full_name"),
    ]);

    // Try loading with mcqs_marks & theory_marks; fallback cleanly if SQL migration hasn't run yet
    let splitSupported = true;
    let loadedResults: ExamResult[] = [];
    let resultsErrorMessage: string | null = null;

    const primaryRes = await supabase
      .from("exam_results")
      .select(
        "id, examination_id, student_id, subject, mcqs_marks, theory_marks, total_marks, obtained_marks"
      )
      .order("created_at", { ascending: false });

    if (primaryRes.error && primaryRes.error.message.includes("column")) {
      splitSupported = false;
      const fallbackRes = await supabase
        .from("exam_results")
        .select("id, examination_id, student_id, subject, total_marks, obtained_marks")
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
          "Could not load examination results.",
      });
    } else {
      const loadedExams = examRes.data || [];
      const loadedSchedules = scheduleRes.data || [];
      setClasses(classRes.data || []);
      setExaminations(loadedExams);
      setSchedules(loadedSchedules);
      setStudents(studentRes.data || []);
      setResults(loadedResults);

      if (!selectedExamId && loadedExams.length > 0) {
        const firstExamId = loadedExams[0].id;
        setSelectedExamId(firstExamId);
        setFormExamId(firstExamId);
        const firstSubj = loadedSchedules.find((s) => s.examination_id === firstExamId);
        if (firstSubj) {
          setDefaultSubjectForTemplate(firstSubj.subject_name);
          setTotalMarks(String(firstSubj.total_marks || 100));
        }
      }
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function initialize() {
      const isAdmin = await verifyAdmin();
      if (!active) return;
      if (isAdmin) {
        setAuthorized(true);
        await loadData();
      }
    }
    void initialize();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  // Auto-sum Obtained Marks whenever MCQs or Theory changes
  function handleMcqsChange(val: string) {
    setMcqsMarks(val);
    const m = val.trim() === "" ? 0 : Number(val);
    const t = theoryMarks.trim() === "" ? 0 : Number(theoryMarks);
    if (Number.isFinite(m) && Number.isFinite(t) && (val.trim() !== "" || theoryMarks.trim() !== "")) {
      setObtainedMarks(String(m + t));
    }
  }

  function handleTheoryChange(val: string) {
    setTheoryMarks(val);
    const m = mcqsMarks.trim() === "" ? 0 : Number(mcqsMarks);
    const t = val.trim() === "" ? 0 : Number(val);
    if (Number.isFinite(m) && Number.isFinite(t) && (mcqsMarks.trim() !== "" || val.trim() !== "")) {
      setObtainedMarks(String(m + t));
    }
  }

  function resetForm() {
    setEditingResultId(null);
    setFormExamId(selectedExamId || (examinations[0]?.id ?? ""));
    setFormStudentId("");
    setSubject("");
    setMcqsMarks("");
    setTheoryMarks("");
    setTotalMarks("100");
    setObtainedMarks("");
  }

  function handleEditResult(row: ExamResult) {
    setEditingResultId(row.id);
    setFormExamId(row.examination_id);
    setFormStudentId(row.student_id);
    setSubject(row.subject);
    setMcqsMarks(row.mcqs_marks != null ? String(row.mcqs_marks) : "0");
    setTheoryMarks(row.theory_marks != null ? String(row.theory_marks) : String(row.obtained_marks));
    setTotalMarks(String(row.total_marks));
    setObtainedMarks(String(row.obtained_marks));
    setNotice({
      type: "ok",
      text: `Editing ${row.subject} marks for ${studentName(row.student_id)}`,
    });
    window.scrollTo({ top: 220, behavior: "smooth" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const total = Number(totalMarks);
    const mcqs = mcqsMarks.trim() === "" ? 0 : Number(mcqsMarks);
    const theory = theoryMarks.trim() === "" ? 0 : Number(theoryMarks);
    const obtained =
      obtainedMarks.trim() !== ""
        ? Number(obtainedMarks)
        : mcqs + theory;

    if (!supabase) {
      setNotice({ type: "err", text: "Supabase is not configured." });
      return;
    }

    if (!formExamId || !formStudentId || !subject.trim()) {
      setNotice({ type: "err", text: "Please select an Examination, Student, and enter a Subject." });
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
        text: "Enter valid marks. MCQs + Theory (Obtained Marks) must be between 0 and Total Marks.",
      });
      return;
    }

    const isAdmin = await verifyAdmin();
    if (!isAdmin) return;

    setSaving(true);
    setNotice(null);

    const basePayload = {
      examination_id: formExamId,
      student_id: formStudentId,
      subject: subject.trim(),
      total_marks: total,
      obtained_marks: obtained,
    };

    const fullPayload = hasSplitColumns
      ? { ...basePayload, mcqs_marks: mcqs, theory_marks: theory }
      : basePayload;

    if (editingResultId) {
      const { error } = await supabase
        .from("exam_results")
        .update(fullPayload)
        .eq("id", editingResultId);

      if (error) {
        setNotice({ type: "err", text: error.message });
      } else {
        setNotice({ type: "ok", text: "Student result updated successfully." });
        resetForm();
        await loadData();
      }
    } else {
      const existing = results.find(
        (r) =>
          r.examination_id === basePayload.examination_id &&
          r.student_id === basePayload.student_id &&
          r.subject.trim().toLowerCase() === basePayload.subject.toLowerCase()
      );

      const res = existing
        ? await supabase
            .from("exam_results")
            .update(
              hasSplitColumns
                ? {
                    mcqs_marks: mcqs,
                    theory_marks: theory,
                    total_marks: total,
                    obtained_marks: obtained,
                  }
                : {
                    total_marks: total,
                    obtained_marks: obtained,
                  }
            )
            .eq("id", existing.id)
        : await supabase.from("exam_results").insert(fullPayload);

      if (res.error) {
        setNotice({ type: "err", text: res.error.message });
      } else {
        setNotice({
          type: "ok",
          text: existing
            ? `Updated existing ${basePayload.subject} result for ${studentName(basePayload.student_id)}.`
            : "Exam result saved successfully.",
        });
        setMcqsMarks("");
        setTheoryMarks("");
        setObtainedMarks("");
        await loadData();
      }
    }

    setSaving(false);
  }

  async function handleDeleteResult(row: ExamResult) {
    if (!supabase) return;
    const confirmed = window.confirm(
      `Delete ${row.subject} result (${row.obtained_marks}/${row.total_marks}) for ${studentName(row.student_id)}?`
    );
    if (!confirmed) return;

    const isAdmin = await verifyAdmin();
    if (!isAdmin) return;

    setDeletingId(row.id);
    setNotice(null);

    const { error } = await supabase.from("exam_results").delete().eq("id", row.id);
    if (error) {
      setNotice({ type: "err", text: error.message });
    } else {
      setNotice({ type: "ok", text: "Exam result deleted." });
      if (editingResultId === row.id) resetForm();
      await loadData();
    }
    setDeletingId(null);
  }

  // --- OFFLINE EXCEL / CSV TEMPLATE DOWNLOAD (WITH MCQs + THEORY + TOTAL + OBTAINED) ---
  function handleDownloadExcelSheet() {
    if (!selectedExam) {
      setNotice({
        type: "err",
        text: "Please select an Examination first before downloading the Excel Result Sheet.",
      });
      return;
    }

    const classLabel = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? `-${selectedClassObj.section}` : ""}`
      : "All-Classes";

    const targetStudents = selectedClassId
      ? students.filter((s) => s.class_id === selectedClassId)
      : students;

    const headers = [
      "Admission_No",
      "Student_Name",
      "Subject",
      "MCQs_Marks",
      "Theory_Marks",
      "Total_Marks",
      "Obtained_Marks",
    ];

    const existingForScope = results.filter((r) => {
      if (r.examination_id !== selectedExam.id) return false;
      if (!selectedClassId) return true;
      const st = students.find((s) => s.id === r.student_id);
      return st?.class_id === selectedClassId;
    });

    const rows: string[][] = [];

    if (existingForScope.length > 0) {
      for (const r of existingForScope) {
        const st = students.find((s) => s.id === r.student_id);
        rows.push([
          `"${(st?.admission_no || "").replace(/"/g, '""')}"`,
          `"${(st?.full_name || "Unnamed Student").replace(/"/g, '""')}"`,
          `"${r.subject.replace(/"/g, '""')}"`,
          String(r.mcqs_marks ?? 0),
          String(r.theory_marks ?? r.obtained_marks),
          String(r.total_marks),
          String(r.obtained_marks),
        ]);
      }

      if (defaultSubjectForTemplate.trim()) {
        const subjClean = defaultSubjectForTemplate.trim();
        const matchedSched = suggestedScheduleItems.find(
          (s) => s.subject_name.toLowerCase() === subjClean.toLowerCase()
        );
        const defaultTotal = matchedSched ? String(matchedSched.total_marks || 100) : "100";

        for (const st of targetStudents) {
          const alreadyListed = existingForScope.some(
            (r) =>
              r.student_id === st.id &&
              r.subject.trim().toLowerCase() === subjClean.toLowerCase()
          );
          if (!alreadyListed) {
            rows.push([
              `"${(st.admission_no || "").replace(/"/g, '""')}"`,
              `"${(st.full_name || "Unnamed Student").replace(/"/g, '""')}"`,
              `"${subjClean.replace(/"/g, '""')}"`,
              "",
              "",
              defaultTotal,
              "",
            ]);
          }
        }
      }
    } else if (targetStudents.length > 0) {
      const subjTyped = defaultSubjectForTemplate.trim();
      const subjectsToExport = subjTyped
        ? [{ subject_name: subjTyped, total_marks: 100 }]
        : suggestedScheduleItems.length > 0
        ? suggestedScheduleItems
        : [{ subject_name: "Mathematics", total_marks: 100 }];

      for (const st of targetStudents) {
        for (const item of subjectsToExport) {
          rows.push([
            `"${(st.admission_no || "").replace(/"/g, '""')}"`,
            `"${(st.full_name || "Unnamed Student").replace(/"/g, '""')}"`,
            `"${item.subject_name.replace(/"/g, '""')}"`,
            "",
            "",
            String(item.total_marks || 100),
            "",
          ]);
        }
      }
    } else {
      rows.push(['"ADM-001"', '"Student Name"', '"Mathematics"', "20", "65", "100", "85"]);
    }

    const csvContent =
      "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedExam.name.replace(/\s+/g, "_")}_${classLabel}_Results.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setNotice({
      type: "ok",
      text: `Downloaded Excel Result Sheet (${classLabel}) with MCQs, Theory, Total & Obtained columns. Fill offline on your laptop, save, and click "Choose File & Upload"!`,
    });
  }

  // --- OFFLINE EXCEL / CSV FILE UPLOAD & AUTO-SYNC ---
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

    if (!selectedExamId) {
      setNotice({
        type: "err",
        text: "Please select an Examination before uploading a Result Sheet file.",
      });
      e.target.value = "";
      return;
    }

    const isAdmin = await verifyAdmin();
    if (!isAdmin) {
      e.target.value = "";
      return;
    }

    setUploadingExcel(true);
    setNotice(null);

    try {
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
          students.find(
            (s) =>
              admNo &&
              s.admission_no &&
              s.admission_no.trim().toLowerCase() === admNo.toLowerCase()
          ) ||
          students.find(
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
            r.examination_id === selectedExamId &&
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
            .eq("id", existing.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("exam_results").insert({
            examination_id: selectedExamId,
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
        text: `Successfully uploaded & updated ${processedCount} student result(s) from "${file.name}"!${
          extraInfo ? ` (${extraInfo})` : ""
        }`,
      });

      await loadData();
    } catch (err: unknown) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to upload result sheet.",
      });
    } finally {
      setUploadingExcel(false);
      e.target.value = "";
    }
  }

  // --- LANDSCAPE EXACT-BORDER RESULT GAZETTE PDF DOWNLOAD ---
  function handleDownloadLandscapeResultPdf() {
    const classLabel = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? ` (${selectedClassObj.section})` : ""}`
      : "All Classes";
    const examTitle = selectedExam
      ? `${selectedExam.name.toUpperCase()} — RESULT GAZETTE`
      : "OFFICIAL EXAMINATION RESULT GAZETTE";
    const academicSession = selectedExam?.academic_year || "2026-2027";
    const cleanFilename = `${selectedExam ? selectedExam.name : "Examination"}_${classLabel}_Results_Landscape`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");

    const rowsToRender = filteredResults;
    const rowHeight = 34;
    const headerBlockHeight = 148;
    const tableHeaderHeight = 34;
    const bodyRowsCount = Math.max(rowsToRender.length, 1);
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
      "ZAMORA INSTITUTE OF EXCELLENCE  •  OFFICIAL EXAMINATION RESULT SHEET",
      width / 2,
      34
    );

    ctx.fillStyle = "#2b2115";
    ctx.font = "800 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(examTitle, width / 2, 64);

    ctx.fillStyle = "#5c4d3c";
    ctx.font = "600 13.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Class: ${classLabel}   |   Session: ${academicSession}   |   Entries: ${rowsToRender.length}   |   Class Avg: ${averagePercentage}%`,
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

    let y = tableTop + tableHeaderHeight;
    if (rowsToRender.length === 0) {
      ctx.fillStyle = "#7c6b56";
      ctx.font = "500 13px system-ui, -apple-system, sans-serif";
      ctx.fillText("No examination results recorded for this filter.", 46, y + 22);
      y += rowHeight;
    } else {
      rowsToRender.forEach((row) => {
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

    const footerY = y + 18;
    ctx.strokeStyle = "#ede2cc";
    ctx.beginPath();
    ctx.moveTo(32, footerY);
    ctx.lineTo(width - 32, footerY);
    ctx.stroke();

    ctx.fillStyle = "#5c4d3c";
    ctx.font = "600 12.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      "Official ZAMORA Academic Record • Verified by Examination Control Office",
      32,
      footerY + 24
    );

    ctx.strokeStyle = "#8a7356";
    ctx.beginPath();
    ctx.moveTo(width - 220, footerY + 34);
    ctx.lineTo(width - 32, footerY + 34);
    ctx.stroke();

    ctx.textAlign = "right";
    ctx.fillText("Controller of Examinations", width - 32, footerY + 49);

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
      text: `Downloaded "${cleanFilename}.pdf" in Landscape orientation cropped strictly to the exact Result Sheet border!`,
    });
  }

  function handlePrintLandscapeResults() {
    const originalTitle = document.title;
    document.title = "ZAMORA_Examination_Results_Landscape";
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

  const selectedExam = examinations.find((e) => e.id === selectedExamId) || null;
  const selectedClassObj = classes.find((c) => c.id === selectedClassId) || null;

  // Smart subject recommendations pulled from Date Sheet + recorded results + ALL standard subjects
  const suggestedScheduleItems = schedules.filter((s) => {
    if (selectedExamId && s.examination_id !== selectedExamId) return false;
    if (selectedClassId && s.class_id && s.class_id !== selectedClassId) return false;
    return true;
  });

  const recommendedSubjects = Array.from(
    new Set([
      ...suggestedScheduleItems.map((s) => s.subject_name.trim()),
      ...results
        .filter((r) => !selectedExamId || r.examination_id === selectedExamId)
        .map((r) => r.subject.trim()),
      ...ALL_STANDARD_SUBJECTS,
    ])
  ).filter(Boolean);

  const formAvailableStudents = selectedClassId
    ? students.filter((s) => s.class_id === selectedClassId)
    : students;

  const filteredResults = results.filter((r) => {
    if (selectedExamId && r.examination_id !== selectedExamId) return false;
    if (selectedClassId) {
      const st = students.find((s) => s.id === r.student_id);
      if (st?.class_id !== selectedClassId) return false;
    }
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
        Verifying administrator access...
      </div>
    );
  }

  return (
    <div style={pageShell} className="zres-shell">
      <style>{`
        .zres-shell, .zres-shell * {
          box-sizing: border-box;
        }
        .zres-kpi-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          margin-top: 18px;
        }
        @media (min-width: 768px) {
          .zres-kpi-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 14px;
          }
        }
        .zres-filter-bar {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
          background: #faf6ed;
          border: 1px solid #eadec6;
          border-radius: 12px;
          padding: 14px;
          margin-bottom: 12px;
        }
        @media (min-width: 768px) {
          .zres-filter-bar {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            padding: 16px;
          }
        }
        .zres-manual-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
        }
        @media (min-width: 640px) {
          .zres-manual-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1024px) {
          .zres-manual-grid {
            grid-template-columns: repeat(7, minmax(0, 1fr));
          }
        }
        .zres-btn-group {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          width: 100%;
        }
        @media (min-width: 640px) {
          .zres-btn-group {
            width: auto;
          }
        }
        .zres-desktop-table {
          display: none;
        }
        .zres-mobile-cards {
          display: grid;
          gap: 10px;
        }
        @media (min-width: 768px) {
          .zres-desktop-table {
            display: block;
            width: 100%;
            overflow-x: auto;
            -webkit-overflow-scrolling: touch;
          }
          .zres-mobile-cards {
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
          .zres-shell {
            padding: 0 !important;
            background: #ffffff !important;
          }
          #printable-results-card {
            border: 2px solid #b68d40 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            padding: 16px !important;
          }
          .zres-desktop-table {
            display: block !important;
            overflow: visible !important;
          }
          .zres-mobile-cards {
            display: none !important;
          }
          #printable-results-card table {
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
                <Sparkles size={13} /> ZAMORA EXAMINATION RESULT CENTER
              </div>
              <h1 style={titleStyle}>Student Examination Results</h1>
              <p style={subtitleStyle}>
                Record MCQs, Theory, Obtained, and Total marks for any subject manually, or download class sheets to update offline on your laptop and upload via Choose File.
              </p>
            </div>
            <div className="zres-btn-group">
              <Link href="/examinations" style={goldOutlineBtn}>
                <Calendar size={16} /> Date Sheets & Exams
              </Link>
              <Link href="/" style={backBtn}>
                <ArrowLeft size={16} /> Admin Overview
              </Link>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="zres-kpi-grid">
            <div style={kpiBox}>
              <span style={kpiLabel}>Filtered Results</span>
              <strong style={kpiValue}>{loading ? "—" : filteredResults.length}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Total Recorded</span>
              <strong style={kpiValue}>{loading ? "—" : results.length}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Average Score</span>
              <strong style={kpiValue}>{loading ? "—" : `${averagePercentage}%`}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Enrolled Students</span>
              <strong style={kpiValue}>{loading ? "—" : students.length}</strong>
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

        {/* SECTION 1: OFFLINE EXCEL SYNC & CLASS/EXAM FILTER */}
        <section style={cardStyle} className="no-print">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14, marginBottom: 16 }}>
            <div style={{ minWidth: 0, flex: "1 1 260px" }}>
              <h2 style={sectionHeading}>
                <FileSpreadsheet size={20} color="#b68d40" style={{ flexShrink: 0 }} />
                <span>Offline Excel Result Sync (Download & Choose File)</span>
              </h2>
              <p style={mutedText}>
                1) Select Exam & Class, 2) Click <strong>Download Excel</strong>, 3) Fill MCQs, Theory & Obtained marks offline on your laptop, 4) Click <strong>Choose File & Upload</strong>.
              </p>
            </div>

            <div className="zres-btn-group">
              <button
                type="button"
                onClick={handleDownloadExcelSheet}
                style={excelBtn}
              >
                <Download size={16} /> Download Excel
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingExcel}
                style={goldPrimaryBtn}
              >
                <Upload size={16} />
                {uploadingExcel ? "Uploading Results..." : "Choose File & Upload"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                onChange={handleExcelFileUpload}
                style={{ display: "none" }}
              />
            </div>
          </div>

          <div className="zres-filter-bar">
            <label style={labelStyle}>
              1. Active Examination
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
              2. Filter by Class / Section
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                style={inputStyle}
              >
                <option value="">All Classes</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} {cls.section ? `- ${cls.section}` : ""}
                  </option>
                ))}
              </select>
            </label>

            <label style={labelStyle}>
              3. Subject for Excel Template (or leave blank for All Scheduled)
              <input
                list="zamora-all-subjects"
                value={defaultSubjectForTemplate}
                onChange={(e) => setDefaultSubjectForTemplate(e.target.value)}
                placeholder="Type any subject or leave blank for all..."
                style={inputStyle}
              />
            </label>
          </div>

          {/* ALL SUBJECTS QUICK-SELECT BAR */}
          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#7a6850" }}>
              All Subjects:
            </span>
            {recommendedSubjects.map((subjName) => {
              const active =
                subject.trim().toLowerCase() === subjName.toLowerCase() ||
                defaultSubjectForTemplate.trim().toLowerCase() === subjName.toLowerCase();
              return (
                <button
                  key={subjName}
                  type="button"
                  onClick={() => {
                    setDefaultSubjectForTemplate(subjName);
                    setSubject(subjName);
                    const sched = suggestedScheduleItems.find(
                      (s) => s.subject_name.toLowerCase() === subjName.toLowerCase()
                    );
                    if (sched) setTotalMarks(String(sched.total_marks || 100));
                  }}
                  style={active ? suggestionPillActive : suggestionPill}
                >
                  {subjName}
                </button>
              );
            })}
          </div>
          <datalist id="zamora-all-subjects">
            {recommendedSubjects.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </section>

        {/* SECTION 2: DIRECT MANUAL RESULT ENTRY & EDITING (MCQs + THEORY + OBTAINED + TOTAL) */}
        <section style={cardStyle} className="no-print">
          <div style={{ marginBottom: 14 }}>
            <h2 style={sectionHeading}>
              {editingResultId ? "Edit Student Result" : "Add / Update Student Result Manually"}
            </h2>
            <p style={mutedText}>
              Type <strong>any subject manually</strong> (or pick from All Subjects above), then enter <strong>MCQs Marks</strong>, <strong>Theory Marks</strong>, <strong>Obtained Marks</strong>, and <strong>Total Marks</strong>.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="zres-manual-grid">
            <label style={labelStyle}>
              Examination
              <select
                required
                value={formExamId}
                onChange={(e) => setFormExamId(e.target.value)}
                style={inputStyle}
              >
                <option value="">Select Exam</option>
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

            <label style={labelStyle}>
              Subject (Manual Entry)
              <input
                required
                list="zamora-all-subjects"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Type any subject..."
                style={inputStyle}
              />
            </label>

            <label style={labelStyle}>
              MCQs Marks
              <input
                type="number"
                min="0"
                step="any"
                value={mcqsMarks}
                onChange={(e) => handleMcqsChange(e.target.value)}
                placeholder="e.g. 20"
                style={inputStyle}
              />
            </label>

            <label style={labelStyle}>
              Theory Marks
              <input
                type="number"
                min="0"
                step="any"
                value={theoryMarks}
                onChange={(e) => handleTheoryChange(e.target.value)}
                placeholder="e.g. 68"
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
                value={obtainedMarks}
                onChange={(e) => setObtainedMarks(e.target.value)}
                placeholder="Auto or manual"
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
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                placeholder="e.g. 100"
                style={inputStyle}
              />
            </label>

            <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
              <button type="submit" disabled={saving} style={goldPrimaryBtn}>
                <Plus size={16} />
                {saving
                  ? "Saving..."
                  : editingResultId
                  ? "Update Student Result"
                  : "Save Student Result"}
              </button>
              {editingResultId && (
                <button type="button" onClick={resetForm} style={backBtn}>
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        {/* SECTION 3: RECORDED RESULTS TABLE & LANDSCAPE EXPORT */}
        <section style={cardStyle} id="printable-results-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
            <div>
              <h2 style={{ ...sectionHeading, margin: 0 }}>
                Published Student Results ({filteredResults.length})
              </h2>
              <p style={{ ...mutedText, marginTop: 4 }}>
                {selectedExam ? selectedExam.name : "All Examinations"} •{" "}
                {selectedClassObj
                  ? `${selectedClassObj.name}${selectedClassObj.section ? ` (${selectedClassObj.section})` : ""}`
                  : "All Classes"}
              </p>
            </div>

            <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <div style={{ position: "relative", width: 230 }}>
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
                onClick={handleDownloadLandscapeResultPdf}
                style={pdfBtn}
              >
                <FileDown size={16} /> Download Landscape PDF
              </button>

              <button
                type="button"
                onClick={handlePrintLandscapeResults}
                style={goldOutlineBtn}
              >
                <Printer size={16} /> Print Landscape
              </button>
            </div>
          </div>

          {loading ? (
            <p style={mutedText}>Loading examination results...</p>
          ) : filteredResults.length === 0 ? (
            <div style={{ padding: "26px 12px", textAlign: "center", color: "#7c6b56" }}>
              <FileSpreadsheet size={28} color="#b68d40" style={{ marginBottom: 8 }} />
              <p style={{ margin: 0, fontWeight: 600 }}>No results match the current filter.</p>
              <p style={{ margin: "4px 0 0", fontSize: 13 }}>
                Add marks manually above or upload a completed Excel sheet via <strong>Choose File & Upload</strong>.
              </p>
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE */}
              <div className="zres-desktop-table">
                <table style={tableStyle}>
                  <thead>
                    <tr style={{ background: "#f7f2e7" }}>
                      <th style={thStyle}>Student</th>
                      <th style={thStyle}>Class</th>
                      <th style={thStyle}>Examination</th>
                      <th style={thStyle}>Subject</th>
                      <th style={thStyle}>MCQs</th>
                      <th style={thStyle}>Theory</th>
                      <th style={thStyle}>Obtained</th>
                      <th style={thStyle}>Total</th>
                      <th style={thStyle}>Percentage & Grade</th>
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
                          <td style={tdStyle}>{examName(row.examination_id)}</td>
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
                                onClick={() => handleEditResult(row)}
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

              {/* MOBILE CARDS */}
              <div className="zres-mobile-cards no-print">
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
                        <div style={{ fontSize: 12.5 }}>
                          <span style={subjectPill}>{row.subject}</span>
                          <span style={{ color: "#7a6850", marginLeft: 8 }}>
                            {examName(row.examination_id)}
                          </span>
                        </div>

                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => handleEditResult(row)}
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

const suggestionPill: React.CSSProperties = {
  padding: "4px 10px",
  borderRadius: 999,
  border: "1px solid #e2cfa4",
  background: "#faf6ed",
  color: "#6b4f26",
  fontSize: 11.5,
  fontWeight: 600,
  cursor: "pointer",
};

const suggestionPillActive: React.CSSProperties = {
  padding: "4px 10px",
  borderRadius: 999,
  border: "1px solid #9f782d",
  background: "#c59b43",
  color: "#ffffff",
  fontSize: 11.5,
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
  minWidth: 780,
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
