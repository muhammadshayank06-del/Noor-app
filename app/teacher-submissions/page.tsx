
"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import {
  ClipboardCheck,
  Loader2,
  Search,
  BookOpen,
  Save,
  RefreshCw,
  MessageSquare,
  Users,
  CheckCircle2,
  Clock,
  AlertCircle,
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

const statusColors: Record<SubmissionStatus, string> = {
  not_submitted: "bg-red-50 text-red-700",
  submitted: "bg-blue-50 text-blue-700",
  late: "bg-amber-50 text-amber-700",
  reviewed: "bg-green-50 text-green-700",
  returned: "bg-purple-50 text-purple-700",
};

export default function TeacherSubmissionsPage() {
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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
          .select("role")
          .eq("id", user.id)
          .single();

        if (profileError || profile?.role !== "teacher") {
          window.location.href = "/dashboard";
          return;
        }

        const { data: teacher, error: teacherError } = await client
          .from("teachers")
          .select("id")
          .eq("profile_id", user.id)
          .single();

        if (teacherError || !teacher) {
          throw new Error("Your teacher profile could not be found.");
        }

        const { data: timetable, error: timetableError } = await client
          .from("timetable")
          .select("class_id")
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
            .in("id", classIds)
            .order("name"),
          client
            .from("homework")
            .select(
              "id,title,description,class_id,subject,due_date,created_at"
            )
            .in("class_id", classIds)
            .order("created_at", { ascending: false }),
        ]);

        if (classError) throw classError;
        if (homeworkError) throw homeworkError;

        if (active) {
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
      if (!client || !selectedHomeworkId) {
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
  }, [client, selectedHomeworkId, homework]);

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
    if (!client || !selectedHomeworkId || !selectedHomework?.class_id) return;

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
        .single();

      if (teacherError || !teacher || teacher.id !== teacherId) {
        throw new Error("Your teacher account could not be verified.");
      }

      const { data: timetable, error: timetableError } = await client
        .from("timetable")
        .select("class_id")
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
            .eq("id", existing.id);

          if (deleteError) throw deleteError;
        }
      } else {
        const payload = {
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
            .eq("id", existing.id);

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
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="animate-spin text-emerald-700" size={32} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-emerald-700">
            <ClipboardCheck size={23} />
            <span className="text-sm font-semibold">TEACHER SERVICES</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl">
            Student Submissions
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review homework, check missing work, and provide feedback.
          </p>
        </div>

        <button
          onClick={() => window.location.reload()}
          className="flex items-center justify-center gap-2 rounded-xl border border-emerald-100 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800 shadow-sm hover:bg-emerald-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {message}
        </div>
      )}

      {homework.length === 0 ? (
        <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-sm">
          <BookOpen className="mx-auto mb-3 text-emerald-600" size={38} />
          <h2 className="text-lg font-bold text-slate-800">
            No Homework Available
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Homework for your assigned classes will appear here.
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Select Homework
            </label>
            <select
              value={selectedHomeworkId}
              onChange={(e) => setSelectedHomeworkId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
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
              <div className="mt-3 rounded-xl bg-emerald-50 p-3">
                <p className="font-semibold text-emerald-900">
                  {selectedHomework.title}
                </p>
                <p className="mt-1 text-xs text-emerald-800">
                  {selectedHomework.subject || "No subject"}
                  {" · "}
                  {selectedClass?.name || "Class"}
                  {selectedClass?.section
                    ? ` (${selectedClass.section})`
                    : ""}
                </p>
                {selectedHomework.due_date && (
                  <p className="mt-1 text-xs text-emerald-700">
                    Due date: {selectedHomework.due_date}
                  </p>
                )}
                {selectedHomework.description && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                    {selectedHomework.description}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <Users className="mb-2 text-emerald-600" size={21} />
              <p className="text-2xl font-bold text-slate-800">
                {counts.total}
              </p>
              <p className="text-xs text-slate-500">Total Students</p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <CheckCircle2 className="mb-2 text-blue-600" size={21} />
              <p className="text-2xl font-bold text-slate-800">
                {counts.submitted}
              </p>
              <p className="text-xs text-slate-500">Submitted</p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <AlertCircle className="mb-2 text-red-600" size={21} />
              <p className="text-2xl font-bold text-slate-800">
                {counts.missing}
              </p>
              <p className="text-xs text-slate-500">Not Submitted</p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <ClipboardCheck className="mb-2 text-purple-600" size={21} />
              <p className="text-2xl font-bold text-slate-800">
                {counts.reviewed}
              </p>
              <p className="text-xs text-slate-500">Reviewed</p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={18}
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student name or admission number..."
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-500"
            >
              <option value="all">All Statuses</option>
              <option value="not_submitted">Not Submitted</option>
              <option value="submitted">Submitted</option>
              <option value="late">Late</option>
              <option value="reviewed">Reviewed</option>
              <option value="returned">Returned</option>
            </select>
          </div>

          {students.length === 0 ? (
            <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-sm text-slate-500">
              No students are assigned to this homework class.
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-sm text-slate-500">
              No students match your search or status filter.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredStudents.map((student) => {
                const draft = drafts[student.id] || {
                  status: "not_submitted" as SubmissionStatus,
                  submission_text: "",
                  feedback: "",
                  marks: "",
                };

                return (
                  <div
                    key={student.id}
                    className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm"
                  >
                    <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="font-bold text-slate-800">
                          {student.full_name || "Unnamed Student"}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Admission No: {student.admission_no}
                        </p>
                      </div>

                      <span
                        className={`w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${
                          statusColors[draft.status]
                        }`}
                      >
                        {statusLabels[draft.status]}
                      </span>
                    </div>

                    <div className="space-y-4 p-4">
                      <div>
                        <label className="mb-2 block text-xs font-semibold text-slate-600">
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
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-2 block text-xs font-semibold text-slate-600">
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
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-500"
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
                          <label className="mb-2 block text-xs font-semibold text-slate-600">
                            Marks
                          </label>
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
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-600">
                          <MessageSquare size={15} />
                          Teacher Feedback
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
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="flex justify-end">
                        <button
                          onClick={() => saveSubmission(student)}
                          disabled={savingId === student.id}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                        >
                          {savingId === student.id ? (
                            <Loader2 className="animate-spin" size={17} />
                          ) : (
                            <Save size={17} />
                          )}
                          {savingId === student.id
                            ? "Saving..."
                            : "Save Submission"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <div className="pb-4 text-center text-xs text-slate-400">
        ZAMORA · Teacher Services
      </div>
    </div>
  );
}
