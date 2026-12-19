```tsx
"use client";

import { useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";

type LoginRole = "admin" | "student" | "teacher";

export default function LoginPage() {
  const [selectedRole, setSelectedRole] = useState<LoginRole | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [username, setUsername] = useState("");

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
        // TEACHER / STUDENT LOGIN: Username + password.
        const response = await fetch("/api/auth/username-login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: username.trim().toLowerCase(),
            password,
            role: selectedRole,
          }),
        });

        const loginData = await response.json();

        if (!response.ok || loginData?.success !== true) {
          setError(
            loginData?.error || "Invalid username or password."
          );
          return;
        }

        const session = loginData.session;

        if (!session?.access_token || !session?.refresh_token) {
          setError("Unable to establish your login session.");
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
          background: rgba(255
