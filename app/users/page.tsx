"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import ManagementLayout from "../components/ManagementLayout";

type Institution = {
  id: string;
  name: string;
  code?: string | null;
};

type UserProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string | null;
  institution_id: string | null;
  username?: string | null;
};

const ROLES = ["admin", "teacher", "student", "parent"] as const;

function generatePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#";
  let result = "Zam@";
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function getRoleBadgeStyle(role: string | null) {
  switch ((role || "").toLowerCase()) {
    case "platform_owner":
      return { background: "#fef3c7", color: "#92400e", border: "1px solid #fde68a" };
    case "admin":
      return { background: "#dcfce7", color: "#166534", border: "1px solid #bbf7d0" };
    case "teacher":
      return { background: "#e0f2fe", color: "#075985", border: "1px solid #bae6fd" };
    case "student":
      return { background: "#f3e8ff", color: "#6b21a8", border: "1px solid #e9d5ff" };
    default:
      return { background: "#f3f4f6", color: "#374151", border: "1px solid #e5e7eb" };
  }
}

export default function UsersPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [callerRole, setCallerRole] = useState<string>("");
  const [callerInstitutionId, setCallerInstitutionId] = useState<string>("");

  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [institutionFilter, setInstitutionFilter] = useState("all");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [issuedCredentials, setIssuedCredentials] = useState<{
    fullName: string;
    username: string;
    password: string;
    role: string;
    institutionName: string;
  } | null>(null);

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<string>("teacher");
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
      const { data: authData, error: authError } = await client.auth.getUser();
      if (authError || !authData.user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role, institution_id")
        .eq("id", authData.user.id)
        .single();

      const currentRole = String(profile?.role || "").toLowerCase();
      const currentInstId = profile?.institution_id ? String(profile.institution_id) : "";

      if (profileError || (currentRole !== "platform_owner" && currentRole !== "admin")) {
        setError("Access denied. Admin privileges are required to manage users.");
        setLoading(false);
        return;
      }

      setCallerRole(currentRole);
      setCallerInstitutionId(currentInstId);

      // Campus admins only load their own institution & users
      const instQuery = client
        .from("institutions")
        .select("id, name, code")
        .order("name", { ascending: true });

      if (currentRole === "admin" && currentInstId) {
        instQuery.eq("id", currentInstId);
      }

      const usersQuery = client
        .from("profiles")
        .select("id, full_name, email, role, institution_id")
        .neq("role", "platform_owner")
        .order("full_name", { ascending: true });

      if (currentRole === "admin" && currentInstId) {
        usersQuery.eq("institution_id", currentInstId);
      }

      const loginQuery = client
        .from("user_login_accounts")
        .select("user_id, username");

      if (currentRole === "admin" && currentInstId) {
        loginQuery.eq("institution_id", currentInstId);
      }

      const [institutionResult, userResult, loginResult] = await Promise.all([
        instQuery,
        usersQuery,
        loginQuery,
      ]);

      if (institutionResult.error) throw new Error(institutionResult.error.message);
      if (userResult.error) throw new Error(userResult.error.message);

      const usernameMap = new Map<string, string>();
      for (const row of loginResult.data || []) {
        if (row.user_id && row.username) {
          usernameMap.set(String(row.user_id), String(row.username));
        }
      }

      const institutionData = (institutionResult.data || []) as Institution[];
      const mergedUsers = ((userResult.data || []) as UserProfile[]).map((u) => {
        const mappedUsername =
          usernameMap.get(u.id) ||
          (u.email?.endsWith("@zamora-login.example.com")
            ? u.email.replace("@zamora-login.example.com", "")
            : null);
        return { ...u, username: mappedUsername };
      });

      setInstitutions(institutionData);
      setUsers(mergedUsers);

      if (currentRole === "admin" && currentInstId) {
        setInstitutionId(currentInstId);
      } else if (!institutionId && institutionData.length > 0) {
        setInstitutionId(institutionData[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load user information.");
    } finally {
      setLoading(false);
    }
  }, [router, institutionId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return users.filter((user) => {
      if (roleFilter !== "all" && (user.role || "").toLowerCase() !== roleFilter) {
        return false;
      }
      if (institutionFilter !== "all" && user.institution_id !== institutionFilter) {
        return false;
      }
      if (!term) return true;

      const institution = institutions.find((item) => item.id === user.institution_id);
      return (
        (user.full_name || "").toLowerCase().includes(term) ||
        (user.username || "").toLowerCase().includes(term) ||
        (user.email || "").toLowerCase().includes(term) ||
        (user.role || "").toLowerCase().includes(term) ||
        (institution?.name || "").toLowerCase().includes(term)
      );
    });
  }, [users, institutions, search, roleFilter, institutionFilter]);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const targetInstId = callerRole === "admin" ? callerInstitutionId : institutionId;

    if (!fullName.trim() || !username.trim() || !password || !targetInstId) {
      setError("Please complete all required fields.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");
    setIssuedCredentials(null);

    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          username: username.trim().toLowerCase(),
          password,
          role,
          institution_id: targetInstId,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "User creation failed.");
      }

      const instName =
        institutions.find((i) => i.id === targetInstId)?.name || "Assigned Campus";

      setIssuedCredentials({
        fullName: fullName.trim(),
        username: username.trim().toLowerCase(),
        password,
        role,
        institutionName: instName,
      });

      setMessage(data.message || "User account created successfully.");
      setFullName("");
      setUsername("");
      setPassword("");
      setRole("teacher");

      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create this user.");
    } finally {
      setSaving(false);
    }
  }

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
      description="Create and manage instant login accounts scoped strictly to each ZAMORA institution."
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
              <strong>{message}</strong>
              {issuedCredentials && (
                <div
                  style={{
                    marginTop: "10px",
                    padding: "12px",
                    background: "#ffffff",
                    border: "1px solid #bbf7d0",
                    borderRadius: "8px",
                    fontSize: "13px",
                    color: "#111827",
                    lineHeight: 1.7,
                  }}
                >
                  <div>
                    <strong>Name:</strong> {issuedCredentials.fullName} (
                    {issuedCredentials.role.toUpperCase()})
                  </div>
                  <div>
                    <strong>Campus:</strong> {issuedCredentials.institutionName}
                  </div>
                  <div>
                    <strong>Login Username:</strong>{" "}
                    <code>{issuedCredentials.username}</code>
                  </div>
                  <div>
                    <strong>Password:</strong>{" "}
                    <code>{issuedCredentials.password}</code>
                  </div>
                </div>
              )}
            </div>
          )}

          <section style={cardStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
                marginBottom: "16px",
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: "19px", color: "#123c35" }}>
                  Create Institution Account
                </h2>
                <p style={{ margin: "4px 0 0", color: "#6b7280", fontSize: "13px" }}>
                  Accounts activate immediately with username &amp; password—no email verification required.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPassword(generatePassword())}
                style={{
                  padding: "8px 12px",
                  border: "1px solid #d1d5db",
                  borderRadius: "8px",
                  background: "#f9fafb",
                  color: "#123c35",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Generate Password
              </button>
            </div>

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
                      placeholder="e.g., Ahmad Khan"
                      required
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Login Username *</label>
                    <input
                      style={fieldStyle}
                      value={username}
                      onChange={(e) =>
                        setUsername(e.target.value.toLowerCase().replace(/\s+/g, ""))
                      }
                      placeholder="e.g., ahmad_khan01"
                      required
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Login Password *</label>
                    <input
                      style={fieldStyle}
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      minLength={8}
                      required
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>User Role *</label>
                    <select
                      style={fieldStyle}
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                    >
                      {ROLES.map((item) => (
                        <option key={item} value={item}>
                          {item.charAt(0).toUpperCase() + item.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {callerRole === "platform_owner" && (
                    <div>
                      <label style={labelStyle}>Institution / Campus *</label>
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
                  )}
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
                  {saving ? "Creating Account..." : "+ Create User Account"}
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
                  Registered User Accounts
                </h2>
                <p style={{ margin: "5px 0 0", color: "#6b7280", fontSize: "13px" }}>
                  Showing {filteredUsers.length} of {users.length} account
                  {users.length === 1 ? "" : "s"}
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
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Refresh
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "10px",
                marginBottom: "15px",
              }}
            >
              <input
                style={fieldStyle}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, username, role..."
              />

              <select
                style={fieldStyle}
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="all">All Roles</option>
                {ROLES.map((item) => (
                  <option key={item} value={item}>
                    {item.charAt(0).toUpperCase() + item.slice(1)}
                  </option>
                ))}
              </select>

              {callerRole === "platform_owner" && (
                <select
                  style={fieldStyle}
                  value={institutionFilter}
                  onChange={(e) => setInstitutionFilter(e.target.value)}
                >
                  <option value="all">All Institutions</option>
                  {institutions.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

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
                    minWidth: "600px",
                    fontSize: "13px",
                  }}
                >
                  <thead>
                    <tr style={{ background: "#f3f4f6", textAlign: "left" }}>
                      {["Full Name", "Login Username", "Role", "Institution"].map(
                        (heading) => (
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
                        )
                      )}
                    </tr>
                  </thead>

                  <tbody>
                    {filteredUsers.map((user) => {
                      const institution = institutions.find(
                        (item) => item.id === user.institution_id
                      );
                      const badge = getRoleBadgeStyle(user.role);

                      return (
                        <tr key={user.id}>
                          <td
                            style={{
                              padding: "12px 10px",
                              borderBottom: "1px solid #e5e7eb",
                              fontWeight: 600,
                              color: "#111827",
                            }}
                          >
                            {user.full_name || "—"}
                          </td>
                          <td
                            style={{
                              padding: "12px 10px",
                              borderBottom: "1px solid #e5e7eb",
                              fontFamily: "monospace",
                              color: "#123c35",
                            }}
                          >
                            {user.username || user.email || "—"}
                          </td>
                          <td
                            style={{
                              padding: "12px 10px",
                              borderBottom: "1px solid #e5e7eb",
                            }}
                          >
                            <span
                              style={{
                                ...badge,
                                display: "inline-block",
                                padding: "3px 9px",
                                borderRadius: "999px",
                                fontSize: "11px",
                                fontWeight: 700,
                                textTransform: "capitalize",
                              }}
                            >
                              {user.role || "—"}
                            </span>
                          </td>
                          <td
                            style={{
                              padding: "12px 10px",
                              borderBottom: "1px solid #e5e7eb",
                              color: "#374151",
                            }}
                          >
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
