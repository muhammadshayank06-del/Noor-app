"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import {
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  GraduationCap,
  BookOpen,
  Building2,
  Loader2,
  Sparkles,
} from "lucide-react";

type AccountRole = "owner" | "admin" | "teacher" | "student";

const ROLE_CONFIG: Record<
  AccountRole,
  {
    label: string;
    modeText: string;
    identifierLabel: string;
    identifierPlaceholder: string;
    passwordLabel: string;
  }
> = {
  owner: {
    label: "Owner",
    modeText: "Owner Mode",
    identifierLabel: "Owner Email or Username",
    identifierPlaceholder: "owner@zamora.edu.pk",
    passwordLabel: "Owner Master Password",
  },
  admin: {
    label: "Admin",
    modeText: "Admin Mode",
    identifierLabel: "Admin Username or Email",
    identifierPlaceholder: "admin01",
    passwordLabel: "Admin Access Code / Password",
  },
  teacher: {
    label: "Teacher",
    modeText: "Faculty Mode",
    identifierLabel: "Teacher Portal Username",
    identifierPlaceholder: "teacher01",
    passwordLabel: "Faculty Password",
  },
  student: {
    label: "Student",
    modeText: "Student Mode",
    identifierLabel: "Student Portal Username",
    identifierPlaceholder: "shayan12345",
    passwordLabel: "Student Portal Password",
  },
};

function OfficialZamoraCrest({ size = 56 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 84"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="ZAMORA Official Crest"
      style={{ flexShrink: 0 }}
    >
      <defs>
        <linearGradient
          id="zamoraNavyBody"
          x1="12"
          y1="8"
          x2="68"
          y2="76"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1B2A59" />
          <stop offset="100%" stopColor="#0D1633" />
        </linearGradient>
        <linearGradient
          id="zamoraSilverRim"
          x1="10"
          y1="6"
          x2="70"
          y2="78"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#F5F7FA" />
          <stop offset="50%" stopColor="#B8C2D6" />
          <stop offset="100%" stopColor="#E6ECF5" />
        </linearGradient>
      </defs>

      <path
        d="M40 5C49 11 59 13 67 13V41C67 59 55 71 40 78C25 71 13 59 13 41V13C21 13 31 11 40 5Z"
        fill="url(#zamoraNavyBody)"
        stroke="url(#zamoraSilverRim)"
        strokeWidth="3"
      />
      <path
        d="M40 10C48 15 56 17 62.5 17V40.5C62.5 55.8 52.3 66.2 40 72.5C27.7 66.2 17.5 55.8 17.5 40.5V17C24 17 32 15 40 10Z"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.1"
      />
      <polygon
        points="40,14 41.4,17.5 45.2,17.7 42.2,20 43.2,23.6 40,21.6 36.8,23.6 37.8,20 34.8,17.7 38.6,17.5"
        fill="#FFFFFF"
      />
      <path
        d="M28 26.5H52L28 46.5H52"
        stroke="#FFFFFF"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25 53C30 51 36 52 40 55C44 52 50 51 55 53V60C50 58 44 59 40 62C36 59 30 58 25 60V53Z"
        fill="#15224A"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <line
        x1="40"
        y1="55"
        x2="40"
        y2="62"
        stroke="#FFFFFF"
        strokeWidth="1.5"
      />
      <path
        d="M17 64.5H63L60 72.5H20L17 64.5Z"
        fill="#0F193B"
        stroke="#D5DCE8"
        strokeWidth="1.5"
      />
      <text
        x="40"
        y="70.2"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="6.8"
        fontWeight="800"
        letterSpacing="1.3"
        fontFamily="Inter, system-ui, sans-serif"
      >
        ZAMORA
      </text>
    </svg>
  );
}

export default function ZamoraLoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<AccountRole>("admin");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeRole = ROLE_CONFIG[role];

  async function finalizeSessionAndRedirect(
    targetRole: AccountRole,
    opts?: {
      userId?: string | null;
      institutionId?: string | null;
      recordId?: string | null;
      fullName?: string | null;
    }
  ) {
    localStorage.setItem("zamora_role", targetRole);
    localStorage.setItem("role", targetRole);

    if (opts?.institutionId) {
      localStorage.setItem("zamora_institution_id", opts.institutionId);
      localStorage.setItem("institution_id", opts.institutionId);
    }

    if (targetRole === "student" && opts?.recordId) {
      localStorage.setItem("zamora_student_id", opts.recordId);
      localStorage.setItem("student_id", opts.recordId);
    }

    if (targetRole === "teacher" && opts?.recordId) {
      localStorage.setItem("zamora_teacher_id", opts.recordId);
      localStorage.setItem("teacher_id", opts.recordId);
    }

    if (opts?.userId && supabase) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("institution_id, role")
        .eq("id", opts.userId)
        .maybeSingle();

      if (prof?.institution_id) {
        localStorage.setItem("zamora_institution_id", prof.institution_id);
        localStorage.setItem("institution_id", prof.institution_id);
      }
    }

    router.push("/");
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const cleanId = identifier.trim();
    const cleanPass = password.trim();

    if (!cleanId || !cleanPass) {
      setErrorMsg("Please enter both your username/email and access code.");
      return;
    }

    if (!supabase) {
      setErrorMsg("Database connection is not configured.");
      return;
    }

    setLoading(true);

    try {
      // 1. Direct email login via Supabase Auth
      if (cleanId.includes("@")) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanId,
          password: cleanPass,
        });
        if (error) {
          throw new Error(error.message || "Invalid email or password.");
        }
        await finalizeSessionAndRedirect(role, { userId: data.user?.id });
        return;
      }

      // 2. Student Portal Username + Portal Password
      if (role === "student") {
        const { data, error } = await supabase
          .from("students")
          .select("*")
          .eq("username", cleanId)
          .maybeSingle();

        if (!error && data) {
          const row = data as Record<string, unknown>;
          const storedPass = String(
            row.portal_password ?? row.password ?? row.access_code ?? ""
          );
          if (storedPass === cleanPass) {
            await finalizeSessionAndRedirect("student", {
              recordId: String(row.id),
              institutionId: row.institution_id
                ? String(row.institution_id)
                : null,
            });
            return;
          }
        }
      }

      // 3. Teacher Portal Username + Faculty Password
      if (role === "teacher") {
        const { data, error } = await supabase
          .from("teachers")
          .select("*")
          .eq("username", cleanId)
          .maybeSingle();

        if (!error && data) {
          const row = data as Record<string, unknown>;
          const storedPass = String(
            row.portal_password ?? row.password ?? row.access_code ?? ""
          );
          if (storedPass === cleanPass) {
            await finalizeSessionAndRedirect("teacher", {
              recordId: String(row.id),
              institutionId: row.institution_id
                ? String(row.institution_id)
                : null,
            });
            return;
          }
        }
      }

      // 4. Check `institutions` table (for Admin / Owner access codes & usernames)
      const { data: instRows } = await supabase
        .from("institutions")
        .select("*")
        .limit(50);

      if (instRows && instRows.length > 0) {
        for (const raw of instRows as Array<Record<string, unknown>>) {
          const candidateUsers = [
            raw.admin_username,
            raw.owner_username,
            raw.username,
            raw.login_username,
            raw.admin_email,
            raw.owner_email,
            raw.email,
          ]
            .filter(Boolean)
            .map((v) => String(v).trim().toLowerCase());

          if (candidateUsers.includes(cleanId.toLowerCase())) {
            const candidatePasses = [
              raw.admin_password,
              raw.owner_password,
              raw.access_code,
              raw.password,
              raw.portal_password,
            ]
              .filter(Boolean)
              .map((v) => String(v).trim());

            if (candidatePasses.includes(cleanPass)) {
              await finalizeSessionAndRedirect(role, {
                institutionId: raw.id ? String(raw.id) : null,
              });
              return;
            }

            // If institution row stores an email for Supabase Auth, try signing in with it
            const linkedEmail = String(
              raw.admin_email || raw.owner_email || raw.email || ""
            ).trim();
            if (linkedEmail.includes("@")) {
              const { data: authData, error: authErr } =
                await supabase.auth.signInWithPassword({
                  email: linkedEmail,
                  password: cleanPass,
                });
              if (!authErr && authData.user) {
                await finalizeSessionAndRedirect(role, {
                  userId: authData.user.id,
                  institutionId: raw.id ? String(raw.id) : null,
                });
                return;
              }
            }
          }
        }
      }

      // 5. Check `profiles` table by username / login_id
      const { data: profileRows } = await supabase
        .from("profiles")
        .select("*")
        .limit(100);

      if (profileRows && profileRows.length > 0) {
        const matchedProfile = (
          profileRows as Array<Record<string, unknown>>
        ).find((p) => {
          const u = String(p.username ?? p.login_id ?? "")
            .trim()
            .toLowerCase();
          return u === cleanId.toLowerCase();
        });

        if (matchedProfile) {
          const directPass = String(
            matchedProfile.portal_password ??
              matchedProfile.access_code ??
              matchedProfile.password ??
              ""
          ).trim();

          if (directPass && directPass === cleanPass) {
            await finalizeSessionAndRedirect(role, {
              userId: matchedProfile.id ? String(matchedProfile.id) : null,
              institutionId: matchedProfile.institution_id
                ? String(matchedProfile.institution_id)
                : null,
            });
            return;
          }

          const profEmail = String(matchedProfile.email ?? "").trim();
          if (profEmail.includes("@")) {
            const { data: authData, error: authErr } =
              await supabase.auth.signInWithPassword({
                email: profEmail,
                password: cleanPass,
              });
            if (!authErr && authData.user) {
              await finalizeSessionAndRedirect(role, {
                userId: authData.user.id,
                institutionId: matchedProfile.institution_id
                  ? String(matchedProfile.institution_id)
                  : null,
              });
              return;
            }
          }
        }
      }

      // 6. Try synthetic Supabase Auth email domains (including noor & zamora domains)
      const lowerId = cleanId.toLowerCase();
      const candidateDomains = [
        "zamora.local",
        "zamora.app",
        "zamora.com",
        "zamora.edu.pk",
        "noor.local",
        "noor.app",
        "noor.com",
        "noor-edu.local",
        "school.local",
        "admin.local",
        "erp.local",
      ];

      for (const domain of candidateDomains) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: `${lowerId}@${domain}`,
          password: cleanPass,
        });
        if (!error && data.user) {
          await finalizeSessionAndRedirect(role, { userId: data.user.id });
          return;
        }
      }

      throw new Error(
        `Could not verify "${cleanId}". Tip: If you created this Admin with an email address, enter that full email above.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Sign-in failed. Please verify your credentials.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at 18% 15%, #eef2fb 0%, #f6f4ee 48%, #ebe8df 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px 14px",
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        color: "#18223c",
      }}
    >
      {/* MAIN AUTH CARD */}
      <div
        style={{
          width: "100%",
          maxWidth: 460,
          background: "#fffdf8",
          borderRadius: 26,
          overflow: "hidden",
          border: "1px solid rgba(25, 40, 84, 0.12)",
          boxShadow:
            "0 28px 65px -15px rgba(18, 30, 66, 0.22), 0 8px 20px -8px rgba(18, 30, 66, 0.08)",
        }}
      >
        {/* TOP BRAND HEADER WITH OFFICIAL ZAMORA CREST */}
        <div
          style={{
            background:
              "linear-gradient(135deg, #132047 0%, #1c3069 55%, #132047 100%)",
            padding: "20px 20px 18px",
            borderBottom: "3.5px solid #12b89a",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 14,
            }}
          >
            <OfficialZamoraCrest size={58} />
            <div style={{ textAlign: "left" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span
                  style={{
                    fontSize: 23,
                    fontWeight: 900,
                    letterSpacing: "0.08em",
                    color: "#ffffff",
                    lineHeight: 1.1,
                  }}
                >
                  ZAMORA
                </span>
                <span
                  style={{
                    fontSize: 9.5,
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    padding: "2.5px 7px",
                    borderRadius: 999,
                    background: "rgba(18, 184, 154, 0.22)",
                    color: "#5ef2d6",
                    border: "1px solid rgba(94, 242, 214, 0.35)",
                  }}
                >
                  ERP
                </span>
              </div>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  letterSpacing: "0.09em",
                  color: "#d9e3ff",
                  marginTop: 4,
                }}
              >
                Learn • Grow • Succeed
              </div>
            </div>
          </div>
        </div>

        {/* CARD BODY */}
        <div style={{ padding: "24px 24px 26px" }}>
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "5px 13px",
                borderRadius: 999,
                background: "#eef2fb",
                border: "1px solid #d7e0f5",
                fontSize: 10.5,
                fontWeight: 800,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "#364b8a",
                marginBottom: 10,
              }}
            >
              <Building2 size={12} /> INSTITUTION CONSOLE
            </div>

            <h1
              style={{
                margin: "0 0 5px",
                fontSize: 25,
                fontWeight: 900,
                letterSpacing: "-0.02em",
                color: "#141f3d",
              }}
            >
              Welcome Back
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: 13,
                color: "#69738c",
                fontWeight: 500,
              }}
            >
              Sign in to continue to your ZAMORA workspace
            </p>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 800,
                letterSpacing: "0.09em",
                textTransform: "uppercase",
                color: "#5c6680",
              }}
            >
              SELECT ACCOUNT TYPE
            </span>

            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                fontSize: 11,
                fontWeight: 800,
                color: "#0f8c76",
                background: "#e6f8f4",
                padding: "3px 9px",
                borderRadius: 999,
                border: "1px solid #bcebe1",
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: "#12b89a",
                }}
              />
              {activeRole.modeText}
            </span>
          </div>

          {/* COMPACT 4-ROLE PILL BAR (WORKS ON DESKTOP & MOBILE) */}
          <div
            style={{
              display: "flex",
              flexWrap: "nowrap",
              gap: 5,
              background: "#f1efe7",
              padding: 5,
              borderRadius: 14,
              border: "1px solid #e3dfd2",
              marginBottom: 18,
            }}
          >
            {(["owner", "admin", "teacher", "student"] as AccountRole[]).map(
              (item) => {
                const isSelected = role === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setRole(item);
                      setErrorMsg(null);
                    }}
                    style={{
                      flex: "1 1 0%",
                      minWidth: 0,
                      padding: "9px 4px",
                      borderRadius: 10,
                      border: 0,
                      background: isSelected
                        ? "linear-gradient(135deg, #4f63ac 0%, #374a8f 100%)"
                        : "transparent",
                      color: isSelected ? "#ffffff" : "#515b75",
                      fontSize: 12,
                      fontWeight: isSelected ? 800 : 700,
                      cursor: "pointer",
                      boxShadow: isSelected
                        ? "0 4px 12px rgba(55, 74, 143, 0.28)"
                        : "none",
                      transition: "all 0.16s ease",
                      textAlign: "center",
                    }}
                  >
                    {ROLE_CONFIG[item].label}
                  </button>
                );
              }
            )}
          </div>

          {errorMsg && (
            <div
              style={{
                padding: "10px 13px",
                borderRadius: 12,
                background: "#fff1f3",
                border: "1px solid #fecdd6",
                color: "#be123c",
                fontSize: 12.5,
                fontWeight: 700,
                marginBottom: 16,
              }}
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSignIn}>
            <div style={{ marginBottom: 15 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 800,
                  color: "#2b3654",
                  marginBottom: 6,
                }}
              >
                {activeRole.identifierLabel}
              </label>
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    left: 13,
                    color: "#6b7794",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  {role === "student" ? (
                    <GraduationCap size={17} />
                  ) : role === "teacher" ? (
                    <BookOpen size={17} />
                  ) : (
                    <User size={17} />
                  )}
                </span>
                <input
                  type="text"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={activeRole.identifierPlaceholder}
                  style={{
                    width: "100%",
                    padding: "12px 14px 12px 40px",
                    borderRadius: 12,
                    border: "1.5px solid #dcd8cc",
                    background: "#faf8f2",
                    fontSize: 13.5,
                    fontWeight: 600,
                    color: "#141f3d",
                    outline: "none",
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 800,
                  color: "#2b3654",
                  marginBottom: 6,
                }}
              >
                {activeRole.passwordLabel}
              </label>
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    left: 13,
                    color: "#6b7794",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <Lock size={16} />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  style={{
                    width: "100%",
                    padding: "12px 66px 12px 40px",
                    borderRadius: 12,
                    border: "1.5px solid #dcd8cc",
                    background: "#faf8f2",
                    fontSize: 13.5,
                    fontWeight: 600,
                    color: "#141f3d",
                    outline: "none",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  style={{
                    position: "absolute",
                    right: 10,
                    border: 0,
                    background: "#ece9df",
                    color: "#3d496b",
                    borderRadius: 8,
                    padding: "4px 8px",
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: "0.06em",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    cursor: "pointer",
                  }}
                >
                  {showPassword ? <EyeOff size={12} /> : <Eye size={12} />}
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                width: "100%",
                padding: "13.5px 18px",
                borderRadius: 14,
                border: 0,
                background: loading
                  ? "#8b98c7"
                  : "linear-gradient(135deg, #213673 0%, #485ca8 100%)",
                color: "#ffffff",
                fontSize: 13.5,
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                cursor: loading ? "not-allowed" : "pointer",
                boxShadow: "0 12px 24px -8px rgba(33, 54, 115, 0.45)",
              }}
            >
              {loading ? (
                <>
                  <Loader2 size={17} className="animate-spin" /> Authenticating...
                </>
              ) : (
                <>
                  Sign In to {activeRole.label} Portal{" "}
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          <div
            style={{
              marginTop: 20,
              paddingTop: 14,
              borderTop: "1px dashed #e2ded2",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 11,
              color: "#737d96",
            }}
          >
            <span
              style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
            >
              <ShieldCheck size={14} color="#12b89a" />
              256-Bit Encrypted Session
            </span>
            <span
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <Sparkles size={13} color="#4f63ac" />
              ZAMORA Cloud ERP
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
