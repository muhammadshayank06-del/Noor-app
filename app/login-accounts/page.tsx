"use client";

import { useEffect, useState, type FormEvent } from "react";

type AccountType = "student" | "teacher";

type Person = {
  id: string;
  full_name: string | null;
  profile_id: string | null;
  institution_id: string | null;
  admission_no?: string;
  employee_no?: string;
  has_login: boolean;
  username: string | null;
};

export default function LoginAccountsPage() {
  const [accountType, setAccountType] =
    useState<AccountType>("student");

  const [people, setPeople] = useState<Person[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadPeople(type: AccountType) {
    setLoading(true);
    setError("");
    setSelectedId("");

    try {
      const response = await fetch(
        `/api/login-accounts?type=${type}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "Unable to load account records."
        );
      }

      setPeople(data.people || []);
    } catch (err) {
      setPeople([]);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load account records."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPeople(accountType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountType]);

  async function createAccount(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!selectedId) {
      setError(`Please select a ${accountType}.`);
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/login-accounts", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          record_id: selectedId,
          username: username.trim().toLowerCase(),
          password,
          account_type: accountType,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data?.success) {
        throw new Error(
          data?.error || "Unable to create login account."
        );
      }

      setMessage(
        `Login account created successfully. Username: ${data.username}`
      );

      setUsername("");
      setPassword("");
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
    (person) =>
      !person.has_login &&
      !person.profile_id &&
      Boolean(person.institution_id)
  );

  const accountsCreated = people.filter(
    (person) => person.has_login
  );

  const selectedPerson = people.find(
    (person) => person.id === selectedId
  );

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-6">

        {/* Page Heading */}
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">
            ZAMORA Management
          </p>

          <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            Login Accounts
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Create and manage usernames and passwords for students
            and teachers.
          </p>
        </div>

        {/* Account Type */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-800">
            Select Account Type
          </h2>

          <div className="mt-4 grid grid-cols-2 gap-3">
            {(["student", "teacher"] as AccountType[]).map(
              (type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setAccountType(type);
                    setMessage("");
                    setError("");
                    setUsername("");
                    setPassword("");
                  }}
                  className={`rounded-xl border px-4 py-3 font-semibold capitalize transition ${
                    accountType === type
                      ? "border-emerald-700 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {type}
                </button>
              )
            )}
          </div>
        </div>

        {/* Account Statistics */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-500">
              Total {accountType}s
            </p>

            <p className="mt-2 text-2xl font-bold text-slate-900">
              {people.length}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
            <p className="text-sm text-emerald-700">
              Accounts Created
            </p>

            <p className="mt-2 text-2xl font-bold text-emerald-800">
              {accountsCreated.length}
            </p>
          </div>
        </div>

        {/* Create Account Form */}
        <form
          onSubmit={createAccount}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Create Login Credentials
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Select an existing {accountType} and assign login
              details.
            </p>
          </div>

          {/* Select Person */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Select {accountType}
            </label>

            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              disabled={loading || availablePeople.length === 0}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:border-emerald-700"
            >
              <option value="">
                {loading
                  ? "Loading..."
                  : `Choose ${accountType}`}
              </option>

              {availablePeople.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.full_name || "Unnamed"}
                  {accountType === "student" &&
                  person.admission_no
                    ? ` (${person.admission_no})`
                    : ""}
                  {accountType === "teacher" &&
                  person.employee_no
                    ? ` (${person.employee_no})`
                    : ""}
                </option>
              ))}
            </select>

            {!loading && availablePeople.length === 0 && (
              <p className="mt-2 text-xs text-amber-700">
                No eligible {accountType} records are available
                for a new login account.
              </p>
            )}

            {selectedPerson && (
              <p className="mt-2 text-xs text-slate-500">
                Selected: {selectedPerson.full_name || "Unnamed"}
              </p>
            )}
          </div>

          {/* Username */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Username
            </label>

            <input
              type="text"
              value={username}
              onChange={(e) =>
                setUsername(e.target.value.toLowerCase())
              }
              minLength={3}
              maxLength={30}
              pattern="[a-z0-9][a-z0-9._-]{2,29}"
              required
              placeholder="e.g. shayan123"
              autoComplete="off"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-700"
            />

            <p className="mt-1 text-xs text-slate-500">
              3–30 characters. Use lowercase letters, numbers,
              dots, hyphens or underscores.
            </p>
          </div>

          {/* Password */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              maxLength={100}
              required
              placeholder="Create a password"
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-700"
            />

            <p className="mt-1 text-xs text-slate-500">
              Minimum 8 characters. Give this password privately
              to the student or teacher.
            </p>
          </div>

          {/* Messages */}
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

          {/* Submit */}
          <button
            type="submit"
            disabled={
              saving ||
              loading ||
              availablePeople.length === 0
            }
            className="w-full rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? "Creating Account..."
              : "Create Login Account"}
          </button>
        </form>

        {/* Existing Accounts */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-lg font-bold text-slate-800">
              Existing {accountType} Login Accounts
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              People who already have login credentials.
            </p>
          </div>

          {loading ? (
            <p className="p-5 text-sm text-slate-500">
              Loading accounts...
            </p>
          ) : accountsCreated.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">
              No login accounts have been created for these{" "}
              {accountType}s yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {accountsCreated.map((person) => (
                <div
                  key={person.id}
                  className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-semibold text-slate-800">
                      {person.full_name || "Unnamed"}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      Username:{" "}
                      <span className="font-medium text-slate-700">
                        {person.username || "Not available"}
                      </span>
                    </p>
                  </div>

                  <span className="w-fit rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                    Login Active
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Refresh */}
        <button
          type="button"
          onClick={() => loadPeople(accountType)}
          disabled={loading || saving}
          className="w-full rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh Records"}
        </button>
      </div>
    </main>
  );
}
