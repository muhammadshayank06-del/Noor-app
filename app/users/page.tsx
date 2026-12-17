
"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import ManagementLayout from "../components/ManagementLayout";

type Institution = {
  id: string;
  name: string;
};

type UserProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string | null;
  institution_id: string | null;
};

const roles = ["admin", "teacher", "student", "parent"];

export default function UsersPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("teacher");
  const [institutionId, setInstitutionId] = useState("");

  const loadData = useCallback(async () => {
    const client = supabase;

    if (!client) {
      setError("Supabase is not configured.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .single();

      if (profileError || profile?.role !== "platform_owner") {
        setError("Access denied. Only the platform owner can manage users.");
        setLoading(false);
        return;
      }

      const [institutionResult, userResult] = await Promise.all([
        client
          .from("institutions")
          .select("id, name")
          .order("name", { ascending: true }),

        client
          .from("profiles")
          .select("id, full_name, email, role, institution_id")
          .order("full_name", { ascending: true }),
      ]);

      if (institutionResult.error) {
        throw new Error(institutionResult.error.message);
      }

      if (userResult.error) {
        throw new Error(userResult.error.message);
      }

      const institutionData = (institutionResult.data || []) as Institution[];
      const userData = (userResult.data || []) as UserProfile[];

      setInstitutions(institutionData);
      setUsers(userData);

      if (!institutionId && institutionData.length > 0) {
        setInstitutionId(institutionData[0].id);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load user information."
      );
    } finally {
      setLoading(false);
    }
  }, [router, institutionId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return users;

    return users.filter((user) => {
      const institution = institutions.find(
        (item) => item.id === user.institution_id
      );

      return (
        (user.full_name || "").toLowerCase().includes(term) ||
        (user.email || "").toLowerCase().includes(term) ||
        (user.role || "").toLowerCase().includes(term) ||
        (institution?.name || "").toLowerCase().includes(term)
      );
    });
  }, [users, institutions, search]);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client) {
      setError("Supabase is not configured.");
      return;
    }

    if (!fullName.trim() || !email.trim() || !institutionId) {
      setError("Please complete all required fields.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const { data, error: functionError } =
        await client.functions.invoke("create-institution-user", {
          body: {
            full_name: fullName.trim(),
            email: email.trim().toLowerCase(),
            role,
            institution_id: institutionId,
          },
        });

      if (functionError) {
        throw new Error(
          data?.error || functionError.message || "User creation failed."
        );
      }

      if (data?.error || !data?.success) {
        throw new Error(data?.error || "User creation failed.");
      }

      setMessage(data.message || "User created successfully.");
      setFullName("");
      setEmail("");
      setRole("teacher");

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create this user."
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedInstitution = institutions.find(
    (item) => item.id === institutionId
  );

  const cardStyle = {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "14px",
    padding: "18px",
    marginBottom: "20px",
  } as const;

  const fieldStyle = {
    width: "100%",
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    background: "#ffffff",
    color: "#111827",
    fontSize: "14px",
    boxSizing: "border-box" as const,
  };

  const labelStyle = {
    display: "block",
    marginBottom: "7px",
    color: "#374151",
    fontSize: "13px",
    fontWeight: 600,
  } as const;

  return (
    <ManagementLayout
      title="User Management"
      description="Create and manage accounts for ZAMORA institutions."
    >
      {loading ? (
        <div style={cardStyle}>Loading user management...</div>
      ) : error && institutions.length === 0 && users.length === 0 ? (
        <div style={{ ...cardStyle, color: "#b91c1c" }}>{error}</div>
      ) : (
        <>
          {error && (
            <div
              style={{
                ...cardStyle,
                color: "#b91c1c",
                background: "#fef2f2",
                borderColor: "#fecaca",
              }}
            >
              {error}
            </div>
          )}

          {message && (
            <div
              style={{
                ...cardStyle,
                color: "#166534",
                background: "#f0fdf4",
                borderColor: "#bbf7d0",
              }}
            >
              {message}
            </div>
          )}

          <section
            style={{
              ...cardStyle,
              background: "#fffbeb",
              borderColor: "#fde68a",
            }}
          >
            <strong style={{ color: "#92400e" }}>
              Email invitation notice
            </strong>
            <p
              style={{
                margin: "7px 0 0",
                color: "#78350f",
                fontSize: "13px",
                lineHeight: 1.6,
              }}
            >
              User creation sends an invitation email through Supabase.
              Custom SMTP is not configured yet, so do not create real
              institution accounts until email delivery is configured.
            </p>
          </section>

          <section style={cardStyle}>
            <h2 style={{ margin: "0 0 16px", fontSize: "19px", color: "#123c35" }}>
              Create Institution User
            </h2>

            {institutions.length === 0 ? (
              <p style={{ color: "#b45309", fontSize: "14px" }}>
                No institutions found. Add an institution before creating users.
              </p>
            ) : (
              <form onSubmit={createUser}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "14px",
                  }}
                >
                  <div>
                    <label style={labelStyle}>Full Name *</label>
                    <input
                      style={fieldStyle}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter full name"
                      required
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Email Address *</label>
                    <input
                      style={fieldStyle}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="user@example.com"
                      required
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Institution *</label>
                    <select
                      style={fieldStyle}
                      value={institutionId}
                      onChange={(e) => setInstitutionId(e.target.value)}
                      required
                    >
                      {institutions.map((institution) => (
                        <option key={institution.id} value={institution.id}>
                          {institution.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={labelStyle}>User Role *</label>
                    <select
                      style={fieldStyle}
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                    >
                      {roles.map((item) => (
                        <option key={item} value={item}>
                          {item.charAt(0).toUpperCase() + item.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving || institutions.length === 0}
                  style={{
                    marginTop: "18px",
                    padding: "12px 20px",
                    border: "none",
                    borderRadius: "8px",
                    background: saving ? "#9ca3af" : "#123c35",
                    color: "#ffffff",
                    fontWeight: 600,
                    cursor: saving ? "not-allowed" : "pointer",
                  }}
                >
                  {saving ? "Creating User..." : "Create User"}
                </button>
              </form>
            )}
          </section>

          <section style={cardStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
                marginBottom: "15px",
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: "19px", color: "#123c35" }}>
                  Institution Users
                </h2>
                <p style={{ margin: "5px 0 0", color: "#6b7280", fontSize: "13px" }}>
                  {users.length} user account{users.length === 1 ? "" : "s"}
                </p>
              </div>

              <button
                type="button"
                onClick={loadData}
                style={{
                  padding: "9px 13px",
                  border: "1px solid #d1d5db",
                  borderRadius: "8px",
                  background: "#ffffff",
                  color: "#123c35",
                  cursor: "pointer",
                }}
              >
                Refresh
              </button>
            </div>

            <input
              style={{ ...fieldStyle, marginBottom: "15px" }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, role or institution..."
            />

            {filteredUsers.length === 0 ? (
              <p style={{ color: "#6b7280", fontSize: "14px" }}>
                {users.length === 0
                  ? "No user profiles found yet."
                  : "No matching users found."}
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    minWidth: "620px",
                    fontSize: "13px",
                  }}
                >
                  <thead>
                    <tr style={{ background: "#f3f4f6", textAlign: "left" }}>
                      {["Name", "Email", "Role", "Institution"].map((heading) => (
                        <th
                          key={heading}
                          style={{
                            padding: "12px 10px",
                            borderBottom: "1px solid #e5e7eb",
                            color: "#374151",
                          }}
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {filteredUsers.map((user) => {
                      const institution = institutions.find(
                        (item) => item.id === user.institution_id
                      );

                      return (
                        <tr key={user.id}>
                          <td style={{ padding: "12px 10px", borderBottom: "1px solid #e5e7eb" }}>
                            {user.full_name || "—"}
                          </td>
                          <td style={{ padding: "12px 10px", borderBottom: "1px solid #e5e7eb" }}>
                            {user.email || "—"}
                          </td>
                          <td style={{ padding: "12px 10px", borderBottom: "1px solid #e5e7eb" }}>
                            {user.role || "—"}
                          </td>
                          <td style={{ padding: "12px 10px", borderBottom: "1px solid #e5e7eb" }}>
                            {institution?.name || "Not assigned"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </ManagementLayout>
  );
}
