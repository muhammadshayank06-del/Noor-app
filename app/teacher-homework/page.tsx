
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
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

export default function TeacherHomeworkPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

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
        .select("role")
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

      const { data: teacher, error: teacherError } = await client
        .from("teachers")
        .select("id")
        .eq("profile_id", user.id)
        .maybeSingle();

      if (teacherError) throw teacherError;

      if (!teacher) {
        throw new Error("Your teacher profile could not be found.");
      }

      setTeacherId(teacher.id);

      const { data: timetable, error: timetableError } = await client
        .from("timetable")
        .select("class_id")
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
        .in("class_id", classIds)
        .order("created_at", { ascending: false });

      if (homeworkError) throw homeworkError;

      setHomework((homeworkData ?? []) as Homework[]);
    } catch (err) {
      console.error("Teacher homework error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load homework."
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

    if (!client) {
      setError("Database connection is not configured.");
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
        .select("role")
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
        .maybeSingle();

      if (teacherError) throw teacherError;

      if (!teacher || teacher.id !== teacherId) {
        throw new Error("Teacher account verification failed.");
      }

      // Verify that the selected class is still assigned to this teacher.
      const { data: assignment, error: assignmentError } = await client
        .from("timetable")
        .select("id")
        .eq("teacher_id", teacher.id)
        .eq("class_id", classId)
        .limit(1)
        .maybeSingle();

      if (assignmentError) throw assignmentError;

      if (!assignment) {
        throw new Error("You are not assigned to this class.");
      }

      const { error: insertError } = await client
        .from("homework")
        .insert({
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
        err instanceof Error
          ? err.message
          : "Unable to create homework."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteHomework(id: string) {
    const client = supabase;

    if (!client) return;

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
        .maybeSingle();

      if (teacherError) throw teacherError;

      if (!teacher || teacher.id !== teacherId) {
        throw new Error("Teacher verification failed.");
      }

      const { data: item, error: itemError } = await client
        .from("homework")
        .select("id, class_id, assigned_by")
        .eq("id", id)
        .maybeSingle();

      if (itemError) throw itemError;

      if (!item || item.assigned_by !== user.id) {
        throw new Error("You can only delete homework you created.");
      }

      const { data: assignment, error: assignmentError } = await client
        .from("timetable")
        .select("id")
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
        .eq("id", id);

      if (deleteError) throw deleteError;

      setHomework((current) =>
        current.filter((item) => item.id !== id)
      );

      setSuccess("Homework deleted successfully.");
    } catch (err) {
      console.error("Delete homework error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete homework."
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
      <main className="loading">
        <Loader2 size={38} className="spinner" />
        <p>Loading homework...</p>

        <style jsx>{`
          .loading {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 12px;
            background: #f4f8f6;
            color: #31574c;
            font-family: Arial, sans-serif;
          }

          .spinner {
            animation: spin 1s linear infinite;
          }

          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </main>
    );
  }

  return (
    <main className="page">
      <header className="topbar">
        <Link href="/teacher-dashboard" className="back-button">
          <ArrowLeft size={18} />
          Dashboard
        </Link>

        <div className="brand">
          <BookOpen size={24} />
          <strong>ZAMORA</strong>
        </div>
      </header>

      <section className="hero">
        <div>
          <span className="eyebrow">TEACHER SERVICES</span>
          <h1>Homework & Assignments</h1>
          <p>
            Create homework and assignments for your assigned classes.
          </p>
        </div>

        <div className="hero-icon">
          <ClipboardList size={48} />
        </div>
      </section>

      {error && (
        <div className="message error">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="message success">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      {classes.length === 0 ? (
        <section className="empty">
          <AlertCircle size={35} />
          <h2>No assigned classes</h2>
          <p>
            Your administrator must assign at least one class through
            the timetable before you can create homework.
          </p>
        </section>
      ) : (
        <>
          <section className="form-card">
            <div className="section-title">
              <div className="section-icon">
                <Plus size={21} />
              </div>
              <div>
                <h2>Create Homework</h2>
                <p>Prepare a new assignment for your students.</p>
              </div>
            </div>

            <form onSubmit={createHomework}>
              <div className="form-grid">
                <label>
                  Homework Title *
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="e.g. Chapter 3 Exercise"
                    required
                    maxLength={150}
                  />
                </label>

                <label>
                  Subject *
                  <input
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                    placeholder="e.g. English"
                    required
                    maxLength={100}
                  />
                </label>

                <label>
                  Assigned Class *
                  <select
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

                <label>
                  Due Date
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                  />
                </label>

                <label className="full">
                  Instructions / Description
                  <textarea
                    value={description}
                    onChange={(event) =>
                      setDescription(event.target.value)
                    }
                    placeholder="Write homework instructions for students..."
                    rows={4}
                  />
                </label>
              </div>

              <button className="submit-button" type="submit" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 size={17} className="spinner" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus size={18} />
                    Create Homework
                  </>
                )}
              </button>
            </form>
          </section>

          <section className="list-section">
            <div className="section-title list-heading">
              <div>
                <h2>My Homework</h2>
                <p>
                  {homework.length} assignment
                  {homework.length === 1 ? "" : "s"} in your assigned classes
                </p>
              </div>
              <div className="list-icon">
                <BookOpen size={22} />
              </div>
            </div>

            <div className="filters">
              <div className="search-box">
                <Search size={18} />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search homework or subject..."
                />
              </div>

              <select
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
              <div className="empty-list">
                <ClipboardList size={35} />
                <h3>No homework found</h3>
                <p>
                  Create a homework assignment or change your search filters.
                </p>
              </div>
            ) : (
              <div className="homework-grid">
                {filteredHomework.map((item) => (
                  <article className="homework-card" key={item.id}>
                    <div className="card-top">
                      <span className="subject-badge">
                        {item.subject}
                      </span>

                      <button
                        className="delete-button"
                        onClick={() => void deleteHomework(item.id)}
                        disabled={deleting === item.id}
                        title="Delete homework"
                        aria-label={`Delete ${item.title}`}
                      >
                        {deleting === item.id ? (
                          <Loader2 size={17} className="spinner" />
                        ) : (
                          <Trash2 size={17} />
                        )}
                      </button>
                    </div>

                    <h3>{item.title}</h3>

                    <p className="description">
                      {item.description || "No additional instructions."}
                    </p>

                    <div className="meta">
                      <span>
                        <BookOpen size={15} />
                        {getClassName(item.class_id)}
                      </span>

                      <span>
                        <Calendar size={15} />
                        {item.due_date
                          ? new Date(
                              `${item.due_date}T00:00:00`
                            ).toLocaleDateString()
                          : "No due date"}
                      </span>

                      <span>
                        <Clock size={15} />
                        Created{" "}
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <Link
                      href="/teacher-submissions"
                      className="submissions-link"
                    >
                      View student submissions
                      <ArrowLeft size={15} className="arrow-right" />
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <footer>
        © 2026 ZAMORA · School & College Management
      </footer>

      <style jsx>{`
        * {
          box-sizing: border-box;
        }

        .page {
          min-height: 100vh;
          padding: 24px;
          background: #f4f8f6;
          color: #193d32;
          font-family: Arial, Helvetica, sans-serif;
        }

        .topbar {
          max-width: 1150px;
          margin: 0 auto 25px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .back-button {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          border: 1px solid #dce7e1;
          border-radius: 10px;
          background: white;
          color: #31574c;
          font-size: 13px;
          font-weight: 700;
          text-decoration: none;
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #174c3d;
          letter-spacing: 1.5px;
        }

        .hero {
          max-width: 1150px;
          min-height: 170px;
          margin: 0 auto 23px;
          padding: 30px 35px;
          border-radius: 20px;
          background: linear-gradient(115deg, #174c3d, #28765d);
          color: white;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
        }

        .eyebrow {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
          color: #d3e9dd;
        }

        .hero h1 {
          margin: 12px 0 8px;
          font-size: clamp(23px, 4vw, 32px);
        }

        .hero p {
          margin: 0;
          color: #e0eee8;
          font-size: 13px;
          line-height: 1.6;
        }

        .hero-icon {
          width: 85px;
          height: 85px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          background: rgba(255,255,255,0.12);
        }

        .form-card,
        .list-section,
        .message,
        .empty {
          max-width: 1150px;
          margin-left: auto;
          margin-right: auto;
        }

        .form-card {
          margin-bottom: 28px;
          padding: 25px;
          border: 1px solid #e5eee8;
          border-radius: 18px;
          background: white;
          box-shadow: 0 5px 20px rgba(24,65,48,0.035);
        }

        .section-title {
          display: flex;
          align-items: center;
          gap: 13px;
          margin-bottom: 22px;
        }

        .section-icon,
        .list-icon {
          width: 44px;
          height: 44px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 13px;
          background: #e9f8ef;
          color: #16794b;
        }

        .section-title h2 {
          margin: 0;
          font-size: 19px;
        }

        .section-title p {
          margin: 6px 0 0;
          color: #87958e;
          font-size: 12px;
        }

        .form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 17px;
        }

        label {
          display: flex;
          flex-direction: column;
          gap: 8px;
          color: #456356;
          font-size: 12px;
          font-weight: 700;
        }

        input,
        select,
        textarea {
          width: 100%;
          min-width: 0;
          padding: 12px 13px;
          border: 1px solid #dfe9e3;
          border-radius: 10px;
          outline: none;
          background: #fbfdfb;
          color: #244c3e;
          font-family: inherit;
          font-size: 13px;
        }

        input:focus,
        select:focus,
        textarea:focus {
          border-color: #28765d;
          box-shadow: 0 0 0 3px rgba(40,118,93,0.09);
        }

        textarea {
          resize: vertical;
          line-height: 1.6;
        }

        .full {
          grid-column: 1 / -1;
        }

        .submit-button {
          margin-top: 20px;
          padding: 12px 19px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          border: 0;
          border-radius: 10px;
          background: #174c3d;
          color: white;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }

        .submit-button:disabled {
          opacity: 0.65;
          cursor: wait;
        }

        .list-section {
          margin-bottom: 35px;
        }

        .list-heading {
          justify-content: space-between;
        }

        .list-heading h2 {
          margin: 0;
          font-size: 21px;
        }

        .list-heading p {
          margin: 6px 0 0;
          color: #87958e;
          font-size: 12px;
        }

        .filters {
          display: grid;
          grid-template-columns: 1fr 240px;
          gap: 12px;
          margin-bottom: 17px;
        }

        .search-box {
          display: flex;
          align-items: center;
          gap: 9px;
          padding-left: 12px;
          border: 1px solid #dfe9e3;
          border-radius: 10px;
          background: white;
          color: #87958e;
        }

        .search-box input {
          border: 0;
          background: transparent;
          box-shadow: none;
        }

        .homework-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 15px;
        }

        .homework-card {
          min-width: 0;
          padding: 20px;
          border: 1px solid #e5eee8;
          border-radius: 16px;
          background: white;
        }

        .card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .subject-badge {
          padding: 7px 10px;
          border-radius: 8px;
          background: #eaf5ef;
          color: #28765d;
          font-size: 11px;
          font-weight: 700;
        }

        .delete-button {
          width: 35px;
          height: 35px;
          border: 0;
          border-radius: 9px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #fff0f0;
          color: #c34d4d;
          cursor: pointer;
        }

        .delete-button:disabled {
          opacity: 0.6;
        }

        .homework-card h3 {
          margin: 17px 0 9px;
          color: #244c3e;
          font-size: 16px;
          overflow-wrap: anywhere;
        }

        .description {
          min-height: 38px;
          margin: 0;
          color: #829088;
          font-size: 12px;
          line-height: 1.7;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .meta {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-top: 18px;
          padding-top: 15px;
          border-top: 1px solid #edf2ee;
        }

        .meta span {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #718078;
          font-size: 11px;
        }

        .submissions-link {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-top: 17px;
          padding-top: 13px;
          border-top: 1px solid #edf2ee;
          color: #28765d;
          font-size: 12px;
          font-weight: 700;
          text-decoration: none;
        }

        .arrow-right {
          transform: rotate(180deg);
        }

        .submissions-link:hover {
          color: #174c3d;
        }

        .empty,
        .empty-list {
          padding: 38px 20px;
          border: 1px dashed #d8e6dd;
          border-radius: 16px;
          background: white;
          text-align: center;
          color: #28765d;
        }

        .empty h2,
        .empty-list h3 {
          margin: 12px 0 8px;
          color: #244c3e;
        }

        .empty p,
        .empty-list p {
          max-width: 440px;
          margin: 0 auto;
          color: #87958e;
          font-size: 13px;
          line-height: 1.7;
        }

        .message {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 13px 16px;
          margin-bottom: 16px;
          border-radius: 10px;
          font-size: 13px;
          line-height: 1.5;
        }

        .error {
          background: #fff0f0;
          color: #b83e3e;
        }

        .success {
          background: #eaf8ef;
          color: #16794b;
        }

        .spinner {
          animation: spin 1s linear infinite;
        }

        footer {
          max-width: 1150px;
          margin: 35px auto 0;
          padding: 20px 0;
          border-top: 1px solid #e2ebe5;
          color: #829088;
          text-align: center;
          font-size: 11px;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 700px) {
          .page {
            padding: 15px;
          }

          .hero {
            padding: 24px 19px;
          }

          .hero-icon {
            width: 58px;
            height: 58px;
          }

          .hero-icon :global(svg) {
            width: 34px;
            height: 34px;
          }

          .form-card {
            padding: 18px;
          }

          .form-grid {
            grid-template-columns: 1fr;
            gap: 14px;
          }

          .full {
            grid-column: auto;
          }

          .filters {
            grid-template-columns: 1fr;
          }

          .homework-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 380px) {
          .brand {
            font-size: 13px;
          }

          .back-button {
            padding: 9px 10px;
            font-size: 11px;
          }

          .hero h1 {
            font-size: 21px;
          }
        }
      `}</style>
    </main>
  );
}
