
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";

type AccountType = "student" | "teacher";

type Person = {
  id: string;
  full_name: string | null;
  profile_id: string | null;
  institution_id: string | null;
  admission_no?: string;
  employee_no?: string;
};

export default function LoginAccountsPage() {
  const [accountType, setAccountType] = useState<AccountType>("student");
  const [people, setPeople] = useState<Person[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadPeople(type: AccountType) {
    if (!supabase) {
      setError("Supabase connection is not configured.");
      return;
    }

    setLoading(true);
    setError("");
    setSelectedId("");

    const table = type === "student" ? "students" : "teachers";
    const columns =
      type === "student"
        ? "id, full_name, profile_id, institution_id, admission_no"
        : "id, full_name, profile_id, institution_id, employee_no";

    const { data, error: fetchError } = await supabase
      .from(table)
      .select(columns)
      .order("full_name", { ascending: true });

    if (fetchError) {
      setError(fetchError.message);
      setPeople([]);
    } else {
      setPeople((data || []) as Person[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadPeople(accountType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountType]);

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) {
      setError("Supabase connection is not configured.");
      return;
    }

    if (!selectedId) {
      setError("Please select a student or teacher.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Please log in again as Admin.");
      }

      const { data, error: functionError } =
        await supabase.functions.invoke("create-student-teacher-user", {
          body: {
            record_id: selectedId,
            username: username.trim().toLowerCase(),
            code,
            account_type: accountType,
          },
        });

      if (functionError) {
        const response = functionError.context;

        if (response instanceof Response) {
          const details = await response.clone().json().catch(() => null);

          throw new Error(
            details?.error ||
              details?.message ||
              `Account creation failed (HTTP ${response.status}).`
          );
        }

        throw new Error(
          functionError.message || "Account creation failed."
        );
      }

      if (!data?.success) {
        throw new Error(data?.error || "Account creation failed.");
      }

      setMessage(
        `Login account created successfully for ${
          data.full_name || "the selected user"
        }.`
      );

      setUsername("");
      setCode("");
      setSelectedId("");

      await loadPeople(accountType);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  const availablePeople = people.filter(
    (person) => !person.profile_id && person.institution_id
  );

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">
            ZAMORA Management
          </p>

          <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            Login Accounts
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Create usernames and personal login codes for students and teachers.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-800">
            Select Account Type
          </h2>

          <div className="mt-4 grid grid-cols-2 gap-3">
            {(["student", "teacher"] as AccountType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setAccountType(type);
                  setMessage("");
                  setError("");
                  setUsername("");
                  setCode("");
                }}
                className={`rounded-xl border px-4 py-3 font-semibold capitalize transition ${
                  accountType === type
                    ? "border-emerald-700 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={createAccount}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Create Login Credentials
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Select an existing {accountType} and assign login details.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Select {accountType}
            </label>

            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              disabled={loading}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:border-emerald-700"
            >
              <option value="">
                {loading ? "Loading..." : `Choose ${accountType}`}
              </option>

              {availablePeople.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.full_name || "Unnamed"}{" "}
                  {accountType === "student"
                    ? person.admission_no
                      ? `(${person.admission_no})`
                      : ""
                    : person.employee_no
                      ? `(${person.employee_no})`
                      : ""}
                </option>
              ))}
            </select>

            {!loading && availablePeople.length === 0 && (
              <p className="mt-2 text-xs text-amber-700">
                No eligible {accountType} records found. The record must belong
                to an institution and must not already have a login account.
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Username
            </label>

            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              minLength={3}
              maxLength={30}
              pattern="[a-z0-9][a-z0-9._-]{2,29}"
              required
              placeholder="e.g. shayan123"
              autoComplete="off"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-700"
            />

            <p className="mt-1 text-xs text-slate-500">
              Use 3–30 characters: lowercase letters, numbers, dots, hyphens
              or underscores.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Personal Login Code
            </label>

            <input
              type="password"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              minLength={6}
              maxLength={100}
              required
              placeholder="Enter a personal login code"
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-700"
            />

            <p className="mt-1 text-xs text-slate-500">
              Minimum 6 characters. Give this code privately to the user.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || loading || availablePeople.length === 0}
            className="w-full rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Creating Account..." : "Create Login Account"}
          </button>
        </form>
      </div>
    </main>
  );
}
