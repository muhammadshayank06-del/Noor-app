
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

export default function HomeworkPage() {
  const router = useRouter();

  const [homework, setHomework] = useState<Homework[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);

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

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [authorized, setAuthorized] = useState(false);

  async function verifyAdmin() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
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

    if (profileError || profile?.role !== "admin") {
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
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [router]);

  async function loadData() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    const client = supabase;
    setLoading(true);

    const [classResult, homeworkResult] = await Promise.all([
      client
        .from("classes")
        .select("id, name, section")
        .order("name"),

      client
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

    if (!supabase) {
      setNotice("Supabase is not configured.");
      return;
    }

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

    if (!supabase) {
      setNotice("Supabase is not configured.");
      return;
    }

    const isAdmin = await verifyAdmin();
    if (!isAdmin) return;

    if (!editingId) return;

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
    if (!supabase) {
      setNotice("Supabase is not configured.");
      return;
    }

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
      if (editingId === id) {
        cancelEditing();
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

  const filteredHomework = homework.filter((item) => {
    const query = search.toLowerCase();

    return (
      item.title.toLowerCase().includes(query) ||
      item.subject.toLowerCase().includes(query) ||
      getClassName(item.class_id).toLowerCase().includes(query)
    );
  });

  const inputStyle = {
    width: "100%",
    padding: "11px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    boxSizing: "border-box" as const,
    fontSize: "14px",
  };

  const buttonStyle = {
    padding: "10px 16px",
    border: 0,
    borderRadius: "7px",
    fontWeight: 600,
    cursor: "pointer",
  };

  if (!authorized) {
    return (
      <div style={{ padding: 30 }}>
        Verifying administrator access...
      </div>
    );
  }

  return (
    <main
      style={{
        padding: "24px",
        maxWidth: "1100px",
        margin: "auto",
      }}
    >
      <h1 style={{ fontSize: "28px", fontWeight: 700 }}>
        Homework Management
      </h1>

      <p style={{ color: "#64748b", marginBottom: "24px" }}>
        Assign and manage homework for your students.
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

      <section
        style={{
          background: "white",
          border: "1px solid #e5e7eb",
          borderRadius: "12px",
          padding: "20px",
          marginBottom: "24px",
        }}
      >
        <h2 style={{ fontSize: "20px", fontWeight: 700 }}>
          Assign New Homework
        </h2>

        <form onSubmit={addHomework}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "16px",
              marginTop: "18px",
            }}
          >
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
                    {schoolClass.section
                      ? ` - ${schoolClass.section}`
                      : ""}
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
              style={{
                ...inputStyle,
                minHeight: "100px",
                resize: "vertical",
              }}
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

      <section
        style={{
          background: "white",
          border: "1px solid #e5e7eb",
          borderRadius: "12px",
          padding: "20px",
        }}
      >
        <h2 style={{ fontSize: "20px", fontWeight: 700 }}>
          Assigned Homework
        </h2>

        <input
          style={{
            ...inputStyle,
            marginTop: "16px",
            marginBottom: "18px",
          }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title, subject or class..."
        />

        {loading ? (
          <p>Loading homework...</p>
        ) : filteredHomework.length === 0 ? (
          <p>No homework found.</p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "16px",
            }}
          >
            {filteredHomework.map((item) => (
              <article
                key={item.id}
                style={{
                  border: "1px solid #e5e7eb",
                  borderRadius: "10px",
                  padding: "16px",
                }}
              >
                {editingId === item.id ? (
                  <form onSubmit={saveHomework}>
                    <h3 style={{ fontSize: "18px", fontWeight: 700 }}>
                      Edit Homework
                    </h3>

                    <label>
                      <strong>Homework Title *</strong>
                      <input
                        style={inputStyle}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        required
                      />
                    </label>

                    <label style={{ display: "block", marginTop: "12px" }}>
                      <strong>Subject *</strong>
                      <input
                        style={inputStyle}
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value)}
                        required
                      />
                    </label>

                    <label style={{ display: "block", marginTop: "12px" }}>
                      <strong>Class *</strong>
                      <select
                        style={inputStyle}
                        value={editClassId}
                        onChange={(e) => setEditClassId(e.target.value)}
                        required
                      >
                        <option value="">Choose a class</option>

                        {classes.map((schoolClass) => (
                          <option
                            key={schoolClass.id}
                            value={schoolClass.id}
                          >
                            {schoolClass.name}
                            {schoolClass.section
                              ? ` - ${schoolClass.section}`
                              : ""}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label style={{ display: "block", marginTop: "12px" }}>
                      <strong>Due Date</strong>
                      <input
                        style={inputStyle}
                        type="date"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                      />
                    </label>

                    <label style={{ display: "block", marginTop: "12px" }}>
                      <strong>Description</strong>
                      <textarea
                        style={{
                          ...inputStyle,
                          minHeight: "90px",
                          resize: "vertical",
                        }}
                        value={editDescription}
                        onChange={(e) =>
                          setEditDescription(e.target.value)
                        }
                      />
                    </label>

                    <div
                      style={{
                        display: "flex",
                        gap: "8px",
                        flexWrap: "wrap",
                        marginTop: "14px",
                      }}
                    >
                      <button
                        type="submit"
                        disabled={saving}
                        style={{
                          ...buttonStyle,
                          background: "#1d4ed8",
                          color: "white",
                        }}
                      >
                        {saving ? "Saving..." : "Save Changes"}
                      </button>

                      <button
                        type="button"
                        onClick={cancelEditing}
                        disabled={saving}
                        style={{
                          ...buttonStyle,
                          background: "#e5e7eb",
                          color: "#1f2937",
                        }}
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

                    <p style={{ color: "#475569" }}>
                      <strong>Subject:</strong> {item.subject}
                    </p>

                    <p style={{ color: "#475569" }}>
                      <strong>Class:</strong> {getClassName(item.class_id)}
                    </p>

                    <p style={{ color: "#475569" }}>
                      <strong>Due Date:</strong> {item.due_date || "Not set"}
                    </p>

                    {item.description && (
                      <p
                        style={{
                          marginTop: "12px",
                          whiteSpace: "pre-wrap",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {item.description}
                      </p>
                    )}

                    <div
                      style={{
                        display: "flex",
                        gap: "8px",
                        flexWrap: "wrap",
                        marginTop: "14px",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        style={{
                          ...buttonStyle,
                          background: "#dbeafe",
                          color: "#1d4ed8",
                        }}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => void deleteHomework(item.id)}
                        style={{
                          ...buttonStyle,
                          background: "#fee2e2",
                          color: "#b91c1c",
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
