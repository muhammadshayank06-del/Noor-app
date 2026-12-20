"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type LoginRole = "platform_owner" | "admin" | "teacher" | "student";

type LoginResponse = {
  success?: boolean;
  error?: string;
  session?: {
    access_token: string;
    refresh_token: string;
  };
};

const ROLE_TABS: {
  value: LoginRole;
  label: string;
  badge: string;
  accent: string;
  accentSoft: string;
  gradient: string;
}[] = [
  {
    value: "platform_owner",
    label: "Owner",
    badge: "SUPER ADMIN PORTAL",
    accent: "#B45309",
    accentSoft: "#FEF6E4",
    gradient: "linear-gradient(135deg, #3B2667 0%, #78350F 100%)",
  },
  {
    value: "admin",
    label: "Admin",
    badge: "INSTITUTION CONSOLE",
    accent: "#5B3689",
    accentSoft: "#F3EEFC",
    gradient: "linear-gradient(135deg, #2E1D57 0%, #6842A3 100%)",
  },
  {
    value: "teacher",
    label: "Teacher",
    badge: "FACULTY WORKSPACE",
    accent: "#0E7490",
    accentSoft: "#ECFEFF",
    gradient: "linear-gradient(135deg, #2B2261 0%, #0E7490 100%)",
  },
  {
    value: "student",
    label: "Student",
    badge: "SCHOLAR PORTAL",
    accent: "#047857",
    accentSoft: "#ECFDF5",
    gradient: "linear-gradient(135deg, #2E215E 0%, #047857 100%)",
  },
];

function ZamoraCrestLogo() {
  return (
    <svg
      width="86"
      height="86"
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="ZAMORA Academic Crest Logo"
      style={{ display: "block", margin: "0 auto" }}
    >
      <defs>
        <linearGradient id="zamoraGoldFrame" x1="12" y1="8" x2="108" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0B8" />
          <stop offset="35%" stopColor="#E6BE67" />
          <stop offset="70%" stopColor="#B88428" />
          <stop offset="100%" stopColor="#F6DC94" />
        </linearGradient>

        <linearGradient id="zamoraRoyalCore" x1="20" y1="14" x2="100" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1F1042" />
          <stop offset="52%" stopColor="#3F2373" />
          <stop offset="100%" stopColor="#653B9E" />
        </linearGradient>

        <linearGradient id="zamoraLetterGold" x1="36" y1="36" x2="84" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF4CC" />
          <stop offset="48%" stopColor="#F1CD78" />
          <stop offset="100%" stopColor="#C99636" />
        </linearGradient>

        <radialGradient id="zamoraHalo" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(60 44) rotate(90) scale(48)">
          <stop offset="0%" stopColor="#F7DC94" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#F7DC94" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Outer Metallic Gold Octagonal Academic Crest */}
      <path
        d="M60 6L96 18C101.5 19.8 105 25 105 30.8V62.5C105 84.8 87.2 103.8 63.4 113.2C61.2 114.1 58.8 114.1 56.6 113.2C32.8 103.8 15 84.8 15 62.5V30.8C15 25 18.5 19.8 24 18L60 6Z"
        fill="url(#zamoraGoldFrame)"
      />

      {/* Inner Royal Indigo Shield */}
      <path
        d="M60 11.5L92.2 22.2C96.3 23.6 99 27.4 99 31.7V61.8C99 81.3 83.4 98.1 62.5 106.5C60.9 107.1 59.1 107.1 57.5 106.5C36.6 98.1 21 81.3 21 61.8V31.7C21 27.4 23.7 23.6 27.8 22.2L60 11.5Z"
        fill="url(#zamoraRoyalCore)"
      />

      {/* Subtle Inner Gold Hairline Border */}
      <path
        d="M60 16.5L88.6 26C91.5 27 93.5 29.7 93.5 32.8V61.2C93.5 78.3 79.9 93 61.6 100.4C60.6 100.8 59.4 100.8 58.4 100.4C40.1 93 26.5 78.3 26.5 61.2V32.8C26.5 29.7 28.5 27 31.4 26L60 16.5Z"
        stroke="url(#zamoraGoldFrame)"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />

      {/* Ambient Crown Glow */}
      <circle cx="60" cy="54" r="36" fill="url(#zamoraHalo)" />

      {/* Top North-Star / Torch Emblem */}
      <path
        d="M60 22L62.2 27.8L68 30L62.2 32.2L60 38L57.8 32.2L52 30L57.8 27.8L60 22Z"
        fill="url(#zamoraLetterGold)"
      />

      {/* Sculpted Geometric Z Monogram */}
      <path
        d="M40 42.5H80V49.2L52.8 72.5H80.5V80H39.5V73.3L66.7 50H40V42.5Z"
        fill="url(#zamoraLetterGold)"
      />

      {/* Stylized Open Book Foundation Under the Z */}
      <path
        d="M38 86.5C44.5 84.2 52.5 85 60 88.8C67.5 85 75.5 84.2 82 86.5V91.5C75.2 89.4 67.4 90.2 60 94C52.6 90.2 44.8 89.4 38 91.5V86.5Z"
        fill="url(#zamoraLetterGold)"
        fillOpacity="0.92"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();

  const [selectedRole, setSelectedRole] = useState<LoginRole>("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const activeTheme =
    ROLE_TABS.find((t) => t.value === selectedRole) || ROLE_TABS[1];

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!supabase) {
      setError("Login service is unavailable. Please try again later.");
      return;
    }

    const loginValue = username.trim();

    if (!loginValue || !password) {
      setError("Please enter your login details.");
      return;
    }

    setLoading(true);

    try {
      // 1. PLATFORM OWNER LOGIN (Email + Password)
      if (selectedRole === "platform_owner") {
        const { data, error: loginError } =
          await supabase.auth.signInWithPassword({
            email: loginValue,
            password,
          });

        if (loginError || !data.user) {
          throw new Error("Invalid owner email or password.");
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .maybeSingle();

        if (profileError || !profile || profile.role !== "platform_owner") {
          await supabase.auth.signOut();
          throw new Error("This account does not have Platform Owner access.");
        }

        router.replace("/");
        return;
      }

      // 2. INSTITUTION ADMIN LOGIN (Supports Admin Username + Admin Code OR Email)
      if (selectedRole === "admin") {
        const cleanAdmin = loginValue.toLowerCase();
        const resolvedEmail = cleanAdmin.includes("@")
          ? cleanAdmin
          : `${cleanAdmin}@zamora-login.example.com`;

        const { data, error: loginError } =
          await supabase.auth.signInWithPassword({
            email: resolvedEmail,
            password,
          });

        if (loginError || !data.user) {
          throw new Error("Invalid Admin Username/Email or Admin Code.");
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role, institution_id")
          .eq("id", data.user.id)
          .maybeSingle();

        if (profileError || !profile || profile.role !== "admin") {
          await supabase.auth.signOut();
          throw new Error("This account does not have Institution Admin access.");
        }

        if (profile.institution_id) {
          const { data: inst } = await supabase
            .from("institutions")
            .select("status")
            .eq("id", profile.institution_id)
            .maybeSingle();

          if (inst?.status === "suspended") {
            await supabase.auth.signOut();
            throw new Error(
              "This institution is currently suspended. Please contact the Platform Owner."
            );
          }
        }

        router.replace("/");
        return;
      }

      // 3. STUDENT / TEACHER LOGIN
      const response = await fetch("/api/auth/username-login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: loginValue,
          password,
          role: selectedRole,
        }),
      });

      const responseText = await response.text();

      let result: LoginResponse;

      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(
          `Login server returned an invalid response (HTTP ${response.status}). Please try again.`
        );
      }

      if (!response.ok || !result.success || !result.session) {
        throw new Error(result.error || "Invalid username or password.");
      }

      const { error: sessionError } = await supabase.auth.setSession({
        access_token: result.session.access_token,
        refresh_token: result.session.refresh_token,
      });

      if (sessionError) {
        throw new Error("Unable to complete login. Please try again.");
      }

      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        await supabase.auth.signOut();
        throw new Error("Unable to verify your account.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userData.user.id)
        .maybeSingle();

      if (profileError || !profile || profile.role !== selectedRole) {
        await supabase.auth.signOut();
        throw new Error("Your account does not have the selected login role.");
      }

      if (selectedRole === "student") {
        router.replace("/student-dashboard");
      } else {
        router.replace("/teacher-dashboard");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <style jsx>{`
        * {
          box-sizing: border-box;
        }

        .login-page {
          position: relative;
          min-height: 100vh;
          min-height: 100dvh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 26px 16px;
          overflow: hidden;
          background:
            radial-gradient(
              circle at 12% 14%,
              rgba(139, 92, 246, 0.28),
              transparent 36%
            ),
            radial-gradient(
              circle at 88% 18%,
              rgba(14, 116, 144, 0.16),
              transparent 34%
            ),
            radial-gradient(
              circle at 82% 88%,
              rgba(232, 185, 92, 0.34),
              transparent 38%
            ),
            radial-gradient(
              circle at 16% 85%,
              rgba(16, 185, 129, 0.14),
              transparent 32%
            ),
            linear-gradient(145deg, #ede6fb 0%, #f7f4fe 48%, #fdf6ea 100%);
          font-family: Arial, Helvetica, sans-serif;
          color: #23183d;
        }

        .ambient-orb-1 {
          position: absolute;
          top: -90px;
          left: -70px;
          width: 280px;
          height: 280px;
          border-radius: 50%;
          border: 1.5px solid rgba(109, 66, 166, 0.16);
          background: radial-gradient(
            circle,
            rgba(124, 58, 237, 0.12) 0%,
            transparent 70%
          );
          pointer-events: none;
        }

        .ambient-orb-2 {
          position: absolute;
          bottom: -110px;
          right: -80px;
          width: 320px;
          height: 320px;
          border-radius: 50%;
          border: 1.5px solid rgba(212, 170, 79, 0.24);
          background: radial-gradient(
            circle,
            rgba(232, 198, 119, 0.18) 0%,
            transparent 70%
          );
          pointer-events: none;
        }

        .ambient-grid {
          position: absolute;
          inset: 0;
          background-image: radial-gradient(
            rgba(74, 43, 126, 0.08) 1px,
            transparent 1px
          );
          background-size: 24px 24px;
          pointer-events: none;
        }

        .login-card {
          position: relative;
          z-index: 1;
          width: 100%;
          max-width: 456px;
          border: 1.5px solid rgba(255, 255, 255, 0.92);
          border-radius: 28px;
          background: rgba(255, 255, 255, 0.94);
          box-shadow:
            0 24px 65px rgba(45, 27, 84, 0.16),
            0 4px 16px rgba(212, 170, 79, 0.1);
          backdrop-filter: blur(18px);
          overflow: hidden;
        }

        .hero-header {
          position: relative;
          padding: 28px 28px 24px;
          text-align: center;
          background: linear-gradient(
            135deg,
            #261449 0%,
            #462778 54%,
            #643B99 100%
          );
          color: #ffffff;
          overflow: hidden;
        }

        .hero-header::before {
          content: "";
          position: absolute;
          top: -45px;
          right: -35px;
          width: 165px;
          height: 165px;
          border-radius: 50%;
          background: radial-gradient(
            circle,
            rgba(243, 211, 130, 0.3) 0%,
            transparent 70%
          );
          pointer-events: none;
        }

        .hero-header::after {
          content: "";
          position: absolute;
          bottom: -55px;
          left: -30px;
          width: 165px;
          height: 165px;
          border-radius: 50%;
          background: radial-gradient(
            circle,
            rgba(167, 139, 250, 0.25) 0%,
            transparent 70%
          );
          pointer-events: none;
        }

        .crest-wrap {
          position: relative;
          margin: 0 auto 12px;
          filter: drop-shadow(0 12px 22px rgba(15, 7, 34, 0.38));
        }

        .brand-title {
          position: relative;
          margin: 0;
          font-size: 29px;
          font-weight: 900;
          letter-spacing: 4.5px;
          color: #ffffff;
        }

        .tagline-pill {
          position: relative;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-top: 9px;
          padding: 5px 14px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.11);
          border: 1px solid rgba(243, 211, 130, 0.42);
          color: #f8dfa0;
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 2.4px;
        }

        .gold-accent-bar {
          height: 4px;
          width: 100%;
          background: linear-gradient(
            90deg,
            #7c3aed 0%,
            #e8c677 35%,
            #0891b2 70%,
            #10b981 100%
          );
        }

        .card-body {
          padding: 26px 28px 30px;
        }

        .welcome {
          text-align: center;
          margin-bottom: 22px;
        }

        .role-pill-badge {
          display: inline-block;
          padding: 4px 12px;
          border-radius: 999px;
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 0.08em;
          margin-bottom: 8px;
          transition: 0.25s ease;
        }

        .welcome h2 {
          margin: 0;
          font-size: 23px;
          color: #23183d;
          font-weight: 800;
        }

        .welcome p {
          margin: 6px 0 0;
          font-size: 13px;
          color: #776d8c;
        }

        .role-label {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 9px;
          font-size: 11.5px;
          font-weight: 800;
          letter-spacing: 0.06em;
          color: #4c3d69;
        }

        .role-options {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 8px;
          padding: 5px;
          border-radius: 15px;
          background: #f4effb;
          border: 1px solid #e5dcf3;
          margin-bottom: 22px;
        }

        .role-button {
          min-height: 41px;
          border: none;
          border-radius: 11px;
          background: transparent;
          color: #62567a;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .role-button:hover:not(.active) {
          background: rgba(255, 255, 255, 0.7);
          color: #34245d;
        }

        .role-button.active {
          color: #ffffff;
          box-shadow: 0 6px 14px rgba(45, 27, 84, 0.24);
        }

        .field {
          margin-bottom: 18px;
        }

        .field label {
          display: block;
          margin-bottom: 8px;
          color: #3c2e59;
          font-size: 12.5px;
          font-weight: 800;
        }

        .input-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }

        .input-icon {
          position: absolute;
          left: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #7b66a6;
          pointer-events: none;
        }

        .field input {
          width: 100%;
          height: 50px;
          padding: 0 14px 0 42px;
          border: 1.5px solid #e2d9f0;
          border-radius: 13px;
          outline: none;
          background: #fcfbfe;
          color: #23183d;
          font-size: 14px;
          transition: 0.2s;
        }

        .field input::placeholder {
          color: #9b91ad;
          font-size: 13px;
        }

        .field input:focus {
          background: #ffffff;
          border-color: #69449e;
          box-shadow: 0 0 0 3.5px rgba(105, 68, 158, 0.13);
        }

        .password-input {
          padding-right: 74px !important;
        }

        .show-password {
          position: absolute;
          right: 10px;
          padding: 5px 10px;
          border: 1px solid #e3daf0;
          border-radius: 8px;
          background: #f5f0fc;
          color: #4f357d;
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 0.04em;
          cursor: pointer;
          transition: 0.15s;
        }

        .show-password:hover {
          background: #ebe2f8;
        }

        .error-message {
          margin: 0 0 16px;
          padding: 12px 14px;
          border: 1px solid #fecdd3;
          border-left: 4px solid #e11d48;
          border-radius: 12px;
          background: #fff1f2;
          color: #9f1239;
          font-size: 12.5px;
          font-weight: 600;
          line-height: 1.5;
        }

        .login-button {
          width: 100%;
          height: 52px;
          margin-top: 4px;
          border: 1px solid rgba(243, 211, 130, 0.35);
          border-radius: 14px;
          color: #ffffff;
          font-size: 14.5px;
          font-weight: 800;
          letter-spacing: 1px;
          cursor: pointer;
          box-shadow: 0 12px 26px rgba(49, 32, 93, 0.26);
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }

        .login-button:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 15px 30px rgba(49, 32, 93, 0.32);
        }

        .login-button:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .help-box {
          margin: 20px 0 0;
          padding: 12px 14px;
          border-radius: 13px;
          background: linear-gradient(135deg, #f8f5fd 0%, #fcf8ef 100%);
          border: 1px solid #ebe3f5;
          text-align: center;
          color: #6d6382;
          font-size: 12px;
          line-height: 1.55;
        }

        .help-box strong {
          color: #3d286b;
        }

        .footer {
          margin-top: 20px;
          padding-top: 15px;
          border-top: 1px solid #eee8f5;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          color: #8f84a3;
          font-size: 11px;
          font-weight: 600;
        }

        .security-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #10b981;
          box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.18);
        }

        @media (max-width: 480px) {
          .login-page {
            padding: 16px 12px;
          }

          .hero-header {
            padding: 24px 20px 21px;
          }

          .card-body {
            padding: 22px 20px 24px;
          }

          .brand-title {
            font-size: 26px;
          }

          .welcome h2 {
            font-size: 21px;
          }

          .role-button {
            font-size: 11px;
          }
        }
      `}</style>

      {/* Decorative Background Elements */}
      <div className="ambient-grid" />
      <div className="ambient-orb-1" />
      <div className="ambient-orb-2" />

      <section className="login-card">
        {/* Royal Purple & Gold Academic Crest Banner */}
        <div className="hero-header">
          <div className="crest-wrap">
            <ZamoraCrestLogo />
          </div>
          <h1 className="brand-title">ZAMORA</h1>
          <div className="tagline-pill">
            <span>LEARN</span>
            <span>•</span>
            <span>GROW</span>
            <span>•</span>
            <span>SUCCEED</span>
          </div>
        </div>

        {/* Multi-Color Jewel Spectrum Bar */}
        <div className="gold-accent-bar" />

        <div className="card-body">
          <div className="welcome">
            <span
              className="role-pill-badge"
              style={{
                background: activeTheme.accentSoft,
                color: activeTheme.accent,
                border: `1px solid ${activeTheme.accent}33`,
              }}
            >
              {activeTheme.badge}
            </span>
            <h2>Welcome Back</h2>
            <p>Sign in to continue to your ZAMORA workspace</p>
          </div>

          <form onSubmit={handleLogin}>
            <div className="role-label">
              <span>SELECT ACCOUNT TYPE</span>
              <span style={{ color: activeTheme.accent, fontSize: "11px" }}>
                ● {activeTheme.label} Mode
              </span>
            </div>

            <div className="role-options">
              {ROLE_TABS.map((tab) => {
                const isActive = selectedRole === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    className={`role-button ${isActive ? "active" : ""}`}
                    style={isActive ? { background: tab.gradient } : undefined}
                    onClick={() => {
                      setSelectedRole(tab.value);
                      setError("");
                      setUsername("");
                      setPassword("");
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="field">
              <label htmlFor="username">
                {selectedRole === "platform_owner"
                  ? "Platform Owner Email"
                  : selectedRole === "admin"
                  ? "Admin Username or Email"
                  : "Assigned Username"}
              </label>

              <div className="input-wrap">
                <span className="input-icon" aria-hidden="true">
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </span>

                <input
                  id="username"
                  type={selectedRole === "platform_owner" ? "email" : "text"}
                  placeholder={
                    selectedRole === "platform_owner"
                      ? "Enter platform owner email"
                      : selectedRole === "admin"
                      ? "Enter admin username or email"
                      : "Enter your assigned username"
                  }
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="password">
                {selectedRole === "admin"
                  ? "Admin Access Code / Password"
                  : "Password"}
              </label>

              <div className="input-wrap">
                <span className="input-icon" aria-hidden="true">
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>

                <input
                  id="password"
                  className="password-input"
                  type={showPassword ? "text" : "password"}
                  placeholder={
                    selectedRole === "admin"
                      ? "Enter admin access code"
                      : "Enter your password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="show-password"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            {error && (
              <div className="error-message" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="login-button"
              style={{ background: activeTheme.gradient }}
              disabled={loading}
            >
              <span>{loading ? "SIGNING IN..." : "SIGN IN"}</span>
              {!loading && <span aria-hidden="true">→</span>}
            </button>
          </form>

          <div className="help-box">
            Having trouble signing in? Contact your{" "}
            <strong>ZAMORA administrator</strong>.
          </div>

          <div className="footer">
            <span className="security-dot" />
            <span>© 2026 ZAMORA · Encrypted Campus Access</span>
          </div>
        </div>
      </section>
    </main>
  );
}
