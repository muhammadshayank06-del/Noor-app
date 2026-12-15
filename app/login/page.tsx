
"use client";

import { useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    setLoading(true);

    try {
      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (loginError) {
        setError(loginError.message);
        return;
      }

      window.location.href = "/";
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#080D2B] via-[#17134A] to-[#32145B] p-4">

      {/* Background decoration */}
      <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-purple-500/20 blur-3xl" />
      <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-amber-400/10 blur-3xl" />

      <div className="relative w-full max-w-md">

        <form
          onSubmit={handleLogin}
          className="rounded-3xl border border-white/15 bg-white/[0.08] p-7 shadow-2xl backdrop-blur-xl sm:p-9"
        >

          {/* Branding */}
          <div className="mb-8 text-center">

            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border border-amber-300/40 bg-gradient-to-br from-[#D9B45B] to-[#916B22] text-4xl font-black text-[#11143A] shadow-lg">
              Z
            </div>

            <h1 className="text-4xl font-extrabold tracking-[0.18em] text-white">
              ZAMORA
            </h1>

            <p className="mt-2 text-sm tracking-widest text-amber-300">
              SCHOOL MANAGEMENT SYSTEM
            </p>

            <div className="mx-auto mt-5 h-1 w-16 rounded-full bg-gradient-to-r from-transparent via-amber-300 to-transparent" />

            <h2 className="mt-6 text-xl font-semibold text-white">
              Welcome Back
            </h2>

            <p className="mt-2 text-sm text-indigo-200">
              Sign in to access your administration dashboard
            </p>
          </div>

          {/* Email */}
          <div className="mb-5">
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-indigo-100"
            >
              Email Address
            </label>

            <input
              id="email"
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="username"
              className="w-full rounded-xl border border-white/15 bg-white/10 p-4 text-white outline-none placeholder:text-indigo-200/60 focus:border-amber-300 focus:ring-2 focus:ring-amber-300/20"
            />
          </div>

          {/* Password */}
          <div className="mb-5">
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-indigo-100"
            >
              Password
            </label>

            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                autoComplete="current-password"
                className="w-full rounded-xl border border-white/15 bg-white/10 p-4 pr-20 text-white outline-none placeholder:text-indigo-200/60 focus:border-amber-300 focus:ring-2 focus:ring-amber-300/20"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-amber-300 hover:text-white"
              >
                {showPassword ? "HIDE" : "SHOW"}
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200"
            >
              {error}
            </div>
          )}

          {/* Login button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-[#F1D18A] to-[#C69A42] p-4 font-bold tracking-wide text-[#151438] shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "SIGN IN →"}
          </button>

          <p className="mt-7 text-center text-xs text-indigo-200/70">
            Secure access for authorized administrators
          </p>
        </form>

        <p className="mt-6 text-center text-xs text-indigo-200/50">
          © {new Date().getFullYear()} ZAMORA. All rights reserved.
        </p>
      </div>
    </main>
  );
}
