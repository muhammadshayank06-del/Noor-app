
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

    if (profileError || profile?.role !== "admin") {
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

    const { error } = await supabase.from("classes").insert({
      name: name.trim(),
      section: section.trim() || null,
      academic_year: academicYear.trim(),
    });

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Class added successfully.");
      setName("");
      setSection("");
      await loadClasses();
    }

    setSaving(false);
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
        <h2 style={{ marginTop: 0 }}>Add New Class</h2>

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
              {saving ? "Saving..." : "Add Class"}
            </button>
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
