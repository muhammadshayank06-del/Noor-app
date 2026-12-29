"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import ZamoraLogo from "../components/ZamoraLogo";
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

const DEV_CONTACT_CACHE_KEY = "zamora_dev_contact_cache";
const USERNAME_EMAIL_CACHE_KEY = "zamora_username_email_map_v1";

type PortalChoice = "admin" | "teacher" | "student";
type AccountRole = "owner" | "admin" | "teacher" | "student";

type CachedLoginEntry = {
  email: string;
  record?: Record<string, unknown>;
};

function getCachedLoginEntry(
  role: string,
  username: string
): CachedLoginEntry | null {
  try {
    const raw = localStorage.getItem(USERNAME_EMAIL_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string | CachedLoginEntry>;
    const val = map[`${role}:${username.toLowerCase()}`];
    if (!val) return null;
    if (typeof val === "string") return { email: val };
    return val;
  } catch {
    return null;
  }
}

function setCachedLoginEntry(
  role: string,
  username: string,
  email: string,
  record?: Record<string, unknown>
) {
  try {
    const raw = localStorage.getItem(USERNAME_EMAIL_CACHE_KEY);
    const map = raw
      ? (JSON.parse(raw) as Record<string, string | CachedLoginEntry>)
      : {};
    map[`${role}:${username.toLowerCase()}`] = { email, record };
    localStorage.setItem(USERNAME_EMAIL_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

const PORTAL_CARDS: {
  id: PortalChoice;
  title: string;
  subtitle: string;
  badgeText: string;
  identifierLabel: string;
  identifierPlaceholder: string;
  passwordLabel: string;
  accentBg: string;
  accentGlow: string;
  borderHover: string;
}[] = [
  {
    id: "admin",
    title: "Login as Admin",
    subtitle: "Owner or Institution Administrator access",
    badgeText: "Admin & Owner Access",
    identifierLabel: "Admin Username or Owner Email",
    identifierPlaceholder: "admin01 or owner@zamora.edu.pk",
    passwordLabel: "Password",
    accentBg: "linear-gradient(135deg, #1b2d63 0%, #2d4899 100%)",
    accentGlow: "rgba(33, 54, 115, 0.36)",
    borderHover: "#3b56a8",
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
    accentGlow: "rgba(37, 99, 235, 0.36)",
    borderHover: "#2563eb",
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
    accentGlow: "rgba(16, 185, 129, 0.36)",
    borderHover: "#10b981",
  },
];

const ZAMORA_LOGIN_ANIMATIONS_CSS = `
  @keyframes zamoraCardEntrance {
    0% {
      opacity: 0;
      transform: translateY(22px) scale(0.97);
    }
    100% {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @keyframes zamoraItemSlideUp {
    0% {
      opacity: 0;
      transform: translateY(16px);
    }
    100% {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes zamoraCrestFloat {
    0%, 100% {
      transform: translateY(0px);
    }
    50% {
      transform: translateY(-4px);
    }
  }

  @keyframes zamoraRingPulse {
    0%, 100% {
      box-shadow:
        0 0 0 3px rgba(217, 189, 131, 0.28),
        0 14px 30px rgba(8, 15, 38, 0.55);
    }
    50% {
      box-shadow:
        0 0 0 6px rgba(18, 184, 154, 0.24),
        0 18px 36px rgba(8, 15, 38, 0.65);
    }
  }

  @keyframes zamoraSheenSweep {
    0% {
      transform: translateX(-140%) skewX(-20deg);
    }
    45%, 100% {
      transform: translateX(260%) skewX(-20deg);
    }
  }

  @keyframes zamoraModalPop {
    0% {
      opacity: 0;
      transform: scale(0.92) translateY(14px);
    }
    100% {
      opacity: 1;
      transform: scale(1) translateY(0);
    }
  }

  .zamora-login-shell-card {
    animation: zamoraCardEntrance 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .zamora-crest-frame {
    animation:
      zamoraCrestFloat 4.2s ease-in-out infinite,
      zamoraRingPulse 3.6s ease-in-out infinite;
    transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .zamora-crest-frame:hover {
    transform: scale(1.06) rotate(-1.5deg);
  }

  .zamora-portal-btn {
    position: relative;
    overflow: hidden;
    animation: zamoraItemSlideUp 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
    transition:
      transform 0.26s cubic-bezier(0.34, 1.56, 0.64, 1),
      box-shadow 0.26s ease,
      border-color 0.26s ease,
      background 0.26s ease;
  }

  .zamora-portal-btn::before {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(
      115deg,
      transparent 0%,
      rgba(255, 255, 255, 0.65) 48%,
      transparent 100%
    );
    transform: translateX(-140%) skewX(-20deg);
    transition: transform 0.7s ease;
    pointer-events: none;
  }

  .zamora-portal-btn:hover {
    transform: translateY(-3px) scale(1.012);
    background: #ffffff !important;
    box-shadow: 0 14px 28px -8px rgba(19, 32, 71, 0.16) !important;
  }

  .zamora-portal-btn:hover::before {
    transform: translateX(240%) skewX(-20deg);
  }

  .zamora-portal-btn:active {
    transform: translateY(0px) scale(0.985);
  }

  .zamora-portal-btn .zamora-portal-icon {
    transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .zamora-portal-btn:hover .zamora-portal-icon {
    transform: scale(1.09) rotate(-4deg);
  }

  .zamora-portal-btn .zamora-portal-chevron {
    transition: transform 0.24s ease, color 0.24s ease;
  }

  .zamora-portal-btn:hover .zamora-portal-chevron {
    transform: translateX(5px);
    color: #141f3d !important;
  }

  .zamora-dev-cta {
    position: relative;
    overflow: hidden;
    animation: zamoraItemSlideUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) 0.26s both;
    transition:
      transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
      box-shadow 0.25s ease,
      border-color 0.25s ease;
  }

  .zamora-dev-cta::after {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    width: 45%;
    height: 100%;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(255, 255, 255, 0.72),
      transparent
    );
    animation: zamoraSheenSweep 4.8s ease-in-out infinite;
    pointer-events: none;
  }

  .zamora-dev-cta:hover {
    transform: translateY(-2px) scale(1.01);
    border-color: #b88a36 !important;
    box-shadow: 0 10px 22px rgba(145, 110, 48, 0.22) !important;
  }

  .zamora-dev-cta:active {
    transform: scale(0.985);
  }

  .zamora-submit-btn {
    position: relative;
    overflow: hidden;
    transition:
      transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1),
      box-shadow 0.24s ease;
  }

  .zamora-submit-btn:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 16px 30px -8px rgba(33, 54, 115, 0.55) !important;
  }

  .zamora-submit-btn:active:not(:disabled) {
    transform: scale(0.985);
  }

  .zamora-input-field {
    transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
  }

  .zamora-input-field:focus {
    border-color: #25418f !important;
    background: #ffffff !important;
    box-shadow: 0 0 0 3.5px rgba(37, 65, 143, 0.12);
  }

  .zamora-form-stage {
    animation: zamoraItemSlideUp 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .zamora-modal-dialog {
    animation: zamoraModalPop 0.32s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .zamora-contact-tile {
    transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
  }

  .zamora-contact-tile:hover {
    transform: translateY(-2px);
    box-shadow: 0 10px 20px -8px rgba(19, 32, 71, 0.18);
  }
`;

function getDashboardRoute(role: string): string {
  const normalized = role.toLowerCase();
  if (normalized === "owner" || normalized === "platform_owner") return "/owner";
  if (normalized === "teacher") return "/teacher-dashboard";
  if (normalized === "student") return "/student-dashboard";
  return "/";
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
    try {
      const cached = localStorage.getItem(DEV_CONTACT_CACHE_KEY);
      if (cached) {
        setDevContact(JSON.parse(cached) as DeveloperContactInfo);
      }
    } catch {
      // Ignore storage errors
    }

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

      const fresh: DeveloperContactInfo = {
        badge: data.dev_badge || DEFAULT_DEV_CONTACT.badge,
        title: data.dev_title || DEFAULT_DEV_CONTACT.title,
        name: data.dev_name || DEFAULT_DEV_CONTACT.name,
        tagline: data.dev_tagline || DEFAULT_DEV_CONTACT.tagline,
        phoneDisplay,
        phoneRaw,
        whatsappNumber,
        email: data.dev_email || DEFAULT_DEV_CONTACT.email,
      };

      setDevContact(fresh);
      try {
        localStorage.setItem(DEV_CONTACT_CACHE_KEY, JSON.stringify(fresh));
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  const handleSelectPortal = (portalId: PortalChoice) => {
    setSelectedPortal(portalId);
    setIdentifier("");
    setPassword("");
    setErrorMsg(null);

    // Prefetch ONLY the route the user actually chose
    if (portalId === "admin") {
      router.prefetch("/");
    } else if (portalId === "teacher") {
      router.prefetch("/teacher-dashboard");
    } else {
      router.prefetch("/student-dashboard");
    }
  };

  const activePortal = selectedPortal
    ? PORTAL_CARDS.find((p) => p.id === selectedPortal)!
    : null;

  const whatsappHref = `https://wa.me/${devContact.whatsappNumber}?text=${encodeURIComponent(
    "Hello! I visited the ZAMORA ERP login portal and would like to inquire about Sponsorship / Advertisement."
  )}`;

  function saveSessionAndGoFast(
    targetRole: AccountRole,
    record?: Record<string, unknown> | null
  ) {
    if (record) {
      localStorage.setItem("zamora_user", JSON.stringify(record));

      const instId =
        targetRole === "admin" || targetRole === "owner"
          ? record.institution_id ?? record.id
          : record.institution_id;

      if (instId) {
        const resolvedInstId = String(instId);
        localStorage.setItem("zamora_institution_id", resolvedInstId);
        localStorage.setItem("institution_id", resolvedInstId);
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

    localStorage.setItem("zamora_role", targetRole);
    localStorage.setItem("role", targetRole);

    // Immediate hard navigation prevents Next.js client-router/middleware stall on first login
    window.location.replace(getDashboardRoute(targetRole));
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPortal || loading) return;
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
      // FAST PATH 1: Direct Owner email login (1 single request!)
      if (selectedPortal === "admin" && cleanId.includes("@")) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanId,
          password: cleanPass,
        });

        if (error || !data.user) {
          throw new Error(error?.message || "Invalid Owner email or password.");
        }

        saveSessionAndGoFast("owner", {
          id: data.user.id,
          email: data.user.email,
        });
        return;
      }

      const targetRole: AccountRole = selectedPortal;

      // FAST PATH 2: Cached username -> email + record (skips RPC completely = 1 single request!)
      const cachedEntry = getCachedLoginEntry(targetRole, cleanId);
      if (cachedEntry?.email) {
        const { data: authData, error: authErr } =
          await supabase.auth.signInWithPassword({
            email: cachedEntry.email,
            password: cleanPass,
          });

        if (!authErr && authData.user) {
          saveSessionAndGoFast(targetRole, {
            ...(cachedEntry.record || {}),
            id: authData.user.id,
            email: authData.user.email,
            username: cleanId,
          });
          return;
        }
      }

      // FALLBACK: First-time login on this device -> call RPC once and cache email + record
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

      if (rpcRes && rpcRes.try_auth_email) {
        const resolvedEmail = String(rpcRes.try_auth_email);
        const rec = (rpcRes.record as Record<string, unknown>) || {};

        const { data: authData, error: authErr } =
          await supabase.auth.signInWithPassword({
            email: resolvedEmail,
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

        // Cache email + record for instant <1s future logins on this device
        setCachedLoginEntry(targetRole, cleanId, resolvedEmail, rec);

        saveSessionAndGoFast(targetRole, {
          ...rec,
          id: authData.user.id,
          email: authData.user.email,
          username: cleanId,
        });
        return;
      }

      if (rpcRes && rpcRes.ok) {
        saveSessionAndGoFast(
          targetRole,
          rpcRes.record as Record<string, unknown>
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
          "radial-gradient(circle at 15% 12%, #e6ecfa 0%, #f6f3ea 48%, #eae4d6 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px 14px",
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        color: "#18223c",
      }}
    >
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_LOGIN_ANIMATIONS_CSS }}
      />

      <div
        className="zamora-login-shell-card"
        style={{
          width: "100%",
          maxWidth: 460,
          background: "#fffdf8",
          borderRadius: 28,
          overflow: "hidden",
          border: "1px solid rgba(25, 40, 84, 0.14)",
          boxShadow:
            "0 30px 70px -15px rgba(18, 30, 66, 0.25), 0 10px 24px -8px rgba(18, 30, 66, 0.1)",
        }}
      >
        {/* TOP BRAND HEADER WITH LIVE ZAMORA LOGO */}
        <div
          style={{
            background:
              "radial-gradient(circle at 85% 15%, rgba(18, 184, 154, 0.22) 0%, transparent 45%), radial-gradient(circle at 15% 85%, rgba(217, 189, 131, 0.22) 0%, transparent 45%), linear-gradient(135deg, #101b3d 0%, #1d326e 55%, #111d42 100%)",
            padding: selectedPortal ? "20px 20px 18px" : "28px 20px 24px",
            borderBottom: "3.5px solid #12b89a",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: -55,
              right: -45,
              width: 170,
              height: 170,
              borderRadius: "50%",
              border: "1px solid rgba(255,255,255,0.09)",
              pointerEvents: "none",
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: -65,
              left: -35,
              width: 150,
              height: 150,
              borderRadius: "50%",
              border: "1px solid rgba(217, 189, 131, 0.14)",
              pointerEvents: "none",
            }}
          />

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
                zIndex: 2,
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "5px 11px",
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.24)",
                background: "rgba(255,255,255,0.12)",
                backdropFilter: "blur(6px)",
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
            <div
              style={{
                position: "relative",
                zIndex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
              }}
            >
              <div
                className="zamora-crest-frame"
                style={{
                  width: 82,
                  height: 82,
                  borderRadius: 22,
                  overflow: "hidden",
                  border: "2.5px solid #e3c88d",
                  background: "#132047",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <ZamoraLogo size={82} alt="ZAMORA Logo" />
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 13,
                }}
              >
                <span
                  style={{
                    fontSize: 26,
                    fontWeight: 900,
                    letterSpacing: "0.09em",
                    color: "#ffffff",
                    lineHeight: 1.1,
                    textShadow: "0 2px 10px rgba(0,0,0,0.25)",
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
                    padding: "3px 8.5px",
                    borderRadius: 999,
                    background: "rgba(18, 184, 154, 0.24)",
                    color: "#6ef7dc",
                    border: "1px solid rgba(110, 247, 220, 0.4)",
                  }}
                >
                  ERP
                </span>
              </div>

              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  color: "#e6d6b3",
                  marginTop: 6,
                }}
              >
                LEARN • GROW • SUCCEED
              </div>
            </div>
          ) : (
            <div
              style={{
                position: "relative",
                zIndex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                paddingTop: 14,
              }}
            >
              <div
                className="zamora-crest-frame"
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 16,
                  overflow: "hidden",
                  border: "2px solid #e3c88d",
                  background: "#132047",
                  flexShrink: 0,
                }}
              >
                <ZamoraLogo size={58} alt="ZAMORA Logo" />
              </div>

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
                      background: "rgba(18, 184, 154, 0.24)",
                      color: "#6ef7dc",
                      border: "1px solid rgba(110, 247, 220, 0.4)",
                    }}
                  >
                    ERP
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: "0.1em",
                    color: "#e6d6b3",
                    marginTop: 4,
                  }}
                >
                  LEARN • GROW • SUCCEED
                </div>
              </div>
            </div>
          )}
        </div>

        {/* CARD BODY */}
        <div style={{ padding: "24px 22px 24px" }}>
          {!selectedPortal ? (
            <>
              <div style={{ textAlign: "center", marginBottom: 20 }}>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "5px 13px",
                    borderRadius: 999,
                    background: "linear-gradient(135deg, #eef2fb, #f7f0df)",
                    border: "1px solid #d7d4c8",
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    color: "#2c3f7a",
                    marginBottom: 10,
                  }}
                >
                  <Building2 size={12} color="#9e7b3f" /> INSTITUTION CONSOLE
                </div>

                <h1
                  style={{
                    margin: "0 0 5px",
                    fontSize: 24.5,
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
                {PORTAL_CARDS.map((portal, idx) => (
                  <button
                    key={portal.id}
                    type="button"
                    className="zamora-portal-btn"
                    onClick={() => handleSelectPortal(portal.id)}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 14,
                      padding: "14px 15px",
                      borderRadius: 17,
                      border: "1.5px solid #e3dfd2",
                      background:
                        "linear-gradient(135deg, #fffefb 0%, #f8f5ec 100%)",
                      textAlign: "left",
                      cursor: "pointer",
                      boxShadow: "0 6px 16px -4px rgba(18, 30, 66, 0.08)",
                      animationDelay: `${0.07 * (idx + 1)}s`,
                    }}
                  >
                    <div
                      className="zamora-portal-icon"
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 14,
                        background: portal.accentBg,
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                        boxShadow: `0 8px 16px -4px ${portal.accentGlow}`,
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
                          marginTop: 2.5,
                        }}
                      >
                        {portal.subtitle}
                      </div>
                    </div>

                    <ChevronRight
                      size={19}
                      color="#7d87a1"
                      className="zamora-portal-chevron"
                    />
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
            <div className="zamora-form-stage">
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
                      className="zamora-input-field"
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
                      className="zamora-input-field"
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
                  className="zamora-submit-btn"
                  style={{
                    width: "100%",
                    padding: "13.5px 18px",
                    borderRadius: 14,
                    border: 0,
                    background: loading
                      ? "#8b98c7"
                      : "linear-gradient(135deg, #1b2f69 0%, #3a529c 100%)",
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
            </div>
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
              className="zamora-dev-cta"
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
                padding: "11px 16px",
                borderRadius: 14,
                border: "1.5px solid #d5c191",
                background:
                  "linear-gradient(135deg, #fffdf7 0%, #f8ebd0 100%)",
                color: "#6b4b1b",
                fontSize: 12.5,
                fontWeight: 800,
                cursor: "pointer",
                boxShadow: "0 5px 14px rgba(145, 110, 48, 0.14)",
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
            background: "rgba(19, 32, 71, 0.62)",
            backdropFilter: "blur(5px)",
            display: "grid",
            placeItems: "center",
            padding: 16,
          }}
        >
          <div
            className="zamora-modal-dialog"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 420,
              borderRadius: 24,
              overflow: "hidden",
              background: "#fffdf8",
              border: "1px solid rgba(25, 40, 84, 0.15)",
              boxShadow: "0 26px 65px rgba(13, 22, 51, 0.38)",
              position: "relative",
            }}
          >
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
                {devContact.phoneDisplay && (
                  <a
                    href={`tel:${devContact.phoneRaw}`}
                    className="zamora-contact-tile"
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

                {devContact.whatsappNumber && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="zamora-contact-tile"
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

                {devContact.email && (
                  <a
                    href={`mailto:${devContact.email}?subject=${encodeURIComponent(
                      "Sponsorship / Advertisement Inquiry — ZAMORA ERP"
                    )}`}
                    className="zamora-contact-tile"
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
