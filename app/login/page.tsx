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

const ROLE_TABS: { value: LoginRole; label: string }[] = [
  { value: "platform_owner", label: "Owner" },
  { value: "admin", label: "Admin" },
  { value: "teacher", label: "Teacher" },
  { value: "student", label: "Student" },
];

export default function LoginPage() {
  const router = useRouter();

  const [selectedRole, setSelectedRole] = useState<LoginRole>("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
          min-height: 100vh;
          min-height: 100dvh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 28px 16px;
          background:
            radial-gradient(
              circle at 15% 15%,
              rgba(190, 164, 255, 0.35),
              transparent 32%
            ),
            radial-gradient(
              circle at 85% 85%,
              rgba(246, 210, 151, 0.3),
              transparent 32%
            ),
            linear-gradient(135deg, #f3efff, #f8f6ff 48%, #fff7ed);
          font-family: Arial, Helvetica, sans-serif;
          color: #25213b;
        }

        .login-card {
          width: 100%;
          max-width: 450px;
          padding: 38px 34px;
          border: 1px solid rgba(255, 255, 255, 0.85);
          border-radius: 25px;
          background: rgba(255, 255, 255, 0.91);
          box-shadow: 0 22px 70px rgba(57, 42, 91, 0.13);
          backdrop-filter: blur(15px);
        }

        .brand {
          text-align: center;
          margin-bottom: 30px;
        }

        .brand-logo {
          width: 66px;
          height: 66px;
          margin: 0 auto 15px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 21px;
          background: linear-gradient(145deg, #31205d, #6545a3);
          color: #f8dca5;
          font-size: 34px;
          font-weight: 800;
          box-shadow: 0 10px 25px rgba(67, 43, 111, 0.22);
        }

        .brand h1 {
          margin: 0;
          font-size: 30px;
          font-weight: 850;
          letter-spacing: 3px;
          color: #34245d;
        }

        .brand p {
          margin: 8px 0 0;
          color: #8b7da7;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 3px;
        }

        .welcome {
          text-align: center;
          margin-bottom: 23px;
        }

        .welcome h2 {
          margin: 0;
          font-size: 23px;
          color: #30254c;
          font-weight: 750;
        }

        .welcome p {
          margin: 8px 0 0;
          font-size: 13px;
          color: #8a8299;
        }

        .role-label {
          display: block;
          margin-bottom: 10px;
          font-size: 12px;
          font-weight: 750;
          color: #55496e;
        }

        .role-options {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 7px;
          margin-bottom: 23px;
        }

        .role-button {
          min-height: 43px;
          border: 1px solid #e8e1f1;
          border-radius: 11px;
          background: #faf9fd;
          color: #716783;
          font-size: 11.5px;
          font-weight: 750;
          cursor: pointer;
          transition: 0.2s;
        }

        .role-button.active {
          color: white;
          border-color: #493477;
          background: linear-gradient(135deg, #392665, #684ca0);
          box-shadow: 0 5px 14px rgba(65, 43, 108, 0.18);
        }

        .field {
          margin-bottom: 18px;
        }

        .field label {
          display: block;
          margin-bottom: 8px;
          color: #514664;
          font-size: 12px;
          font-weight: 750;
        }

        .input-wrap {
          position: relative;
        }

        .field input {
          width: 100%;
          height: 49px;
          padding: 0 14px;
          border: 1px solid #e5dfed;
          border-radius: 11px;
          outline: none;
          background: #fcfbfe;
          color: #302747;
          font-size: 14px;
          transition: 0.2s;
        }

        .field input:focus {
          border-color: #7257a9;
          box-shadow: 0 0 0 3px rgba(114, 87, 169, 0.1);
        }

        .password-input {
          padding-right: 65px !important;
        }

        .show-password {
          position: absolute;
          top: 50%;
          right: 13px;
          transform: translateY(-50%);
          border: none;
          background: transparent;
          color: #705b9a;
          font-size: 11px;
          font-weight: 750;
          cursor: pointer;
        }

        .error-message {
          margin: 0 0 16px;
          padding: 11px 12px;
          border: 1px solid #f4cccc;
          border-radius: 10px;
          background: #fff1f1;
          color: #b42332;
          font-size: 12px;
          line-height: 1.5;
        }

        .login-button {
          width: 100%;
          height: 50px;
          margin-top: 5px;
          border: none;
          border-radius: 12px;
          background: linear-gradient(135deg, #35245e, #694ba0);
          color: white;
          font-size: 14px;
          font-weight: 800;
          letter-spacing: 0.4px;
          cursor: pointer;
          box-shadow: 0 9px 20px rgba(68, 45, 112, 0.2);
          transition: 0.2s;
        }

        .login-button:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 24px rgba(68, 45, 112, 0.27);
        }

        .login-button:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .help-text {
          margin: 21px 0 0;
          text-align: center;
          color: #91889f;
          font-size: 12px;
          line-height: 1.6;
        }

        .footer {
          margin-top: 27px;
          padding-top: 17px;
          border-top: 1px solid #eee9f4;
          text-align: center;
          color: #a097ae;
          font-size: 10px;
          letter-spacing: 0.3px;
        }

        @media (max-width: 480px) {
          .login-page {
            padding: 18px 13px;
          }

          .login-card {
            padding: 30px 22px;
            border-radius: 21px;
          }

          .brand h1 {
            font-size: 27px;
          }

          .welcome h2 {
            font-size: 21px;
          }

          .role-button {
            font-size: 10.5px;
          }
        }
      `}</style>

      <section className="login-card">
        <div className="brand">
          <div className="brand-logo">Z</div>
          <h1>ZAMORA</h1>
          <p>LEARN • GROW • SUCCEED</p>
        </div>

        <div className="welcome">
          <h2>Welcome Back</h2>
          <p>Sign in to continue to your account</p>
        </div>

        <form onSubmit={handleLogin}>
          <label className="role-label">SELECT ACCOUNT TYPE</label>

          <div className="role-options">
            {ROLE_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                className={`role-button ${
                  selectedRole === tab.value ? "active" : ""
                }`}
                onClick={() => {
                  setSelectedRole(tab.value);
                  setError("");
                  setUsername("");
                  setPassword("");
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="username">
              {selectedRole === "platform_owner"
                ? "Platform Owner Email"
                : selectedRole === "admin"
                ? "Admin Username or Email"
                : "Username"}
            </label>

            <input
              id="username"
              type={selectedRole === "platform_owner" ? "email" : "text"}
              placeholder={
                selectedRole === "platform_owner"
                  ? "Enter platform owner email"
                  : selectedRole === "admin"
                  ? "Enter institution admin username"
                  : "Enter your assigned username"
              }
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">
              {selectedRole === "admin" ? "Admin Access Code / Password" : "Password"}
            </label>

            <div className="input-wrap">
              <input
                id="password"
                className="password-input"
                type={showPassword ? "text" : "password"}
                placeholder={
                  selectedRole === "admin"
                    ? "Enter your institution admin code"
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

          <button type="submit" className="login-button" disabled={loading}>
            {loading ? "Signing in..." : "SIGN IN"}
          </button>
        </form>

        <p className="help-text">
          Having trouble signing in?
          <br />
          Contact your ZAMORA administrator.
        </p>

        <div className="footer">
          © 2026 ZAMORA · School & College Management
        </div>
      </section>
    </main>
  );
}
