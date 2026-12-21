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
    redirectPath: string;
  }
> = {
  owner: {
    label: "Owner",
    modeText: "Owner Mode",
    identifierLabel: "Owner Email or Username",
    identifierPlaceholder: "owner@zamora.edu.pk",
    passwordLabel: "Owner Master Password",
    redirectPath: "/dashboard",
  },
  admin: {
    label: "Admin",
    modeText: "Admin Mode",
    identifierLabel: "Admin Username or Email",
    identifierPlaceholder: "admin01",
    passwordLabel: "Admin Access Code / Password",
    redirectPath: "/dashboard",
  },
  teacher: {
    label: "Teacher",
    modeText: "Faculty Mode",
    identifierLabel: "Teacher Portal Username",
    identifierPlaceholder: "teacher01",
    passwordLabel: "Faculty Password",
    redirectPath: "/teacher",
  },
  student: {
    label: "Student",
    modeText: "Student Mode",
    identifierLabel: "Student Portal Username",
    identifierPlaceholder: "shayan12345",
    passwordLabel: "Student Portal Password",
    redirectPath: "/student",
  },
};

function ZamoraCrestLogo({ size = 46 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="ZAMORA Official Emblem"
      style={{ flexShrink: 0 }}
    >
      <defs>
        <linearGradient
          id="zamoraShieldGrad"
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2A448C" />
          <stop offset="100%" stopColor="#121E42" />
        </linearGradient>
        <linearGradient
          id="zamoraTealAccent"
          x1="14"
          y1="44"
          x2="50"
          y2="18"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0EA58C" />
          <stop offset="100%" stopColor="#38D9B9" />
        </linearGradient>
        <linearGradient
          id="zamoraGoldTrim"
          x1="16"
          y1="10"
          x2="48"
          y2="54"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#F7DC94" />
          <stop offset="100%" stopColor="#C99B3B" />
        </linearGradient>
      </defs>

      <path
        d="M32 4L54 12.5V30.5C54 45.2 44.6 56.4 32 60C19.4 56.4 10 45.2 10 30.5V12.5L32 4Z"
        fill="url(#zamoraShieldGrad)"
        stroke="url(#zamoraGoldTrim)"
        strokeWidth="2.4"
      />
      <path
        d="M32 8.5L50 15.5V30.2C50 42.5 42.3 52 32 55.3C21.7 52 14 42.5 14 30.2V15.5L32 8.5Z"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="1"
      />
      <path
        d="M21 21.5H42.5L22.5 41.5H43.5"
        stroke="#FFFFFF"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22.5 41.5L42.5 21.5"
        stroke="url(#zamoraTealAccent)"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <circle cx="43.5" cy="20.5" r="2.8" fill="#F7DC94" />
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
    userId?: string | null
  ) {
    if (!supabase) return;

    localStorage.setItem("zamora_role", targetRole);

    if (userId) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("institution_id, role")
        .eq("id", userId)
        .maybeSingle();

      if (prof?.institution_id) {
        localStorage.setItem("zamora_institution_id", prof.institution_id);
      }
    }

    router.push(ROLE_CONFIG[targetRole].redirectPath);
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
      // 1. If user typed a full email address, sign in directly via Supabase Auth
      if (cleanId.includes("@")) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanId,
          password: cleanPass,
        });
        if (error) {
          throw new Error(error.message || "Invalid email or password.");
        }
        await finalizeSessionAndRedirect(role, data.user?.id);
        return;
      }

      // 2. Student Portal Username + Portal Password
      if (role === "student") {
        const { data, error } = await supabase
          .from("students")
          .select("id, full_name, username, portal_password, institution_id")
          .eq("username", cleanId)
          .maybeSingle();

        if (!error && data && data.portal_password === cleanPass) {
          localStorage.setItem("zamora_role", "student");
          localStorage.setItem("zamora_student_id", data.id);
          if (data.institution_id) {
            localStorage.setItem("zamora_institution_id", data.institution_id);
          }
          router.push("/student");
          return;
        }
      }

      // 3. Teacher Portal Username + Faculty Password
      if (role === "teacher") {
        const { data, error } = await supabase
          .from("teachers")
          .select("id, full_name, username, portal_password, institution_id")
          .eq("username", cleanId)
          .maybeSingle();

        if (!error && data && data.portal_password === cleanPass) {
          localStorage.setItem("zamora_role", "teacher");
          localStorage.setItem("zamora_teacher_id", data.id);
          if (data.institution_id) {
            localStorage.setItem("zamora_institution_id", data.institution_id);
          }
          router.push("/teacher");
          return;
        }
      }

      // 4. Lookup email from `profiles` by username (if readable)
      const { data: profileRow } = await supabase
        .from("profiles")
        .select("id, email, username, role, institution_id")
        .eq("username", cleanId)
        .maybeSingle();

      if (profileRow?.email) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: profileRow.email,
          password: cleanPass,
        });
        if (!error) {
          await finalizeSessionAndRedirect(role, data.user?.id);
          return;
        }
      }

      // 5. Try synthetic portal email domains against Supabase Auth directly
      // (Works even when `profiles` table has RLS blocking anonymous SELECT)
      const candidateDomains = [
        "zamora.local",
        "zamora.app",
        "zamora.edu.pk",
        "noor.local",
        "noor.app",
        "school.local",
        "admin.local",
      ];

      for (const domain of candidateDomains) {
        const candidateEmail = `${cleanId.toLowerCase()}@${domain}`;
        const { data, error } = await supabase.auth.signInWithPassword({
          email: candidateEmail,
          password: cleanPass,
        });
        if (!error && data.user) {
          await finalizeSessionAndRedirect(role, data.user.id);
          return;
        }
      }

      throw new Error(
        "Invalid username/email or password. Please check your credentials and try again."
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
        padding: "24px 16px",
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
        {/* TOP BRAND HEADER WITH ZAMORA LOGO */}
        <div
          style={{
            background:
              "linear-gradient(135deg, #16244d 0%, #1e326b 55%, #16244d 100%)",
            padding: "22px 20px 20px",
            borderBottom: "3.5px solid #12b89a",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 13,
            }}
          >
            <ZamoraCrestLogo size={46} />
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
                    fontSize: 22,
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
                  ERP 2.0
                </span>
              </div>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  letterSpacing: "0.1em",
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
        <div style={{ padding: "26px 28px 28px" }}>
          <div style={{ textAlign: "center", marginBottom: 22 }}>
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

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 6,
              background: "#f1efe7",
              padding: 5,
              borderRadius: 14,
              border: "1px solid #e3dfd2",
              marginBottom: 20,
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
                      padding: "9px 6px",
                      borderRadius: 10,
                      border: 0,
                      background: isSelected
                        ? "linear-gradient(135deg, #4f63ac 0%, #374a8f 100%)"
                        : "transparent",
                      color: isSelected ? "#ffffff" : "#515b75",
                      fontSize: 12.5,
                      fontWeight: isSelected ? 800 : 700,
                      cursor: "pointer",
                      boxShadow: isSelected
                        ? "0 4px 12px rgba(55, 74, 143, 0.28)"
                        : "none",
                      transition: "all 0.16s ease",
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
