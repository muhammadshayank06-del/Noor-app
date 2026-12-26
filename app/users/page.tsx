"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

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
  login_password?: string | null;
};

const ALL_ROLES = ["admin", "teacher", "student", "parent"] as const;
const OWNER_ROLES = ["admin"] as const;
const ADMIN_ROLES = ["teacher", "student", "parent"] as const;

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
      return {
        background: "#FDF6E7",
        color: "#8C6214",
        border: "1px solid #E5D1A3",
      };
    case "admin":
      return {
        background: "#ECFDF5",
        color: "#14532D",
        border: "1px solid #BBF7D0",
      };
    case "teacher":
      return {
        background: "#F0F9FF",
        color: "#0C4A6E",
        border: "1px solid #BAE6FD",
      };
    case "student":
      return {
        background: "#FAF5FF",
        color: "#581C87",
        border: "1px solid #E9D5FF",
      };
    default:
      return {
        background: "#F5F2EB",
        color: "#57534E",
        border: "1px solid #E6DEC8",
      };
  }
}

export default function UsersPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetSaving, setResetSaving] = useState(false);
  const [copied, setCopied] = useState(false);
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

  // Reset Password Modal state
  const [resetTarget, setResetTarget] = useState<UserProfile | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");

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

      if (currentRole === "platform_owner") {
        setRole("admin");
      }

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

      if (currentRole === "platform_owner") {
        usersQuery.eq("role", "admin");
      } else if (currentRole === "admin" && currentInstId) {
        usersQuery.eq("institution_id", currentInstId);
      }

      const loginQuery = client
        .from("user_login_accounts")
        .select("user_id, username, role, login_password");

      if (currentRole === "platform_owner") {
        loginQuery.eq("role", "admin");
      } else if (currentRole === "admin" && currentInstId) {
        loginQuery.eq("institution_id", currentInstId);
      }

      const [institutionResult, userResult, loginResult] = await Promise.all([
        instQuery,
        usersQuery,
        loginQuery,
      ]);

      if (institutionResult.error) throw new Error(institutionResult.error.message);
      if (userResult.error) throw new Error(userResult.error.message);

      const loginMap = new Map<string, { username: string; login_password: string | null }>();
      for (const row of loginResult.data || []) {
        if (row.user_id && row.username) {
          loginMap.set(String(row.user_id), {
            username: String(row.username),
            login_password: row.login_password ? String(row.login_password) : null,
          });
        }
      }

      const institutionData = (institutionResult.data || []) as Institution[];
      const mergedUsers = ((userResult.data || []) as UserProfile[]).map((u) => {
        const mapped = loginMap.get(u.id);
        const mappedUsername =
          mapped?.username ||
          (u.email?.endsWith("@zamora-login.example.com")
            ? u.email.replace("@zamora-login.example.com", "")
            : null);
        return {
          ...u,
          username: mappedUsername,
          login_password: mapped?.login_password || null,
        };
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

  const isOwner = callerRole === "platform_owner";
  const availableRoles = isOwner ? OWNER_ROLES : ADMIN_ROLES;

  const roleCounts = useMemo(() => {
    let admins = 0;
    let teachers = 0;
    let students = 0;
    for (const u of users) {
      const r = (u.role || "").toLowerCase();
      if (r === "admin") admins++;
      else if (r === "teacher") teachers++;
      else if (r === "student") students++;
    }
    return { total: users.length, admins, teachers, students };
  }, [users]);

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
    const effectiveRole = isOwner ? "admin" : role;

    if (!fullName.trim() || !username.trim() || !password || !targetInstId) {
      setError("Please complete all required fields.");
      return;
    }

    if (isOwner && effectiveRole !== "admin") {
      setError("Platform Owner can only issue Institution Admin accounts.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");
    setIssuedCredentials(null);
    setCopied(false);

    try {
      const response = await fetch("/api/login-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          username: username.trim().toLowerCase(),
          password,
          account_type: effectiveRole,
          institution_id: targetInstId,
        }),
      });

      const rawText = await response.text();
      let data: { success?: boolean; error?: string; message?: string } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          `Server returned an unexpected response (${response.status}). Please try again.`
        );
      }

      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "User creation failed.");
      }

      const instName =
        institutions.find((i) => i.id === targetInstId)?.name || "Assigned Campus";

      setIssuedCredentials({
        fullName: fullName.trim(),
        username: username.trim().toLowerCase(),
        password,
        role: effectiveRole,
        institutionName: instName,
      });

      setMessage(data.message || "User account created successfully.");
      setFullName("");
      setUsername("");
      setPassword("");
      setRole(isOwner ? "admin" : "teacher");

      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create this user.");
    } finally {
      setSaving(false);
    }
  }

  async function handleResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resetTarget) return;

    if (resetPasswordValue.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }

    setResetSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/login-accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: resetTarget.id,
          password: resetPasswordValue,
        }),
      });

      const rawText = await response.text();
      let data: { success?: boolean; error?: string; message?: string } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          `Server returned an unexpected response (${response.status}). Please try again.`
        );
      }

      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "Unable to update password.");
      }

      const instName =
        institutions.find((i) => i.id === resetTarget.institution_id)?.name ||
        "Assigned Campus";

      setIssuedCredentials({
        fullName: resetTarget.full_name || "User",
        username: resetTarget.username || resetTarget.email || "",
        password: resetPasswordValue,
        role: resetTarget.role || "user",
        institutionName: instName,
      });

      setMessage(
        data.message || "Password updated and synced successfully."
      );
      setResetTarget(null);
      setResetPasswordValue("");

      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update password.");
    } finally {
      setResetSaving(false);
    }
  }

  function copyCredentials() {
    if (!issuedCredentials) return;
    const text = [
      `ZAMORA Portal Login Credentials`,
      `Name: ${issuedCredentials.fullName} (${issuedCredentials.role.toUpperCase()})`,
      `Campus: ${issuedCredentials.institutionName}`,
      `Username: ${issuedCredentials.username}`,
      `Password: ${issuedCredentials.password}`,
    ].join("\n");
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const surfaceCardStyle = {
    background: "#FCFBF7",
    border: "1px solid #E6DEC8",
    borderRadius: "20px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow: "0 4px 18px rgba(24, 34, 29, 0.04)",
  } as const;

  const statTileStyle = {
    background: "#FAF7F0",
    border: "1px solid #EAE2CE",
    borderRadius: "14px",
    padding: "14px 16px",
  } as const;

  const fieldStyle = {
    width: "100%",
    padding: "12px 14px",
    border: "1px solid #DDD4BE",
    borderRadius: "10px",
    background: "#FFFFFF",
    color: "#1C2520",
    fontSize: "14px",
    boxSizing: "border-box" as const,
  };

  const labelStyle = {
    display: "block",
    marginBottom: "7px",
    color: "#3F4A44",
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase" as const,
  } as const;

  const goldButtonStyle = {
    marginTop: "18px",
    padding: "13px 22px",
    border: "1px solid #B68A35",
    borderRadius: "12px",
    background: saving
      ? "#C7BEAA"
      : "linear-gradient(135deg, #C89E47 0%, #A97D2B 100%)",
    color: "#FFFFFF",
    fontWeight: 700,
    fontSize: "14px",
    letterSpacing: "0.02em",
    cursor: saving ? "not-allowed" : "pointer",
    boxShadow: saving ? "none" : "0 6px 16px rgba(169, 125, 43, 0.24)",
  } as const;

  const secondaryButtonStyle = {
    padding: "9px 14px",
    border: "1px solid #D9CEB4",
    borderRadius: "10px",
    background: "#FAF7F0",
    color: "#5C471C",
    fontSize: "12px",
    fontWeight: 700,
    cursor: "pointer",
  } as const;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#F6F2E9",
        padding: "16px",
        boxSizing: "border-box",
      }}
    >
      <div style={{ maxWidth: "1040px", margin: "0 auto" }}>
        {/* Clean Top Navigation Bar */}
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "18px",
            padding: "4px 2px",
          }}
        >
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "9px 16px",
              borderRadius: "999px",
              background: "#FAF7F0",
              border: "1px solid #DFD5BC",
              color: "#2C3530",
              fontSize: "13px",
              fontWeight: 600,
              textDecoration: "none",
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
            }}
          >
            <span>←</span>
            <span>Back to Dashboard</span>
          </Link>

          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "9px",
              color: "#5C471C",
              fontSize: "12px",
              fontWeight: 800,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                overflow: "hidden",
                border: "1px solid #dfc99f",
                background: "#fffdf7",
              }}
            >
              <Image
                src="/IMG_20261221_082200.jpg"
                alt="ZAMORA Crest"
                width={28}
                height={28}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>
            <span>ZAMORA</span>
          </div>
        </header>

        {/* Hero Console Header Card */}
        <section style={surfaceCardStyle}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "5px 12px",
              borderRadius: "999px",
              background: "#F5EFE0",
              border: "1px solid #E3D6B6",
              color: "#7C5A18",
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: "12px",
            }}
          >
            {isOwner
              ? "ZAMORA INSTITUTION ADMIN CREDENTIALS"
              : "ZAMORA IDENTITY & ACCESS CONSOLE"}
          </div>

          <h1
            style={{
              margin: 0,
              fontSize: "26px",
              fontWeight: 800,
              color: "#18332B",
              lineHeight: 1.25,
            }}
          >
            {isOwner
              ? "Institution Admin Accounts"
              : "User Management & Access Control"}
          </h1>

          <p
            style={{
              margin: "8px 0 18px",
              color: "#5A554A",
              fontSize: "14px",
              lineHeight: 1.55,
            }}
          >
            {isOwner
              ? "Issue and view Institution Admin login credentials across registered campuses. Internal teacher, student, and parent records remain strictly private to each institution."
              : "Issue instant username & password credentials and manage role-based accounts scoped strictly to your institution."}
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: "12px",
            }}
          >
            {isOwner ? (
              <>
                <div style={statTileStyle}>
                  <div style={{ fontSize: "12px", color: "#6B665B", fontWeight: 600 }}>
                    Institution Admins
                  </div>
                  <div
                    style={{
                      fontSize: "24px",
                      fontWeight: 800,
                      color: "#166534",
                      marginTop: "4px",
                    }}
                  >
                    {roleCounts.admins}
                  </div>
                </div>

                <div style={statTileStyle}>
                  <div style={{ fontSize: "12px", color: "#6B665B", fontWeight: 600 }}>
                    Registered Campuses
                  </div>
                  <div
                    style={{
                      fontSize: "24px",
                      fontWeight: 800,
                      color: "#8C6214",
                      marginTop: "4px",
                    }}
                  >
                    {institutions.length}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div style={statTileStyle}>
                  <div style={{ fontSize: "12px", color: "#6B665B", fontWeight: 600 }}>
                    Total Accounts
                  </div>
                  <div
                    style={{
                      fontSize: "24px",
                      fontWeight: 800,
                      color: "#18332B",
                      marginTop: "4px",
                    }}
                  >
                    {roleCounts.total}
                  </div>
                </div>

                <div style={statTileStyle}>
                  <div style={{ fontSize: "12px", color: "#6B665B", fontWeight: 600 }}>
                    Campus Admins
                  </div>
                  <div
                    style={{
                      fontSize: "24px",
                      fontWeight: 800,
                      color: "#166534",
                      marginTop: "4px",
                    }}
                  >
                    {roleCounts.admins}
                  </div>
                </div>

                <div style={statTileStyle}>
                  <div style={{ fontSize: "12px", color: "#6B665B", fontWeight: 600 }}>
                    Teachers
                  </div>
                  <div
                    style={{
                      fontSize: "24px",
                      fontWeight: 800,
                      color: "#0C4A6E",
                      marginTop: "4px",
                    }}
                  >
                    {roleCounts.teachers}
                  </div>
                </div>

                <div style={statTileStyle}>
                  <div style={{ fontSize: "12px", color: "#6B665B", fontWeight: 600 }}>
                    Students
                  </div>
                  <div
                    style={{
                      fontSize: "24px",
                      fontWeight: 800,
                      color: "#6B21A8",
                      marginTop: "4px",
                    }}
                  >
                    {roleCounts.students}
                  </div>
                </div>
              </>
            )}
          </div>
        </section>

        {loading ? (
          <div style={surfaceCardStyle}>
            <p style={{ margin: 0, color: "#5C471C", fontWeight: 600 }}>
              Loading ZAMORA access directory...
            </p>
          </div>
        ) : error && institutions.length === 0 && users.length === 0 ? (
          <div
            style={{
              ...surfaceCardStyle,
              color: "#991B1B",
              background: "#FEF2F2",
              borderColor: "#FECACA",
            }}
          >
            {error}
          </div>
        ) : (
          <>
            {error && (
              <div
                style={{
                  ...surfaceCardStyle,
                  color: "#991B1B",
                  background: "#FEF2F2",
                  borderColor: "#FECACA",
                }}
              >
                {error}
              </div>
            )}

            {message && (
              <div
                style={{
                  ...surfaceCardStyle,
                  color: "#14532D",
                  background: "#F3FAF5",
                  borderColor: "#BCE3C8",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                  }}
                >
                  <strong style={{ fontSize: "14px" }}>{message}</strong>
                  {issuedCredentials && (
                    <button
                      type="button"
                      onClick={copyCredentials}
                      style={{
                        padding: "7px 12px",
                        borderRadius: "8px",
                        border: "1px solid #86EFAC",
                        background: "#FFFFFF",
                        color: "#14532D",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {copied ? "Copied!" : "Copy Credentials"}
                    </button>
                  )}
                </div>

                {issuedCredentials && (
                  <div
                    style={{
                      marginTop: "12px",
                      padding: "14px",
                      background: "#FFFFFF",
                      border: "1px solid #D1EBD9",
                      borderRadius: "12px",
                      fontSize: "13px",
                      color: "#1C2520",
                      lineHeight: 1.75,
                    }}
                  >
                    <div>
                      <strong>Full Name:</strong> {issuedCredentials.fullName} (
                      {issuedCredentials.role.toUpperCase()})
                    </div>
                    <div>
                      <strong>Institution:</strong> {issuedCredentials.institutionName}
                    </div>
                    <div>
                      <strong>Login Username:</strong>{" "}
                      <code
                        style={{
                          background: "#FAF7F0",
                          padding: "2px 6px",
                          borderRadius: "6px",
                          border: "1px solid #E6DEC8",
                        }}
                      >
                        {issuedCredentials.username}
                      </code>
                    </div>
                    <div>
                      <strong>Access Password:</strong>{" "}
                      <code
                        style={{
                          background: "#FAF7F0",
                          padding: "2px 6px",
                          borderRadius: "6px",
                          border: "1px solid #E6DEC8",
                        }}
                      >
                        {issuedCredentials.password}
                      </code>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Reset Password Modal Card */}
            {resetTarget && (
              <section
                style={{
                  ...surfaceCardStyle,
                  background: "#FFFDF7",
                  borderColor: "#D9BC82",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "12px",
                    marginBottom: "14px",
                  }}
                >
                  <div>
                    <h2
                      style={{
                        margin: 0,
                        fontSize: "18px",
                        color: "#18332B",
                        fontWeight: 800,
                      }}
                    >
                      Reset Password for {resetTarget.full_name || resetTarget.username}
                    </h2>
                    <p
                      style={{
                        margin: "4px 0 0",
                        color: "#6B665B",
                        fontSize: "13px",
                      }}
                    >
                      Username:{" "}
                      <strong>{resetTarget.username || resetTarget.email}</strong>{" "}
                      · This will update Auth and sync immediately.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setResetPasswordValue(generatePassword())}
                    style={secondaryButtonStyle}
                  >
                    Auto-Generate
                  </button>
                </div>

                <form
                  onSubmit={handleResetPassword}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "12px",
                    alignItems: "flex-end",
                  }}
                >
                  <div style={{ flex: "1 1 240px" }}>
                    <label style={labelStyle}>New Password *</label>
                    <input
                      style={fieldStyle}
                      type="text"
                      value={resetPasswordValue}
                      onChange={(e) => setResetPasswordValue(e.target.value)}
                      placeholder="Minimum 6 characters"
                      minLength={6}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={resetSaving}
                    style={{
                      ...goldButtonStyle,
                      marginTop: 0,
                      padding: "12px 20px",
                    }}
                  >
                    {resetSaving ? "Updating..." : "Save New Password"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetTarget(null);
                      setResetPasswordValue("");
                    }}
                    style={{
                      ...secondaryButtonStyle,
                      padding: "12px 16px",
                    }}
                  >
                    Cancel
                  </button>
                </form>
              </section>
            )}

            {/* Create User Card */}
            <section style={surfaceCardStyle}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  flexWrap: "wrap",
                  gap: "12px",
                  marginBottom: "18px",
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: "20px",
                      color: "#18332B",
                      fontWeight: 800,
                    }}
                  >
                    {isOwner ? "Issue Institution Admin Login" : "Issue New User Login"}
                  </h2>
                  <p
                    style={{
                      margin: "5px 0 0",
                      color: "#6B665B",
                      fontSize: "13px",
                      lineHeight: 1.5,
                    }}
                  >
                    {isOwner
                      ? "Create an additional Institution Admin login for an existing school or college."
                      : "Assign a username and password so teachers, students, or parents can sign in immediately."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPassword(generatePassword())}
                  style={secondaryButtonStyle}
                >
                  Auto-Generate Password
                </button>
              </div>

              {institutions.length === 0 ? (
                <p style={{ color: "#92400E", fontSize: "14px" }}>
                  No institutions found. Register an institution before creating user accounts.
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
                        placeholder={
                          isOwner
                            ? "e.g., Principal Ahmad Khan"
                            : "e.g., Ustadh Bilal Ahmed"
                        }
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
                      <label style={labelStyle}>Access Code / Password *</label>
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
                      <label style={labelStyle}>Account Role *</label>
                      <select
                        style={fieldStyle}
                        value={isOwner ? "admin" : role}
                        onChange={(e) => setRole(e.target.value)}
                        disabled={isOwner}
                      >
                        {(availableRoles.length ? availableRoles : ALL_ROLES).map((item) => (
                          <option key={item} value={item}>
                            {item.charAt(0).toUpperCase() + item.slice(1)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {isOwner && (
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
                    style={goldButtonStyle}
                  >
                    {saving
                      ? "Provisioning Account..."
                      : isOwner
                      ? "+ Create Institution Admin"
                      : "+ Create User & Issue Login"}
                  </button>
                </form>
              )}
            </section>

            {/* Directory Card */}
            <section style={surfaceCardStyle}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                  marginBottom: "16px",
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: "20px",
                      color: "#18332B",
                      fontWeight: 800,
                    }}
                  >
                    {isOwner
                      ? `Registered Institution Admins (${filteredUsers.length})`
                      : `Registered Campus Accounts (${filteredUsers.length})`}
                  </h2>
                  <p style={{ margin: "4px 0 0", color: "#6B665B", fontSize: "13px" }}>
                    {isOwner
                      ? "Only Institution Admin accounts are visible here. School staff & student accounts remain private."
                      : "Every account below is strictly isolated to your institution workspace."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={loadData}
                  style={secondaryButtonStyle}
                >
                  Refresh Directory
                </button>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "10px",
                  marginBottom: "16px",
                }}
              >
                <input
                  style={fieldStyle}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, username, campus..."
                />

                {!isOwner && (
                  <select
                    style={fieldStyle}
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                  >
                    <option value="all">All Roles</option>
                    {ADMIN_ROLES.map((item) => (
                      <option key={item} value={item}>
                        {item.charAt(0).toUpperCase() + item.slice(1)}
                      </option>
                    ))}
                  </select>
                )}

                {isOwner && (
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
                <p style={{ color: "#6B665B", fontSize: "14px", margin: "8px 0 0" }}>
                  {users.length === 0
                    ? "No user accounts provisioned yet."
                    : "No accounts match your current filter."}
                </p>
              ) : (
                <div
                  style={{
                    overflowX: "auto",
                    border: "1px solid #EAE2CE",
                    borderRadius: "12px",
                  }}
                >
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      minWidth: "680px",
                      fontSize: "13px",
                      background: "#FFFFFF",
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#F5F1E6", textAlign: "left" }}>
                        {[
                          "Full Name",
                          "Login Username",
                          "Current Password",
                          "Role",
                          "Institution",
                          "Actions",
                        ].map((heading) => (
                          <th
                            key={heading}
                            style={{
                              padding: "13px 12px",
                              borderBottom: "1px solid #E6DEC8",
                              color: "#4A4438",
                              fontSize: "12px",
                              fontWeight: 700,
                              letterSpacing: "0.03em",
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
                        const badge = getRoleBadgeStyle(user.role);

                        return (
                          <tr key={user.id}>
                            <td
                              style={{
                                padding: "13px 12px",
                                borderBottom: "1px solid #F1ECE0",
                                fontWeight: 700,
                                color: "#18332B",
                              }}
                            >
                              {user.full_name || "—"}
                            </td>
                            <td
                              style={{
                                padding: "13px 12px",
                                borderBottom: "1px solid #F1ECE0",
                              }}
                            >
                              <span
                                style={{
                                  display: "inline-block",
                                  padding: "3px 10px",
                                  borderRadius: "999px",
                                  background: "#FAF7F0",
                                  border: "1px solid #E3D6B6",
                                  fontFamily: "monospace",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                  color: "#5C471C",
                                }}
                              >
                                {user.username || user.email || "—"}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "13px 12px",
                                borderBottom: "1px solid #F1ECE0",
                                fontFamily: "monospace",
                                fontSize: "12px",
                                color: "#18332B",
                              }}
                            >
                              {user.login_password || "—"}
                            </td>
                            <td
                              style={{
                                padding: "13px 12px",
                                borderBottom: "1px solid #F1ECE0",
                              }}
                            >
                              <span
                                style={{
                                  ...badge,
                                  display: "inline-block",
                                  padding: "3px 10px",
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
                                padding: "13px 12px",
                                borderBottom: "1px solid #F1ECE0",
                                color: "#3F4A44",
                                fontWeight: 500,
                              }}
                            >
                              {institution?.name || "Not assigned"}
                            </td>
                            <td
                              style={{
                                padding: "13px 12px",
                                borderBottom: "1px solid #F1ECE0",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setResetTarget(user);
                                  setResetPasswordValue("");
                                  setError("");
                                  setMessage("");
                                }}
                                style={secondaryButtonStyle}
                              >
                                Reset Password
                              </button>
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
      </div>
    </div>
  );
}
