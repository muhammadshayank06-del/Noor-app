"use client";

import { useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";

type LoginRole = "admin" | "student" | "teacher";

export default function LoginPage() {
  const [selectedRole, setSelectedRole] = useState<LoginRole | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [username, setUsername] = useState("");
  const [personalCode, setPersonalCode] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!supabase || !selectedRole) {
      setError("Please select a login type.");
      return;
    }

    setLoading(true);

    try {
      // ADMIN LOGIN: Existing email/password method.
      if (selectedRole === "admin") {
        const { data: loginData, error: loginError } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });

        if (loginError) {
          setError(loginError.message);
          return;
        }

        if (!loginData.user) {
          await supabase.auth.signOut();
          setError("Unable to verify your account.");
          return;
        }
      } else {
        // STUDENT / TEACHER LOGIN: Username + personal code.
        const { data: loginData, error: loginError } =
          await supabase.functions.invoke("zamora-login-diagnostic", {
            body: {
              username: username.trim().toLowerCase(),
              code: personalCode,
              account_type: selectedRole,
            },
          });

        if (loginError) {
          console.error("Student/teacher login error:", loginError);
          setError(
            "Login could not be completed. Check your details and try again."
          );
          return;
        }

        const session = loginData?.session;

        if (
          loginData?.success !== true ||
          !session?.access_token ||
          !session?.refresh_token
        ) {
          setError(
            loginData?.error || "Invalid username or personal code."
          );
          return;
        }

        // Establish the Supabase session in this browser.
        const { error: sessionError } =
          await supabase.auth.setSession({
            access_token: session.access_token,
            refresh_token: session.refresh_token,
          });

        if (sessionError) {
          console.error("Session setup error:", sessionError);
          await supabase.auth.signOut();
          setError(
            "Unable to establish your login session. Please try again."
          );
          return;
        }
      }

      // Verify the authenticated user with Supabase.
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        console.error("User verification error:", userError);
        await supabase.auth.signOut();
        setError("Unable to verify your account.");
        return;
      }

      // Check the actual database profile role.
      const { data: profile, error: profileError } =
        await supabase
          .from("profiles")
          .select("role")
          .eq("id", userData.user.id)
          .maybeSingle();

      if (profileError) {
        console.error("Profile verification error:", profileError);
        await supabase.auth.signOut();
        setError("Unable to verify your account permissions.");
        return;
      }

      if (!profile) {
        await supabase.auth.signOut();
        setError("No profile was found for this account.");
        return;
      }

      const actualRole = profile.role;

      const allowed =
        selectedRole === "admin"
          ? ["admin", "platform_owner"].includes(actualRole)
          : actualRole === selectedRole;

      if (!allowed) {
        await supabase.auth.signOut();

        setError(
          "Access denied. This account is not registered as " +
          selectedRole +
          ". Please select the correct login option."
        );
        return;
      }

      window.location.href = "/";
    } catch (err) {
      console.error("Login error:", err);

      if (supabase) {
        await supabase.auth.signOut().catch(() => {});
      }

      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function chooseRole(role: LoginRole) {
    setSelectedRole(role);
    setEmail("");
    setPassword("");
    setUsername("");
    setPersonalCode("");
    setError("");
    setShowPassword(false);
  }

  return (
    <main className="login-page">
      <div className="glow glow-one" />
      <div className="glow glow-two" />

      <section className="login-card">
        <div className="brand-area">
          <div className="logo-mark">
            <img
              src="https://raw.githubusercontent.com/muhammadshayank06-del/Noor-app/main/public/file_0000000055748211b174e1d2b9053a9d.png"
              alt="ZAMORA Logo"
            />
          </div>

          <h1>ZAMORA</h1>

          <p className="brand-subtitle">
            SCHOOL MANAGEMENT SYSTEM
          </p>

          <div className="gold-line" />

          <h2>
            {selectedRole
              ? `Login as ${selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)}`
              : "Welcome Back"}
          </h2>

          <p className="welcome-text">
            {selectedRole
              ? "Enter your account details to continue."
              : "Choose your account type to continue."}
          </p>
        </div>

        {!selectedRole ? (
          <div className="role-options">
            <button
              type="button"
              className="role-button"
              onClick={() => chooseRole("admin")}
            >
              <span className="role-icon">♛</span>

              <span className="role-details">
                <strong>Login as Admin</strong>
                <small>Administration dashboard</small>
              </span>

              <span className="role-arrow">→</span>
            </button>

            <button
              type="button"
              className="role-button"
              onClick={() => chooseRole("student")}
            >
              <span className="role-icon">🎓</span>

              <span className="role-details">
                <strong>Login as Student</strong>
                <small>Student portal</small>
              </span>

              <span className="role-arrow">→</span>
            </button>

            <button
              type="button"
              className="role-button"
              onClick={() => chooseRole("teacher")}
            >
              <span className="role-icon">📚</span>

              <span className="role-details">
                <strong>Login as Teacher</strong>
                <small>Teacher portal</small>
              </span>

              <span className="role-arrow">→</span>
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleLogin}>
              {selectedRole === "admin" ? (
                <>
                  <div className="form-group">
                    <label htmlFor="email">Email Address</label>

                    <input
                      id="email"
                      type="email"
                      placeholder="Enter your email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="username"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="password">Password</label>

                    <div className="password-wrapper">
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete="current-password"
                        required
                      />

                      <button
                        type="button"
                        className="show-button"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? "HIDE" : "SHOW"}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="form-group">
                    <label htmlFor="username">Username</label>

                    <input
                      id="username"
                      type="text"
                      placeholder="Enter your username"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="personalCode">
                      Personal Login Code
                    </label>

                    <div className="password-wrapper">
                      <input
                        id="personalCode"
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your personal code"
                        value={personalCode}
                        onChange={(event) =>
                          setPersonalCode(event.target.value)
                        }
                        autoComplete="off"
                        required
                      />

                      <button
                        type="button"
                        className="show-button"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? "HIDE" : "SHOW"}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {error && (
                <div className="error-message" role="alert">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="login-button"
                disabled={loading}
              >
                {loading ? "Signing in..." : "SIGN IN  →"}
              </button>
            </form>

            <button
              type="button"
              className="back-button"
              disabled={loading}
              onClick={() => {
                setSelectedRole(null);
                setEmail("");
                setPassword("");
                setUsername("");
                setPersonalCode("");
                setShowPassword(false);
                setError("");
              }}
            >
              ← Choose another login type
            </button>
          </>
        )}

        <p className="secure-text">
          Secure access for authorized ZAMORA users
        </p>
      </section>

      <footer className="login-footer">
        © {new Date().getFullYear()} ZAMORA. All rights reserved.
      </footer>

      <style jsx>{`
        .login-page {
          min-height: 100vh;
          width: 100%;
          position: relative;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 30px 18px;
          background: linear-gradient(
            135deg,
            #080d2b 0%,
            #17134a 50%,
            #32145b 100%
          );
          font-family: Arial, Helvetica, sans-serif;
          box-sizing: border-box;
        }

        .glow {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          pointer-events: none;
        }

        .glow-one {
          width: 280px;
          height: 280px;
          background: rgba(126, 75, 220, 0.22);
          top: -100px;
          left: -90px;
        }

        .glow-two {
          width: 300px;
          height: 300px;
          background: rgba(218, 174, 80, 0.12);
          bottom: -130px;
          right: -100px;
        }

        .login-card {
          position: relative;
          z-index: 1;
          width: 100%;
          max-width: 430px;
          padding: 38px 34px;
          border: 1px solid rgba(255,255,255,0.17);
          border-radius: 24px;
          background: rgba(255,255,255,0.09);
          box-shadow: 0 25px 70px rgba(0,0,0,0.35);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          box-sizing: border-box;
        }

        .brand-area {
          text-align: center;
          margin-bottom: 32px;
        }

        .logo-mark {
          width: 76px;
          height: 76px;
          margin: 0 auto 17px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 22px;
          border: 1px solid #f1d18a;
          background: rgba(255,255,255,0.95);
          box-shadow: 0 8px 28px rgba(0,0,0,0.25);
          overflow: hidden;
          padding: 5px;
          box-sizing: border-box;
        }

        .logo-mark img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          border-radius: inherit;
        }

        .brand-area h1 {
          margin: 0;
          color: #fff;
          font-size: 34px;
          font-weight: 800;
          letter-spacing: 7px;
        }

        .brand-subtitle {
          color: #f1d18a;
          font-size: 10px;
          letter-spacing: 3px;
          margin-top: 9px;
        }

        .gold-line {
          width: 65px;
          height: 3px;
          border-radius: 5px;
          background: #e5bd6b;
          margin: 23px auto;
        }

        .brand-area h2 {
          color: #fff;
          font-size: 23px;
          margin: 0 0 9px;
        }

        .welcome-text {
          color: #c4c8e5;
          font-size: 13px;
          line-height: 1.6;
          margin: 0;
        }

        .role-options {
          display: flex;
          flex-direction: column;
          gap: 13px;
        }

        .role-button {
          width: 100%;
          min-height: 76px;
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 13px 15px;
          border: 1px solid rgba(255,255,255,0.19);
          border-radius: 14px;
          background: rgba(255,255,255,0.09);
          color: #fff;
          text-align: left;
          cursor: pointer;
          transition: 0.2s ease;
          box-sizing: border-box;
        }

        .role-button:hover {
          background: rgba(255,255,255,0.17);
          border-color: #e5bd6b;
          transform: translateY(-2px);
        }

        .role-icon {
          width: 43px;
          height: 43px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          background: rgba(241,209,138,0.15);
          color: #f1d18a;
          font-size: 22px;
        }

        .role-details {
          display: flex;
          flex: 1;
          flex-direction: column;
          gap: 5px;
        }

        .role-details strong {
          font-size: 14px;
        }

        .role-details small {
          color: #c4c8e5;
          font-size: 11px;
        }

        .role-arrow {
          color: #f1d18a;
          font-size: 21px;
        }

        .form-group {
          margin-bottom: 21px;
        }

        .form-group label {
          display: block;
          color: #e4e4f5;
          font-size: 13px;
          font-weight: 600;
          margin-bottom: 9px;
        }

        .form-group input {
          width: 100%;
          height: 51px;
          padding: 0 15px;
          border: 1px solid rgba(255,255,255,0.2);
          border-radius: 11px;
          background: rgba(255,255,255,0.09);
          color: #fff;
          font-size: 14px;
          outline: none;
          box-sizing: border-box;
        }

        .form-group input::placeholder {
          color: #b6b8d0;
        }

        .form-group input:focus {
          border-color: #e9c77e;
          box-shadow: 0 0 0 3px rgba(233,199,126,0.12);
        }

        .password-wrapper {
          position: relative;
        }

        .password-wrapper input {
          padding-right: 70px;
        }

        .show-button {
          position: absolute;
          right: 13px;
          top: 50%;
          transform: translateY(-50%);
          border: 0;
          background: transparent;
          color: #f1d18a;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }

        .error-message {
          padding: 12px;
          margin-bottom: 17px;
          border: 1px solid rgba(255,100,100,0.4);
          border-radius: 9px;
          background: rgba(220,40,40,0.15);
          color: #ffd1d1;
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .login-button {
          width: 100%;
          height: 52px;
          margin-top: 7px;
          border: none;
          border-radius: 11px;
          background: linear-gradient(100deg, #f1d18a, #c69a42);
          color: #151438;
          font-size: 14px;
          font-weight: 800;
          letter-spacing: 1px;
          cursor: pointer;
          box-shadow: 0 8px 22px rgba(0,0,0,0.2);
          transition: transform 0.2s, filter 0.2s;
        }

        .login-button:hover {
          filter: brightness(1.08);
          transform: translateY(-2px);
        }

        .login-button:disabled {
          opacity: 0.65;
          cursor: not-allowed;
          transform: none;
        }

        .back-button {
          display: block;
          margin: 19px auto 0;
          border: none;
          background: transparent;
          color: #f1d18a;
          font-size: 12px;
          cursor: pointer;
        }

        .back-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .secure-text {
          margin: 25px 0 0;
          color: #b8bbd4;
          font-size: 11px;
          text-align: center;
        }

        .login-footer {
          position: relative;
          z-index: 1;
          color: rgba(255,255,255,0.55);
          font-size: 11px;
          margin-top: 25px;
          text-align: center;
        }

        @media (max-width: 480px) {
          .login-card {
            padding: 30px 22px;
          }

          .brand-area h1 {
            font-size: 29px;
            letter-spacing: 5px;
          }
        }
      `}</style>
    </main>
  );
}
