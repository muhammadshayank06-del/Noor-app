"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  GraduationCap,
  BookOpen,
  Building2,
  Loader2,
  Sparkles,
  UserCog,
  ChevronRight,
  Phone,
  MessageCircle,
  Megaphone,
  Code2,
  X,
} from "lucide-react";

type DeveloperContactInfo = {
  badge: string;
  title: string;
  name: string;
  tagline: string;
  phoneDisplay: string;
  phoneRaw: string;
  whatsappNumber: string;
  email: string;
};

const DEFAULT_DEV_CONTACT: DeveloperContactInfo = {
  badge: "Sponsors & Advertisements",
  title: "Developer & Sponsorship Desk",
  name: "ZAMORA ERP Developer",
  tagline:
    "For brand sponsorships, campus advertisements, or custom institution software development, reach out directly:",
  phoneDisplay: "+92 300 0000000",
  phoneRaw: "+923000000000",
  whatsappNumber: "923000000000",
  email: "developer@zamora.edu.pk",
};

type PortalChoice = "admin" | "teacher" | "student";
type AccountRole = "owner" | "admin" | "teacher" | "student";

const PORTAL_CARDS: {
  id: PortalChoice;
  title: string;
  subtitle: string;
  badgeText: string;
  identifierLabel: string;
  identifierPlaceholder: string;
  passwordLabel: string;
  accentBg: string;
  accentColor: string;
}[] = [
  {
    id: "admin",
    title: "Login as Admin",
    subtitle: "Owner or Institution Administrator access",
    badgeText: "Admin & Owner Access",
    identifierLabel: "Admin Username or Owner Email",
    identifierPlaceholder: "admin01 or owner@zamora.edu.pk",
    passwordLabel: "Password",
    accentBg: "linear-gradient(135deg, #1b2d63 0%, #2a438c 100%)",
    accentColor: "#ffffff",
  },
  {
    id: "teacher",
    title: "Login as Teacher",
    subtitle: "Classroom, attendance & grading portal",
    badgeText: "Faculty Mode",
    identifierLabel: "Teacher Username",
    identifierPlaceholder: "sardar1122",
    passwordLabel: "Teacher Password",
    accentBg: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
    accentColor: "#ffffff",
  },
  {
    id: "student",
    title: "Login as Student",
    subtitle: "Academic dashboard & fee records",
    badgeText: "Student Mode",
    identifierLabel: "Student Username",
    identifierPlaceholder: "shayan1234",
    passwordLabel: "Student Password",
    accentBg: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    accentColor: "#ffffff",
  },
];

function OfficialZamoraCrest({ size = 64 }: { size?: number }) {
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
  const [selectedPortal, setSelectedPortal] = useState<PortalChoice | null>(
    null
  );
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showDevContact, setShowDevContact] = useState(false);
  const [devContact, setDevContact] =
    useState<DeveloperContactInfo>(DEFAULT_DEV_CONTACT);

  const fetchPlatformContact = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("platform_settings")
      .select(
        "dev_badge, dev_title, dev_name, dev_tagline, dev_phone, dev_whatsapp, dev_email"
      )
      .eq("id", "default")
      .maybeSingle();

    if (error) {
      console.error("Failed to load platform_settings:", error.message);
      return;
    }

    if (data) {
      const phoneDisplay = data.dev_phone || DEFAULT_DEV_CONTACT.phoneDisplay;
      const phoneRaw = phoneDisplay.replace(/[^+0-9]/g, "");
      const whatsappNumber = (
        data.dev_whatsapp || phoneDisplay.replace(/[^0-9]/g, "")
      ).replace(/[^0-9]/g, "");

      setDevContact({
        badge: data.dev_badge || DEFAULT_DEV_CONTACT.badge,
        title: data.dev_title || DEFAULT_DEV_CONTACT.title,
        name: data.dev_name || DEFAULT_DEV_CONTACT.name,
        tagline: data.dev_tagline || DEFAULT_DEV_CONTACT.tagline,
        phoneDisplay,
        phoneRaw,
        whatsappNumber,
        email: data.dev_email || DEFAULT_DEV_CONTACT.email,
      });
    }
  }, []);

  useEffect(() => {
    void fetchPlatformContact();
  }, [fetchPlatformContact]);

  const activePortal = selectedPortal
    ? PORTAL_CARDS.find((p) => p.id === selectedPortal)!
    : null;

  const whatsappHref = `https://wa.me/${devContact.whatsappNumber}?text=${encodeURIComponent(
    "Hello! I visited the ZAMORA ERP login portal and would like to inquire about Sponsorship / Advertisement."
  )}`;

  async function saveSessionAndGo(
    targetRole: AccountRole,
    record?: Record<string, unknown> | null,
    authUserId?: string | null
  ) {
    localStorage.setItem("zamora_role", targetRole);
    localStorage.setItem("role", targetRole);

    if (record) {
      localStorage.setItem("zamora_user", JSON.stringify(record));

      const instId =
        targetRole === "admin" || targetRole === "owner"
          ? record.institution_id ?? record.id
          : record.institution_id;

      if (instId) {
        localStorage.setItem("zamora_institution_id", String(instId));
        localStorage.setItem("institution_id", String(instId));
      }

      if (targetRole === "student") {
        const sid =
          record.student_id ??
          record.entity_id ??
          record.user_id ??
          record.id;
        if (sid) {
          localStorage.setItem("zamora_student_id", String(sid));
          localStorage.setItem("student_id", String(sid));
        }
      }

      if (targetRole === "teacher") {
        const tid =
          record.teacher_id ??
          record.entity_id ??
          record.user_id ??
          record.id;
        if (tid) {
          localStorage.setItem("zamora_teacher_id", String(tid));
          localStorage.setItem("teacher_id", String(tid));
        }
      }
    }

    if (authUserId && supabase) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("institution_id, role")
        .eq("id", authUserId)
        .maybeSingle();

      if (prof?.institution_id) {
        localStorage.setItem("zamora_institution_id", prof.institution_id);
        localStorage.setItem("institution_id", prof.institution_id);
      }
    }

    router.replace("/");
    router.refresh();
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPortal) return;
    setErrorMsg(null);

    const cleanId = identifier.trim();
    const cleanPass = password.trim();

    if (!cleanId || !cleanPass) {
      setErrorMsg(
        selectedPortal === "admin"
          ? "Please enter your Admin username or Owner email and password."
          : `Please enter your ${
              selectedPortal === "teacher" ? "Teacher" : "Student"
            } username and password.`
      );
      return;
    }

    if (!supabase) {
      setErrorMsg("Database connection is not configured.");
      return;
    }

    setLoading(true);

    try {
      // 1. ADMIN PORTAL: Dual Authority (Email -> Owner Dashboard | Username -> Admin Dashboard)
      if (selectedPortal === "admin" && cleanId.includes("@")) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanId,
          password: cleanPass,
        });

        if (error || !data.user) {
          throw new Error(error?.message || "Invalid Owner email or password.");
        }

        await saveSessionAndGo(
          "owner",
          { id: data.user.id, email: data.user.email },
          data.user.id
        );
        return;
      }

      // 2. ADMIN (Username), TEACHER (Username), STUDENT (Username): Resolve via RPC
      const targetRole: AccountRole = selectedPortal;

      const { data: rpcRes, error: rpcErr } = await supabase.rpc(
        "zamora_portal_login",
        {
          p_role: targetRole,
          p_identifier: cleanId,
          p_password: cleanPass,
        }
      );

      if (rpcErr) {
        throw new Error(`Authentication service error: ${rpcErr.message}`);
      }

      // If username resolves to a Supabase Auth account (`try_auth_email`), sign in with Supabase Auth!
      if (rpcRes && rpcRes.try_auth_email) {
        const { data: authData, error: authErr } =
          await supabase.auth.signInWithPassword({
            email: String(rpcRes.try_auth_email),
            password: cleanPass,
          });

        if (authErr || !authData.user) {
          throw new Error(
            `Invalid ${
              targetRole === "admin"
                ? "Admin"
                : targetRole === "teacher"
                ? "Teacher"
                : "Student"
            } username or password. Please check and try again.`
          );
        }

        const rec = (rpcRes.record as Record<string, unknown>) || {};
        await saveSessionAndGo(
          targetRole,
          {
            ...rec,
            id: authData.user.id,
            email: authData.user.email,
            username: cleanId,
          },
          authData.user.id
        );
        return;
      }

      // Otherwise direct DB match (institutions / students / login_credentials)
      if (rpcRes && rpcRes.ok) {
        await saveSessionAndGo(
          targetRole,
          rpcRes.record as Record<string, unknown>,
          null
        );
        return;
      }

      throw new Error(
        `Invalid ${
          targetRole === "admin"
            ? "Admin"
            : targetRole === "teacher"
            ? "Teacher"
            : "Student"
        } username or password. Please check and try again.`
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

  function renderPortalIcon(id: PortalChoice) {
    if (id === "admin") return <UserCog size={23} color="#ffffff" />;
    if (id === "teacher") return <BookOpen size={22} color="#ffffff" />;
    return <GraduationCap size={23} color="#ffffff" />;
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
            padding: selectedPortal ? "20px 20px 18px" : "26px 20px 22px",
            borderBottom: "3.5px solid #12b89a",
            position: "relative",
          }}
        >
          {selectedPortal && (
            <button
              type="button"
              onClick={() => {
                setSelectedPortal(null);
                setIdentifier("");
                setPassword("");
                setErrorMsg(null);
              }}
              style={{
                position: "absolute",
                left: 14,
                top: 14,
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "5px 10px",
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.22)",
                background: "rgba(255,255,255,0.1)",
                color: "#ffffff",
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={13} /> Portals
            </button>
          )}

          {!selectedPortal ? (
            /* LANDING HEADER: CENTERED CREST + ZAMORA ERP */
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
              }}
            >
              <OfficialZamoraCrest size={68} />
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 10,
                }}
              >
                <span
                  style={{
                    fontSize: 25,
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
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    padding: "3px 8px",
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
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: "0.1em",
                  color: "#d9e3ff",
                  marginTop: 5,
                }}
              >
                Learn • Grow • Succeed
              </div>
            </div>
          ) : (
            /* COMPACT HEADER WHEN LOGIN FORM IS OPEN */
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                paddingTop: 12,
              }}
            >
              <OfficialZamoraCrest size={54} />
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
          )}
        </div>

        {/* CARD BODY */}
        <div style={{ padding: "24px 22px 24px" }}>
          {!selectedPortal ? (
            /* VIEW 1: 3-PORTAL SELECTION SCREEN */
            <>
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
                    fontSize: 24,
                    fontWeight: 900,
                    letterSpacing: "-0.02em",
                    color: "#141f3d",
                  }}
                >
                  Welcome to ZAMORA
                </h1>
                <p
                  style={{
                    margin: 0,
                    fontSize: 13,
                    color: "#69738c",
                    fontWeight: 500,
                  }}
                >
                  Select your portal to continue
                </p>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  marginBottom: 18,
                }}
              >
                {PORTAL_CARDS.map((portal) => (
                  <button
                    key={portal.id}
                    type="button"
                    onClick={() => {
                      setSelectedPortal(portal.id);
                      setIdentifier("");
                      setPassword("");
                      setErrorMsg(null);
                    }}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 14,
                      padding: "14px 15px",
                      borderRadius: 16,
                      border: "1.5px solid #e3dfd2",
                      background: "#faf8f2",
                      textAlign: "left",
                      cursor: "pointer",
                      boxShadow: "0 4px 14px -4px rgba(18, 30, 66, 0.07)",
                      transition: "all 0.16s ease",
                    }}
                  >
                    <div
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 13,
                        background: portal.accentBg,
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                        boxShadow: "0 6px 14px -4px rgba(19, 32, 71, 0.32)",
                      }}
                    >
                      {renderPortalIcon(portal.id)}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 15.5,
                          fontWeight: 800,
                          color: "#141f3d",
                          lineHeight: 1.25,
                        }}
                      >
                        {portal.title}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 500,
                          color: "#69738c",
                          marginTop: 2,
                        }}
                      >
                        {portal.subtitle}
                      </div>
                    </div>

                    <ChevronRight size={18} color="#7d87a1" />
                  </button>
                ))}
              </div>

              <div
                style={{
                  textAlign: "center",
                  fontSize: 11.5,
                  color: "#737d96",
                  fontWeight: 500,
                }}
              >
                Need assistance? Contact your institution support.
              </div>
            </>
          ) : (
            /* VIEW 2: LOGIN FORM FOR SELECTED PORTAL */
            <>
              <div style={{ textAlign: "center", marginBottom: 18 }}>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 11,
                    fontWeight: 800,
                    color: "#0f8c76",
                    background: "#e6f8f4",
                    padding: "4px 11px",
                    borderRadius: 999,
                    border: "1px solid #bcebe1",
                    marginBottom: 9,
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
                  {activePortal?.badgeText}
                </div>

                <h1
                  style={{
                    margin: "0 0 4px",
                    fontSize: 23,
                    fontWeight: 900,
                    letterSpacing: "-0.02em",
                    color: "#141f3d",
                  }}
                >
                  {activePortal?.title}
                </h1>
                <p
                  style={{
                    margin: 0,
                    fontSize: 12.5,
                    color: "#69738c",
                    fontWeight: 500,
                  }}
                >
                  {activePortal?.subtitle}
                </p>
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
                    {activePortal?.identifierLabel}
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
                      {selectedPortal === "admin" &&
                      identifier.includes("@") ? (
                        <Mail size={16} />
                      ) : selectedPortal === "student" ? (
                        <GraduationCap size={17} />
                      ) : selectedPortal === "teacher" ? (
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
                      placeholder={activePortal?.identifierPlaceholder}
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
                    {activePortal?.passwordLabel}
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
                      <Loader2 size={17} className="animate-spin" />{" "}
                      Authenticating...
                    </>
                  ) : (
                    <>
                      Sign In to Portal <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          {/* DEVELOPER / SPONSORS & ADVERTISEMENT CONTACT BUTTON */}
          <div
            style={{
              marginTop: 18,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={() => {
                setShowDevContact(true);
                void fetchPlatformContact();
              }}
              style={{
                width: "100%",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                padding: "10.5px 16px",
                borderRadius: 13,
                border: "1px solid #d5c191",
                background:
                  "linear-gradient(135deg, #fffdf7 0%, #f9efd8 100%)",
                color: "#6f4e1d",
                fontSize: 12.5,
                fontWeight: 800,
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(145, 110, 48, 0.12)",
                transition: "all 0.18s ease",
              }}
            >
              <Megaphone size={15} color="#a87c32" />
              <span>Contact Developer • Sponsors &amp; Ads</span>
            </button>
          </div>

          {/* SHARED FOOTER */}
          <div
            style={{
              marginTop: 18,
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

      {/* DEVELOPER & SPONSORSHIP CONTACT MODAL */}
      {showDevContact && (
        <div
          onClick={() => setShowDevContact(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(19, 32, 71, 0.58)",
            backdropFilter: "blur(4px)",
            display: "grid",
            placeItems: "center",
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 420,
              borderRadius: 24,
              overflow: "hidden",
              background: "#fffdf8",
              border: "1px solid rgba(25, 40, 84, 0.15)",
              boxShadow: "0 24px 60px rgba(13, 22, 51, 0.35)",
              position: "relative",
            }}
          >
            {/* MODAL HEADER */}
            <div
              style={{
                background:
                  "linear-gradient(135deg, #132047 0%, #1c3069 60%, #132047 100%)",
                padding: "18px 20px",
                borderBottom: "3px solid #12b89a",
                color: "#ffffff",
                position: "relative",
              }}
            >
              <button
                type="button"
                onClick={() => setShowDevContact(false)}
                aria-label="Close contact dialog"
                style={{
                  position: "absolute",
                  top: 14,
                  right: 14,
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.22)",
                  background: "rgba(255,255,255,0.1)",
                  color: "#ffffff",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                }}
              >
                <X size={16} />
              </button>

              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: "rgba(18, 184, 154, 0.22)",
                  border: "1px solid rgba(94, 242, 214, 0.35)",
                  color: "#5ef2d6",
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  marginBottom: 8,
                }}
              >
                <Sparkles size={11} />
                {devContact.badge}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    background: "rgba(255,255,255,0.12)",
                    border: "1px solid rgba(255,255,255,0.2)",
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <Code2 size={22} color="#ffffff" />
                </div>
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 17.5,
                      fontWeight: 900,
                      color: "#ffffff",
                    }}
                  >
                    {devContact.title}
                  </h2>
                  <p
                    style={{
                      margin: "2px 0 0",
                      fontSize: 12,
                      color: "#d9e3ff",
                      fontWeight: 600,
                    }}
                  >
                    {devContact.name}
                  </p>
                </div>
              </div>
            </div>

            {/* MODAL BODY */}
            <div style={{ padding: "20px" }}>
              <p
                style={{
                  margin: "0 0 16px",
                  fontSize: 13,
                  lineHeight: 1.55,
                  color: "#515b75",
                  fontWeight: 500,
                }}
              >
                {devContact.tagline}
              </p>

              <div style={{ display: "grid", gap: 10 }}>
                {/* DIRECT PHONE CALL */}
                {devContact.phoneDisplay && (
                  <a
                    href={`tel:${devContact.phoneRaw}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "12px 14px",
                      borderRadius: 14,
                      border: "1.5px solid #e3dfd2",
                      background: "#faf8f2",
                      textDecoration: "none",
                      color: "#141f3d",
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 11,
                        background: "#eef2fb",
                        color: "#1b2d63",
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      <Phone size={18} />
                    </div>
                    <div>
                      <span
                        style={{
                          display: "block",
                          fontSize: 10.5,
                          fontWeight: 800,
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          color: "#737d96",
                        }}
                      >
                        Direct Phone Call
                      </span>
                      <strong style={{ fontSize: 14, color: "#141f3d" }}>
                        {devContact.phoneDisplay}
                      </strong>
                    </div>
                  </a>
                )}

                {/* WHATSAPP DIRECT */}
                {devContact.whatsappNumber && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "12px 14px",
                      borderRadius: 14,
                      border: "1.5px solid #bcebe1",
                      background: "#e6f8f4",
                      textDecoration: "none",
                      color: "#0b5e4f",
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 11,
                        background: "#12b89a",
                        color: "#ffffff",
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      <MessageCircle size={18} />
                    </div>
                    <div>
                      <span
                        style={{
                          display: "block",
                          fontSize: 10.5,
                          fontWeight: 800,
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          color: "#0f8c76",
                        }}
                      >
                        WhatsApp Chat
                      </span>
                      <strong style={{ fontSize: 14 }}>
                        {devContact.phoneDisplay}
                      </strong>
                    </div>
                  </a>
                )}

                {/* DIRECT EMAIL */}
                {devContact.email && (
                  <a
                    href={`mailto:${devContact.email}?subject=${encodeURIComponent(
                      "Sponsorship / Advertisement Inquiry — ZAMORA ERP"
                    )}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "12px 14px",
                      borderRadius: 14,
                      border: "1.5px solid #e3dfd2",
                      background: "#faf8f2",
                      textDecoration: "none",
                      color: "#141f3d",
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 11,
                        background: "#fcf4e3",
                        color: "#9b7435",
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      <Mail size={18} />
                    </div>
                    <div>
                      <span
                        style={{
                          display: "block",
                          fontSize: 10.5,
                          fontWeight: 800,
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          color: "#737d96",
                        }}
                      >
                        Official Email
                      </span>
                      <strong
                        style={{
                          fontSize: 13.5,
                          color: "#141f3d",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {devContact.email}
                      </strong>
                    </div>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
