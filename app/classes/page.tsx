
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import ManagementLayout from "../components/ManagementLayout";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
  academic_year: string;
};

export default function ClassesPage() {
  const router = useRouter();

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [name, setName] = useState("");
  const [section, setSection] = useState("");
  const [academicYear, setAcademicYear] = useState("2026-2027");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function verifyAdmin() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      return false;
    }

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userData.user.id)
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

    setAuthorized(true);
    return true;
  }

  async function loadClasses() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("classes")
      .select("id, name, section, academic_year")
      .order("name", { ascending: true });

    if (error) {
      setNotice(error.message);
    } else {
      setClasses(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadClasses();
  }, []);

  function startEditing(schoolClass: SchoolClass) {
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

    const isAdmin = await verifyAdmin();

    if (!isAdmin) {
      setSaving(false);
      return;
    }

    const classData = {
      name: name.trim(),
      section: section.trim() || null,
      academic_year: academicYear.trim(),
    };

    const result = editingId
      ? await supabase
          .from("classes")
          .update(classData)
          .eq("id", editingId)
      : await supabase.from("classes").insert(classData);

    if (result.error) {
      setNotice(result.error.message);
    } else {
      setNotice(
        editingId
          ? "Class updated successfully."
          : "Class added successfully."
      );

      setEditingId(null);
      setName("");
      setSection("");
      setAcademicYear("2026-2027");

      await loadClasses();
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

    const isAdmin = await verifyAdmin();

    if (!isAdmin) {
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
      .eq("id", schoolClass.id);

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Class deleted successfully.");

      if (editingId === schoolClass.id) {
        cancelEditing();
      }

      await loadClasses();
    }

    setDeletingId(null);
  }

  if (!authorized && loading) {
    return (
      <ManagementLayout
        title="Class Management"
        description="Create and manage college classes and sections."
      >
        <p>Verifying administrator access...</p>
      </ManagementLayout>
    );
  }

  return (
    <ManagementLayout
      title="Class Management"
      description="Create and manage college classes and sections."
    >
      <section className="panel" style={{ padding: 20, marginBottom: 20 }}>
        <h2 style={{ marginTop: 0 }}>
          {editingId ? "Edit Class" : "Add New Class"}
        </h2>

        <form onSubmit={handleSubmit}>
          <div style={{ display: "grid", gap: 14 }}>
            <label>
              Class Name
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Class 12"
                style={fieldStyle}
              />
            </label>

            <label>
              Section (Optional)
              <input
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="e.g. A or B"
                style={fieldStyle}
              />
            </label>

            <label>
              Academic Year
              <input
                required
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2026-2027"
                style={fieldStyle}
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="primary-btn"
            >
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
                style={secondaryButtonStyle}
              >
                Cancel Editing
              </button>
            )}
          </div>
        </form>

        {notice && (
          <p role="status" style={{ marginTop: 14 }}>
            {notice}
          </p>
        )}
      </section>

      <section className="panel" style={{ padding: 20 }}>
        <h2 style={{ marginTop: 0 }}>Existing Classes</h2>

        {loading ? (
          <p>Loading classes...</p>
        ) : classes.length === 0 ? (
          <p>No classes found.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={cellStyle}>Class Name</th>
                  <th style={cellStyle}>Section</th>
                  <th style={cellStyle}>Academic Year</th>
                  <th style={cellStyle}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {classes.map((schoolClass) => (
                  <tr key={schoolClass.id}>
                    <td style={cellStyle}>{schoolClass.name}</td>

                    <td style={cellStyle}>
                      {schoolClass.section || "—"}
                    </td>

                    <td style={cellStyle}>
                      {schoolClass.academic_year}
                    </td>

                    <td style={cellStyle}>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => startEditing(schoolClass)}
                          disabled={!!deletingId}
                          style={editButtonStyle}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteClass(schoolClass)}
                          disabled={deletingId === schoolClass.id}
                          style={deleteButtonStyle}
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
        )}
      </section>
    </ManagementLayout>
  );
}

const fieldStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: 12,
  marginTop: 6,
  border: "1px solid #d5ddd8",
  borderRadius: 8,
  background: "white",
  color: "#172b27",
};

const cellStyle: React.CSSProperties = {
  padding: 12,
  borderBottom: "1px solid #e5eae7",
  textAlign: "left",
  whiteSpace: "nowrap",
};

const editButtonStyle: React.CSSProperties = {
  padding: "8px 12px",
  border: "none",
  borderRadius: 6,
  background: "#e5efff",
  color: "#174ea6",
  cursor: "pointer",
};

const deleteButtonStyle: React.CSSProperties = {
  padding: "8px 12px",
  border: "none",
  borderRadius: 6,
  background: "#fee8e7",
  color: "#b42318",
  cursor: "pointer",
};

const secondaryButtonStyle: React.CSSProperties = {
  padding: 12,
  border: "1px solid #d5ddd8",
  borderRadius: 8,
  background: "white",
  color: "#172b27",
  cursor: "pointer",
};
