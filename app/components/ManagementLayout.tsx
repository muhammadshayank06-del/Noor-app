
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import ManagementLayout from "../components/ManagementLayout";
import { supabase } from "../../lib/supabase";

type Profile = {
  full_name: string | null;
  email: string | null;
  role: string | null;
  institution_id: string | null;
};

export default function SettingsPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!supabase) {
        if (active) {
          setError("Supabase is not configured.");
          setLoading(false);
        }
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

      if (!active) return;

      if (profileError || !data) {
        setError("Unable to load account information.");
        setLoading(false);
        return;
      }

      if (
        data.role !== "admin" &&
        data.role !== "platform_owner"
      ) {
        router.replace("/login");
        return;
      }

      setProfile(data as Profile);
      setLoading(false);
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [router]);

  async function handlePasswordChange(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    if (
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      setError("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setSaving(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user?.email) {
        throw new Error("Please log in again.");
      }

      const { error: verifyError } =
        await supabase.auth.signInWithPassword({
          email: user.email,
          password: currentPassword,
        });

      if (verifyError) {
        throw new Error("Current password is incorrect.");
      }

      const { error: updateError } =
        await supabase.auth.updateUser({
          password: newPassword,
        });

      if (updateError) {
        throw updateError;
      }

      setMessage("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update password."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ManagementLayout
      title="Settings"
      description="Manage your account and platform configuration"
    >
      <div className="space-y-6 p-4 md:p-6">
        {loading ? (
          <p className="text-center text-gray-500">
            Loading settings...
          </p>
        ) : (
          <>
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {message && (
              <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                {message}
              </div>
            )}

            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-semibold text-gray-800">
                Account Information
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-gray-500">Full Name</p>
                  <p className="font-medium text-gray-800">
                    {profile?.full_name || "Not provided"}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-gray-500">Email</p>
                  <p className="font-medium text-gray-800">
                    {profile?.email || "Not provided"}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-gray-500">Role</p>
                  <p className="font-medium capitalize text-gray-800">
                    {profile?.role?.replace("_", " ") || "Not provided"}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-gray-500">Institution</p>
                  <p className="font-medium text-gray-800">
                    {profile?.institution_id
                      ? "Institution assigned"
                      : "Platform account"}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-semibold text-gray-800">
                Change Password
              </h2>

              <form
                onSubmit={handlePasswordChange}
                className="max-w-xl space-y-4"
              >
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Current Password
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) =>
                      setCurrentPassword(e.target.value)
                    }
                    autoComplete="current-password"
                    className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-green-700"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) =>
                      setNewPassword(e.target.value)
                    }
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-green-700"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) =>
                      setConfirmPassword(e.target.value)
                    }
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-green-700"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-green-800 px-5 py-3 font-medium text-white hover:bg-green-900 disabled:opacity-60"
                >
                  {saving ? "Updating..." : "Update Password"}
                </button>
              </form>
            </section>

            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-semibold text-gray-800">
                Platform Configuration
              </h2>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    title: "Institution Settings",
                    description: "Manage registered institutions.",
                  },
                  {
                    title: "User & Role Management",
                    description: "Manage administrators and user roles.",
                  },
                  {
                    title: "Notifications",
                    description: "Configure platform notifications.",
                  },
                  {
                    title: "Academic Configuration",
                    description: "Manage academic sessions and settings.",
                  },
                  {
                    title: "Security & Permissions",
                    description: "Manage platform security controls.",
                  },
                  {
                    title: "Audit Logs",
                    description: "Review platform activity records.",
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="rounded-lg border border-gray-200 p-4"
                  >
                    <h3 className="font-semibold text-gray-800">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-gray-500">
                      {item.description}
                    </p>
                    <span className="mt-3 inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                      Configuration pending
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </ManagementLayout>
  );
}
