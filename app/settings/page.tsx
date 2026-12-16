"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import ManagementLayout from "../components/ManagementLayout";

type Profile = {
  full_name: string | null;
  email: string | null;
  role: string;
  institution_id: string | null;
};

export default function SettingsPage() {
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const loadProfile = async () => {
      if (!supabase) {
        setError("Supabase connection is not configured.");
        setLoading(false);
        return;
      }

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, email, role, institution_id")
        .eq("id", user.id)
        .single();

      if (profileError || !data) {
        setError("Unable to load your account information.");
        setLoading(false);
        return;
      }

      if (!["admin", "platform_owner"].includes(data.role)) {
        router.replace("/login");
        return;
      }

      setProfile(data);
      setLoading(false);
    };

    loadProfile();
  }, [router]);

  const changePassword = async () => {
    setMessage("");
    setError("");

    if (!supabase) {
      setError("Supabase connection is not configured.");
      return;
    }

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Please complete all password fields.");
      return;
    }

    if (newPassword.length < 8) {
      setError("Your new password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }

    setSaving(true);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user?.email) {
      setError("Unable to verify your account.");
      setSaving(false);
      return;
    }

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });

    if (verifyError) {
      setError("Your current password is incorrect.");
      setSaving(false);
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      setError(updateError.message);
    } else {
      setMessage("Your password has been updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }

    setSaving(false);
  };

  if (loading) {
    return (
      <ManagementLayout>
        <div className="p-6 text-center text-gray-500">
          Loading settings...
        </div>
      </ManagementLayout>
    );
  }

  return (
    <ManagementLayout>
      <div className="min-h-screen bg-gray-50 p-4 sm:p-6">
        <div className="mx-auto max-w-5xl">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">
              Settings
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Manage your ZAMORA account and security preferences.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {message && (
            <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
              {message}
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-5">
                <h2 className="text-lg font-semibold text-gray-900">
                  Account Information
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Your current account details.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium uppercase text-gray-400">
                    Full Name
                  </p>
                  <p className="mt-1 font-medium text-gray-800">
                    {profile?.full_name || "Not available"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium uppercase text-gray-400">
                    Email Address
                  </p>
                  <p className="mt-1 break-all font-medium text-gray-800">
                    {profile?.email || "Not available"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium uppercase text-gray-400">
                    Account Role
                  </p>
                  <p className="mt-1 font-medium capitalize text-gray-800">
                    {profile?.role?.replace("_", " ") || "Not available"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium uppercase text-gray-400">
                    Institution Assignment
                  </p>
                  <p className="mt-1 font-medium text-gray-800">
                    {profile?.institution_id
                      ? "Institution assigned"
                      : "Platform-level account"}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-5">
                <h2 className="text-lg font-semibold text-gray-900">
                  Security Settings
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Change your account password.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Current Password
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600"
                    placeholder="Enter current password"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600"
                    placeholder="At least 8 characters"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-green-600 focus:ring-1 focus:ring-green-600"
                    placeholder="Enter new password again"
                  />
                </div>

                <button
                  type="button"
                  onClick={changePassword}
                  disabled={saving}
                  className="w-full rounded-lg bg-green-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-900 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? "Updating..." : "Update Password"}
                </button>
              </div>
            </section>
          </div>

          <section className="mt-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              Platform Configuration
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Additional ZAMORA settings will be connected in the next
              development steps.
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  title: "Institution Settings",
                  description: "Institution profiles and academic details.",
                },
                {
                  title: "User & Role Management",
                  description: "Administrators, teachers, students and parents.",
                },
                {
                  title: "Notifications",
                  description: "Platform and institution notifications.",
                },
                {
                  title: "Academic Configuration",
                  description: "Academic years, grading and examinations.",
                },
                {
                  title: "Security & Permissions",
                  description: "Access controls and account security.",
                },
                {
                  title: "Audit Logs",
                  description: "Track important platform activities.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-lg border border-gray-100 bg-gray-50 p-4"
                >
                  <h3 className="font-semibold text-gray-800">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-gray-500">
                    {item.description}
                  </p>
                  <p className="mt-3 text-xs font-medium text-amber-700">
                    Configuration pending
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </ManagementLayout>
  );
}
