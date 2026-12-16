
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

export default function HomeworkPage() {
  const router = useRouter();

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

  const [selectedHomework, setSelectedHomework] = useState<Homework | null>(null);
  const [drafts, setDrafts] = useState<Record<string, SubmissionDraft>>({});
  const [savingStudent, setSavingStudent] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [submissionLoading, setSubmissionLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [authorized, setAuthorized] = useState(false);

  async function verifyAdmin() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      return false;
    }

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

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

  useEffect(() => {
    let active = true;

    async function initialize() {
      const isAdmin = await verifyAdmin();

      if (!active) return;

      if (isAdmin) {
        setAuthorized(true);
        await loadData();
      } else {
        setLoading(false);
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [router]);

  async function loadData() {
    if (!supabase) return;

    setLoading(true);

    const [classResult, homeworkResult] = await Promise.all([
      supabase
        .from("classes")
        .select("id, name, section")
        .order("name"),

      supabase
        .from("homework")
        .select("*")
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
  }

  async function addHomework(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase) return;

    const isAdmin = await verifyAdmin();
    if (!isAdmin) return;

    if (!title.trim() || !subject.trim() || !classId) {
      setNotice("Please enter the title, subject and select a class.");
      return;
    }

    setSaving(true);
    setNotice("");

    const { error } = await supabase.from("homework").insert({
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
      await loadData();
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

    if (!supabase || !editingId) return;

    const isAdmin = await verifyAdmin();
    if (!isAdmin) return;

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
      .eq("id", editingId);

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Homework updated successfully!");
      cancelEditing();
      await loadData();
    }

    setSaving(false);
  }

  async function deleteHomework(id: string) {
    if (!supabase) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this homework?"
    );

    if (!confirmed) return;

    const isAdmin = await verifyAdmin();
    if (!isAdmin) return;

    const { error } = await supabase
      .from("homework")
      .delete()
      .eq("id", id);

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

      setHomework((previous) =>
        previous.filter((item) => item.id !== id)
      );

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
    if (!supabase) return;

    const isAdmin = await verifyAdmin();
    if (!isAdmin) return;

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

    const { data: submissionData, error: submissionError } =
      await supabase
        .from("homework_submissions")
        .select("*")
        .eq("homework_id", item.id)
        .in("student_id", studentList.map((student) => student.id));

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
            marks:
              record.marks === null ? "" : String(record.marks),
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
    if (!supabase || !selectedHomework) return;

    const isAdmin = await verifyAdmin();
    if (!isAdmin) return;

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
      }

      setNotice(`Not submitted status saved for ${student.full_name || student.admission_no}.`);
      await openSubmissions(selectedHomework);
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

    const result = existing
      ? await supabase
          .from("homework_submissions")
          .update(submissionData)
          .eq("id", existing.id)
      : await supabase
          .from("homework_submissions")
          .insert(submissionData);

    if (result.error) {
      setNotice(result.error.message);
    } else {
      setNotice(
        `Submission saved for ${student.full_name || student.admission_no}.`
      );
      await openSubmissions(selectedHomework);
    }

    setSavingStudent(null);
  }

  const filteredHomework = homework.filter((item) => {
    const query = search.toLowerCase();

    return (
      item.title.toLowerCase().includes(query) ||
      item.subject.toLowerCase().includes(query) ||
      getClassName(item.class_id).toLowerCase().includes(query)
    );
  });

  const submittedCount = submissions.filter(
    (item) => item.status !== "returned"
  ).length;

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "11px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    boxSizing: "border-box",
    fontSize: "14px",
  };

  const buttonStyle: React.CSSProperties = {
    padding: "10px 16px",
    border: 0,
    borderRadius: "7px",
    fontWeight: 600,
    cursor: "pointer",
  };

  if (!authorized) {
    return <div style={{ padding: 30 }}>Verifying administrator access...</div>;
  }

  return (
    <main style={{ padding: "24px", maxWidth: "1100px", margin: "auto" }}>
      <h1 style={{ fontSize: "28px", fontWeight: 700 }}>
        Homework Management
      </h1>

      <p style={{ color: "#64748b", marginBottom: "24px" }}>
        Assign homework and manage student submissions.
      </p>

      {notice && (
        <div
          role="status"
          style={{
            background: "#eff6ff",
            color: "#1e40af",
            padding: "12px",
            borderRadius: "8px",
            marginBottom: "18px",
          }}
        >
          {notice}
        </div>
      )}

      <section style={panelStyle}>
        <h2 style={headingStyle}>Assign New Homework</h2>

        <form onSubmit={addHomework}>
          <div style={gridStyle}>
            <label>
              <strong>Homework Title *</strong>
              <input
                style={inputStyle}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter homework title"
                required
              />
            </label>

            <label>
              <strong>Subject *</strong>
              <input
                style={inputStyle}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Mathematics"
                required
              />
            </label>

            <label>
              <strong>Select Class *</strong>
              <select
                style={inputStyle}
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
            </label>

            <label>
              <strong>Due Date</strong>
              <input
                style={inputStyle}
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </label>
          </div>

          <label style={{ display: "block", marginTop: "16px" }}>
            <strong>Description / Instructions</strong>
            <textarea
              style={{ ...inputStyle, minHeight: "100px", resize: "vertical" }}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write homework details and instructions..."
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            style={{
              ...buttonStyle,
              marginTop: "18px",
              background: "#1d4ed8",
              color: "white",
            }}
          >
            {saving ? "Saving..." : "Assign Homework"}
          </button>
        </form>
      </section>

      <section style={panelStyle}>
        <h2 style={headingStyle}>Assigned Homework</h2>

        <input
          style={{ ...inputStyle, marginTop: "16px", marginBottom: "18px" }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title, subject or class..."
        />

        {loading ? (
          <p>Loading homework...</p>
        ) : filteredHomework.length === 0 ? (
          <p>No homework found.</p>
        ) : (
          <div style={gridStyle}>
            {filteredHomework.map((item) => (
              <article key={item.id} style={cardStyle}>
                {editingId === item.id ? (
                  <form onSubmit={saveHomework}>
                    <h3>Edit Homework</h3>

                    <label>
                      <strong>Title *</strong>
                      <input
                        style={inputStyle}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        required
                      />
                    </label>

                    <label style={blockLabelStyle}>
                      <strong>Subject *</strong>
                      <input
                        style={inputStyle}
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value)}
                        required
                      />
                    </label>

                    <label style={blockLabelStyle}>
                      <strong>Class *</strong>
                      <select
                        style={inputStyle}
                        value={editClassId}
                        onChange={(e) => setEditClassId(e.target.value)}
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
                    </label>

                    <label style={blockLabelStyle}>
                      <strong>Due Date</strong>
                      <input
                        style={inputStyle}
                        type="date"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                      />
                    </label>

                    <label style={blockLabelStyle}>
                      <strong>Description</strong>
                      <textarea
                        style={{ ...inputStyle, minHeight: "90px" }}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                      />
                    </label>

                    <div style={actionsStyle}>
                      <button
                        type="submit"
                        disabled={saving}
                        style={{ ...buttonStyle, background: "#1d4ed8", color: "white" }}
                      >
                        {saving ? "Saving..." : "Save Changes"}
                      </button>

                      <button
                        type="button"
                        onClick={cancelEditing}
                        style={{ ...buttonStyle, background: "#e5e7eb" }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <h3 style={{ fontSize: "18px", fontWeight: 700 }}>
                      {item.title}
                    </h3>

                    <p><strong>Subject:</strong> {item.subject}</p>
                    <p><strong>Class:</strong> {getClassName(item.class_id)}</p>
                    <p><strong>Due Date:</strong> {item.due_date || "Not set"}</p>

                    {item.description && (
                      <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                        {item.description}
                      </p>
                    )}

                    <div style={actionsStyle}>
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        style={{ ...buttonStyle, background: "#dbeafe", color: "#1d4ed8" }}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => void deleteHomework(item.id)}
                        style={{ ...buttonStyle, background: "#fee2e2", color: "#b91c1c" }}
                      >
                        Delete
                      </button>

                      <button
                        type="button"
                        onClick={() => void openSubmissions(item)}
                        style={{ ...buttonStyle, background: "#dcfce7", color: "#166534" }}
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

      {selectedHomework && (
        <section style={panelStyle}>
          <h2 style={headingStyle}>Student Submissions</h2>

          <p>
            <strong>Homework:</strong> {selectedHomework.title}
          </p>
          <p>
            <strong>Class:</strong> {getClassName(selectedHomework.class_id)}
          </p>

          <p>
            <strong>Students:</strong> {students.length}
            {" | "}
            <strong>Recorded submissions:</strong> {submissions.length}
          </p>

          <button
            type="button"
            onClick={() => {
              setSelectedHomework(null);
              setStudents([]);
              setSubmissions([]);
              setDrafts({});
            }}
            style={{ ...buttonStyle, background: "#e5e7eb", marginBottom: 16 }}
          >
            Close Submissions
          </button>

          {submissionLoading ? (
            <p>Loading students and submissions...</p>
          ) : students.length === 0 ? (
            <p>No students found in this class.</p>
          ) : (
            <div style={{ display: "grid", gap: 16 }}>
              {students.map((student) => {
                const draft = drafts[student.id] || emptyDraft;

                return (
                  <article key={student.id} style={cardStyle}>
                    <h3 style={{ marginTop: 0 }}>
                      {student.full_name || "Unnamed Student"}
                    </h3>

                    <p>
                      <strong>Admission No:</strong> {student.admission_no}
                    </p>

                    <label style={blockLabelStyle}>
                      <strong>Submission Status</strong>
                      <select
                        style={inputStyle}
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
                    </label>

                    <label style={blockLabelStyle}>
                      <strong>Submission Details</strong>
                      <textarea
                        style={{ ...inputStyle, minHeight: 75 }}
                        value={draft.submission_text}
                        onChange={(e) =>
                          updateDraft(student.id, "submission_text", e.target.value)
                        }
                        placeholder="Enter submission details..."
                      />
                    </label>

                    <label style={blockLabelStyle}>
                      <strong>Feedback</strong>
                      <textarea
                        style={{ ...inputStyle, minHeight: 75 }}
                        value={draft.feedback}
                        onChange={(e) =>
                          updateDraft(student.id, "feedback", e.target.value)
                        }
                        placeholder="Enter teacher feedback..."
                      />
                    </label>

                    <label style={blockLabelStyle}>
                      <strong>Marks</strong>
                      <input
                        style={inputStyle}
                        type="number"
                        min="0"
                        step="0.01"
                        value={draft.marks}
                        onChange={(e) =>
                          updateDraft(student.id, "marks", e.target.value)
                        }
                        placeholder="Enter marks"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={savingStudent === student.id}
                      onClick={() => void saveStudentSubmission(student)}
                      style={{
                        ...buttonStyle,
                        marginTop: 14,
                        background: "#1d4ed8",
                        color: "white",
                      }}
                    >
                      {savingStudent === student.id ? "Saving..." : "Save Student Record"}
                    </button>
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

const panelStyle: React.CSSProperties = {
  background: "white",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 20,
  marginBottom: 24,
};

const headingStyle: React.CSSProperties = {
  fontSize: 20,
  fontWeight: 700,
};

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
  gap: 16,
  marginTop: 18,
};

const cardStyle: React.CSSProperties = {
  border: "1px solid #e5e7eb",
  borderRadius: 10,
  padding: 16,
};

const blockLabelStyle: React.CSSProperties = {
  display: "block",
  marginTop: 12,
};

const actionsStyle: React.CSSProperties = {
  display: "flex",
  gap: 8,
  flexWrap: "wrap",
  marginTop: 14,
};
