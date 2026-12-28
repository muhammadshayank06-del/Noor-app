"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type AccountType = "student" | "teacher";

type InstitutionOption = {
  id: string;
  name: string;
  code: string | null;
};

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

type CreatedCredentials = {
  name: string;
  username: string;
  password: string;
  action: "created" | "updated";
};

const getInitials = (name: string | null) => {
  const clean = (name ?? "").trim();
  if (!clean) return "U";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const ZAMORA_ACCOUNTS_CSS = `
  .zamora-accounts-page {
    width: 100%;
    max-width: 1080px;
    margin: 0 auto;
    padding: 24px 16px 56px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-accounts-page *,
  .zamora-accounts-page *::before,
  .zamora-accounts-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-accounts-page {
      padding: 32px 24px 68px;
    }
  }

  /* Hero Banner */
  .za-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 24px 22px;
    margin-bottom: 20px;
    border: 1px solid #dfc99f;
    border-radius: 18px;
    background:
      radial-gradient(ellipse at 90% 10%, #f1dfbb 0%, transparent 42%),
      radial-gradient(ellipse at 10% 100%, #e9e7f3 0%, transparent 45%),
      linear-gradient(120deg, #fffdf7 0%, #f7f0e3 55%, #f4edf0 100%);
    box-shadow: 0 10px 28px rgba(128, 107, 66, 0.08), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .za-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 34px;
    }
  }

  .za-badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 11px;
    margin-bottom: 10px;
    border: 1px solid #ddc99f;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.85);
    color: #92713f;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .za-badge-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c5a05d;
  }

  .za-title {
    margin: 0;
    color: #454258;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  @media (min-width: 640px) {
    .za-title {
      font-size: 28px;
    }
  }

  .za-subtitle {
    margin: 6px 0 0;
    max-width: 580px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.55;
  }

  /* Tenant Context Bar */
  .za-tenant-bar {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px 18px;
    margin-bottom: 18px;
    border: 1px solid #e3d5ba;
    border-radius: 14px;
    background: #fffdf7;
  }

  @media (min-width: 640px) {
    .za-tenant-bar {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .za-tenant-label {
    font-size: 12px;
    font-weight: 800;
    color: #6b4f26;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .za-tenant-select {
    min-height: 40px;
    padding: 8px 12px;
    border: 1px solid #d9c6a3;
    border-radius: 10px;
    background: #ffffff;
    color: #30344b;
    font-size: 13.5px;
    font-weight: 700;
    outline: none;
  }

  /* Panels */
  .za-panel {
    padding: 20px;
    margin-bottom: 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  @media (min-width: 640px) {
    .za-panel {
      padding: 24px;
    }
  }

  .za-panel-title {
    margin: 0;
    color: #454258;
    font-size: 17px;
    font-weight: 800;
  }

  .za-panel-subtitle {
    margin: 5px 0 0;
    color: #85899b;
    font-size: 13px;
    line-height: 1.5;
  }

  /* Account Type Switcher */
  .za-type-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-top: 16px;
  }

  .za-type-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    min-height: 48px;
    padding: 10px 14px;
    border: 1px solid #e1d5c0;
    border-radius: 13px;
    background: #ffffff;
    color: #696478;
    font-size: 14px;
    font-weight: 700;
    text-transform: capitalize;
    cursor: pointer;
    transition: all 0.18s ease;
  }

  .za-type-btn:hover {
    border-color: #c5a05d;
    background: #fffaf0;
  }

  .za-type-btn.active {
    border-color: #b9985d;
    background: linear-gradient(135deg, #f7ebd2, #fffaf0);
    color: #765828;
    box-shadow: inset 0 0 0 1px rgba(197, 160, 93, 0.35), 0 4px 12px rgba(167, 134, 75, 0.12);
  }

  /* KPI Summary Cards */
  .za-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 18px;
  }

  @media (min-width: 640px) {
    .za-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .za-stat-card {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 16px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .za-stat-card.span-mobile {
    grid-column: span 2;
  }

  @media (min-width: 640px) {
    .za-stat-card.span-mobile {
      grid-column: span 1;
    }
  }

  .za-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 16px;
    right: 16px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .za-stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .za-stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .za-stat-card.slate::before {
    background: linear-gradient(90deg, #98a2b3, #475467);
  }

  .za-stat-label {
    margin: 0;
    color: #85899b;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .za-stat-value {
    margin: 6px 0 0;
    color: #3d3a4f;
    font-size: 26px;
    font-weight: 800;
    line-height: 1.1;
  }

  .za-stat-icon {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 12px;
  }

  .za-stat-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .za-stat-icon.green {
    background: #dff0e7;
    color: #32866a;
  }

  .za-stat-icon.slate {
    background: #eaecf0;
    color: #475467;
  }

  /* Credentials Ready Card */
  .za-creds-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px 20px;
    margin-bottom: 18px;
    border: 1px solid #b6e0ca;
    border-radius: 14px;
    background: linear-gradient(135deg, #f1fbf6, #e6f6ee);
    color: #205c43;
  }

  @media (min-width: 640px) {
    .za-creds-card {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .za-creds-title {
    margin: 0 0 4px;
    font-size: 14px;
    font-weight: 800;
  }

  .za-creds-detail {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
  }

  .za-creds-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .za-btn-copy {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 0 14px;
    border: 1px solid #2b7556;
    border-radius: 10px;
    background: #2b7556;
    color: #ffffff;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .za-btn-copy:hover {
    background: #215d44;
  }

  /* Form Elements */
  .za-form-fields {
    display: grid;
    grid-template-columns: 1fr;
    gap: 16px;
    margin-top: 18px;
  }

  .za-label {
    display: block;
    margin-bottom: 7px;
    color: #5c576b;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .za-input,
  .za-select {
    width: 100%;
    min-width: 0;
    min-height: 44px;
    padding: 10px 14px;
    border: 1px solid #e3d8c5;
    border-radius: 12px;
    background: #ffffff;
    color: #30344b;
    font-family: inherit;
    font-size: 14px;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .za-input:focus,
  .za-select:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .za-input:disabled,
  .za-select:disabled {
    background: #f7f4ed;
    color: #9693a0;
    cursor: not-allowed;
  }

  .za-hint {
    margin: 6px 0 0;
    color: #85899b;
    font-size: 12px;
    line-height: 1.45;
  }

  .za-hint-warn {
    margin: 7px 0 0;
    padding: 8px 12px;
    border: 1px solid #ecd8ac;
    border-radius: 9px;
    background: #fdf6e7;
    color: #8c682b;
    font-size: 12px;
  }

  .za-hint-selected {
    margin: 7px 0 0;
    color: #2f7a5b;
    font-size: 12px;
    font-weight: 700;
  }

  .za-password-wrap {
    position: relative;
  }

  .za-password-wrap .za-input {
    padding-right: 64px;
  }

  .za-password-toggle {
    position: absolute;
    right: 14px;
    top: 50%;
    transform: translateY(-50%);
    border: 0;
    background: transparent;
    color: #9e7b42;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
  }

  /* Alerts */
  .za-alert {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 16px;
    border-radius: 12px;
    font-size: 13px;
    line-height: 1.5;
  }

  .za-alert-error {
    border: 1px solid #f1c6ce;
    background: #fff4f6;
    color: #a3384f;
  }

  .za-alert-success {
    border: 1px solid #c6e5d5;
    background: #f1fbf6;
    color: #266b4e;
  }

  .za-alert-close {
    border: 0;
    background: transparent;
    color: inherit;
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
    line-height: 1;
  }

  /* Buttons */
  .za-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 46px;
    padding: 0 20px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(167, 134, 75, 0.25);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }

  .za-btn-primary:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(167, 134, 75, 0.35);
  }

  .za-btn-primary:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .za-btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 44px;
    padding: 0 18px;
    border: 1px solid #e1d5c0;
    border-radius: 12px;
    background: linear-gradient(145deg, #fffefa, #f8f3e9);
    color: #5c5569;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: border-color 0.18s ease, background 0.18s ease;
  }

  .za-btn-secondary:hover:not(:disabled) {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .za-btn-secondary:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .za-btn-edit {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 32px;
    padding: 5px 12px;
    border: 1px solid #d5d0e8;
    border-radius: 9px;
    background: #f3f1fa;
    color: #4b4376;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .za-btn-edit:hover {
    background: #e7e3f6;
  }

  /* Existing Accounts List */
  .za-accounts-card {
    overflow: hidden;
    margin-bottom: 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: #fffefa;
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .za-accounts-head {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 20px;
    border-bottom: 1px solid #ebe2d2;
    background: linear-gradient(120deg, #fffdf8, #f8f2e6);
  }

  @media (min-width: 640px) {
    .za-accounts-head {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .za-search-input {
    width: 100%;
    max-width: 320px;
    min-height: 40px;
    padding: 8px 13px;
    border: 1px solid #dfd2ba;
    border-radius: 10px;
    background: #ffffff;
    color: #30344b;
    font-size: 13px;
    outline: none;
  }

  .za-search-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.14);
  }

  .za-account-row {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px 20px;
    border-bottom: 1px solid #f2ece0;
  }

  .za-account-row:last-child {
    border-bottom: 0;
  }

  .za-account-main {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
  }

  @media (min-width: 640px) {
    .za-account-main {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .za-row-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .za-person-info {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .za-avatar {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border: 1px solid #dfc693;
    border-radius: 12px;
    background: linear-gradient(145deg, #f7e8c9, #e3c88b);
    color: #6b4f26;
    font-size: 13px;
    font-weight: 800;
  }

  .za-person-name {
    margin: 0;
    color: #3d3a4f;
    font-size: 14px;
    font-weight: 800;
    word-break: break-word;
  }

  .za-person-user {
    margin: 3px 0 0;
    color: #85899b;
    font-size: 12.5px;
  }

  .za-person-user span {
    color: #454258;
    font-weight: 700;
  }

  .za-id-badge {
    display: inline-block;
    margin-left: 8px;
    padding: 2px 7px;
    border-radius: 6px;
    background: #f5efe3;
    color: #7c5e2c;
    font-size: 11px;
    font-weight: 700;
  }

  .za-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    width: fit-content;
    padding: 5px 11px;
    border: 1px solid #c5e6d5;
    border-radius: 999px;
    background: #e4f4ec;
    color: #2b7556;
    font-size: 11px;
    font-weight: 700;
  }

  .za-status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #36946d;
  }

  /* Inline Edit Form */
  .za-edit-box {
    width: 100%;
    padding: 14px 16px;
    border: 1px solid #e3d5ba;
    border-radius: 12px;
    background: #fbf8f1;
  }

  .za-edit-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
  }

  @media (min-width: 640px) {
    .za-edit-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .za-edit-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }

  .za-empty-msg {
    padding: 24px 20px;
    margin: 0;
    color: #85899b;
    font-size: 13px;
  }
`;

export default function LoginAccountsPage() {
  const router = useRouter();

  const [accountType, setAccountType] = useState<AccountType>("student");
  const [userRole, setUserRole] = useState<"platform_owner" | "admin" | null>(
    null
  );
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] =
    useState<string>("");
  const [authorized, setAuthorized] = useState(false);

  const [people, setPeople] = useState<Person[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");

  // Edit existing login state (works for both students & teachers)
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [lastCredentials, setLastCredentials] =
    useState<CreatedCredentials | null>(null);
  const [copied, setCopied] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadPeople = useCallback(
    async (type: AccountType, targetInstitutionId?: string) => {
      if (!targetInstitutionId) {
        setPeople([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setSelectedId("");

      try {
        const params = new URLSearchParams({
          type,
          institution_id: targetInstitutionId,
        });

        const response = await fetch(
          `/api/login-accounts?${params.toString()}`,
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.error || "Unable to load account records.");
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
    },
    []
  );

  useEffect(() => {
    let active = true;

    async function init() {
      if (!supabase) {
        setError("Supabase client is not configured.");
        return;
      }

      const { data: userData, error: userError } =
        await supabase.auth.getUser();
      if (userError || !userData.user) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, institution_id")
        .eq("id", userData.user.id)
        .maybeSingle();

      if (
        profileError ||
        !profile ||
        !["admin", "platform_owner"].includes(profile.role)
      ) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (!active) return;

      const role = profile.role as "platform_owner" | "admin";
      setUserRole(role);
      setAuthorized(true);

      if (role === "admin") {
        const instId = profile.institution_id || "";
        setSelectedInstitutionId(instId);
        if (instId) {
          await loadPeople("student", instId);
        } else {
          setError("Your admin account is not linked to an institution.");
        }
        return;
      }

      // Platform Owner: load institutions for campus switcher
      const { data: instList, error: instError } = await supabase
        .from("institutions")
        .select("id, name, code")
        .order("name", { ascending: true });

      if (!active) return;

      if (instError) {
        setError(instError.message);
        return;
      }

      const available = (instList as InstitutionOption[]) || [];
      setInstitutions(available);

      const defaultInstId = available[0]?.id || "";
      setSelectedInstitutionId(defaultInstId);

      if (defaultInstId) {
        await loadPeople("student", defaultInstId);
      } else {
        setError(
          "No institutions found yet. Create an institution in the Platform Owner Console first."
        );
      }
    }

    void init();

    return () => {
      active = false;
    };
  }, [router, loadPeople]);

  async function handleAccountTypeSwitch(type: AccountType) {
    setAccountType(type);
    setMessage("");
    setError("");
    setUsername("");
    setPassword("");
    setShowPassword(false);
    setSearchQuery("");
    setEditingPersonId(null);
    setEditUsername("");
    setEditPassword("");
    setLastCredentials(null);
    await loadPeople(type, selectedInstitutionId);
  }

  async function handleInstitutionSwitch(newInstitutionId: string) {
    setSelectedInstitutionId(newInstitutionId);
    setMessage("");
    setError("");
    setUsername("");
    setPassword("");
    setShowPassword(false);
    setSearchQuery("");
    setEditingPersonId(null);
    setEditUsername("");
    setEditPassword("");
    setLastCredentials(null);
    await loadPeople(accountType, newInstitutionId);
  }

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedInstitutionId) {
      setError("Please select an institution first.");
      return;
    }

    if (!selectedId) {
      setError(`Please select a ${accountType}.`);
      return;
    }

    const personName =
      people.find((p) => p.id === selectedId)?.full_name || accountType;
    const cleanUsername = username.trim().toLowerCase();
    const rawPassword = password;

    setSaving(true);
    setError("");
    setMessage("");
    setCopied(false);

    try {
      const response = await fetch("/api/login-accounts", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          record_id: selectedId,
          username: cleanUsername,
          password: rawPassword,
          account_type: accountType,
          institution_id: selectedInstitutionId,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "Unable to create login account.");
      }

      setMessage(
        `Login account created successfully. Username: ${data.username}`
      );
      setLastCredentials({
        name: personName,
        username: String(data.username || cleanUsername),
        password: rawPassword,
        action: "created",
      });

      setUsername("");
      setPassword("");
      setSelectedId("");
      setShowPassword(false);

      await loadPeople(accountType, selectedInstitutionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  function startEditingAccount(person: Person) {
    setEditingPersonId(person.id);
    setEditUsername(person.username || "");
    setEditPassword("");
    setShowEditPassword(false);
    setError("");
    setMessage("");
  }

  function cancelEditingAccount() {
    setEditingPersonId(null);
    setEditUsername("");
    setEditPassword("");
    setShowEditPassword(false);
  }

  async function saveUpdatedCredentials(
    event: FormEvent<HTMLFormElement>,
    person: Person
  ) {
    event.preventDefault();

    if (!selectedInstitutionId) {
      setError("Please select an institution first.");
      return;
    }

    const cleanUsername = editUsername.trim().toLowerCase();
    const newPassword = editPassword.trim();

    if (!cleanUsername && !newPassword) {
      setError("Please enter a new username or a new password/code.");
      return;
    }

    if (newPassword && newPassword.length < 8) {
      setError("New password / code must be at least 8 characters.");
      return;
    }

    setUpdatingId(person.id);
    setError("");
    setMessage("");
    setCopied(false);

    try {
      const response = await fetch("/api/login-accounts", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          record_id: person.id,
          profile_id: person.profile_id,
          account_type: accountType,
          institution_id: selectedInstitutionId,
          username: cleanUsername || undefined,
          password: newPassword || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "Unable to update login credentials.");
      }

      const finalUsername = String(
        data.username || cleanUsername || person.username || ""
      );

      setMessage(
        `Login credentials updated for ${
          person.full_name || finalUsername
        }.`
      );
      setLastCredentials({
        name: person.full_name || accountType,
        username: finalUsername,
        password: newPassword || "(Unchanged)",
        action: "updated",
      });

      cancelEditingAccount();
      await loadPeople(accountType, selectedInstitutionId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update login credentials."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleCopyCredentials() {
    if (!lastCredentials) return;
    const text = `Name: ${lastCredentials.name}\nUsername: ${lastCredentials.username}\nPassword / Code: ${lastCredentials.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Could not copy automatically. Please copy manually.");
    }
  }

  const availablePeople = useMemo(
    () => people.filter((person) => !person.has_login && !person.profile_id),
    [people]
  );

  const accountsCreated = useMemo(
    () => people.filter((person) => person.has_login),
    [people]
  );

  const filteredAccountsCreated = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return accountsCreated;
    return accountsCreated.filter((person) => {
      const name = (person.full_name || "").toLowerCase();
      const user = (person.username || "").toLowerCase();
      const idNo = (
        accountType === "student"
          ? person.admission_no || ""
          : person.employee_no || ""
      ).toLowerCase();
      return name.includes(q) || user.includes(q) || idNo.includes(q);
    });
  }, [accountsCreated, searchQuery, accountType]);

  const selectedPerson = people.find((person) => person.id === selectedId);

  if (!authorized) {
    return (
      <main className="zamora-accounts-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_ACCOUNTS_CSS }} />
        <section className="za-hero">
          <div>
            <div className="za-badge">
              <span className="za-badge-dot" />
              ZAMORA Management
            </div>
            <h1 className="za-title">Login Accounts</h1>
            <p className="za-subtitle">Verifying administrator access...</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="zamora-accounts-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_ACCOUNTS_CSS }} />

      {/* HERO BANNER */}
      <section className="za-hero">
        <div>
          <div className="za-badge">
            <span className="za-badge-dot" />
            ZAMORA Management
          </div>
          <h1 className="za-title">Login Accounts</h1>
          <p className="za-subtitle">
            Create, search, and update usernames and passwords for students and
            teachers.
          </p>
        </div>
      </section>

      {/* PLATFORM OWNER INSTITUTION CAMPUS SELECTOR */}
      {userRole === "platform_owner" && institutions.length > 0 && (
        <section className="za-tenant-bar">
          <span className="za-tenant-label">Viewing Institution Campus</span>
          <select
            className="za-tenant-select"
            value={selectedInstitutionId}
            onChange={(e) => void handleInstitutionSwitch(e.target.value)}
          >
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name}
                {inst.code ? ` (${inst.code})` : ""}
              </option>
            ))}
          </select>
        </section>
      )}

      {/* ACCOUNT TYPE SELECTOR */}
      <section className="za-panel">
        <h2 className="za-panel-title">Select Account Type</h2>
        <p className="za-panel-subtitle">
          Choose whether you want to manage student or teacher portal logins.
        </p>

        <div className="za-type-grid">
          {(["student", "teacher"] as AccountType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => void handleAccountTypeSwitch(type)}
              className={`za-type-btn ${accountType === type ? "active" : ""}`}
            >
              {type === "student" ? (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              )}
              {type}
            </button>
          ))}
        </div>
      </section>

      {/* KPI SUMMARY CARDS */}
      <section className="za-stats-grid">
        <div className="za-stat-card gold">
          <div>
            <p className="za-stat-label">Total {accountType}s</p>
            <p className="za-stat-value">{loading ? "-" : people.length}</p>
          </div>
          <div className="za-stat-icon gold">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
        </div>

        <div className="za-stat-card green">
          <div>
            <p className="za-stat-label">Accounts Created</p>
            <p className="za-stat-value">
              {loading ? "-" : accountsCreated.length}
            </p>
          </div>
          <div className="za-stat-icon green">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path d="m5 12 4 4L19 6" />
            </svg>
          </div>
        </div>

        <div className="za-stat-card slate span-mobile">
          <div>
            <p className="za-stat-label">Pending</p>
            <p className="za-stat-value">
              {loading ? "-" : availablePeople.length}
            </p>
          </div>
          <div className="za-stat-icon slate">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
        </div>
      </section>

      {/* CREDENTIALS READY COPY BANNER */}
      {lastCredentials && (
        <section className="za-creds-card">
          <div>
            <p className="za-creds-title">
              Credentials {lastCredentials.action === "created" ? "Ready" : "Updated"} — {lastCredentials.name}
            </p>
            <p className="za-creds-detail">
              Username: <strong>{lastCredentials.username}</strong> • Password /
              Code: <strong>{lastCredentials.password}</strong>
            </p>
          </div>
          <div className="za-creds-actions">
            <button
              type="button"
              onClick={() => void handleCopyCredentials()}
              className="za-btn-copy"
            >
              {copied ? "Copied!" : "Copy Credentials"}
            </button>
            <button
              type="button"
              onClick={() => setLastCredentials(null)}
              className="za-alert-close"
              aria-label="Dismiss credentials card"
            >
              ×
            </button>
          </div>
        </section>
      )}

      {/* TOP ALERTS */}
      {error && (
        <div
          role="alert"
          className="za-alert za-alert-error"
          style={{ marginBottom: 18 }}
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="za-alert-close"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {message && !lastCredentials && (
        <div
          role="status"
          className="za-alert za-alert-success"
          style={{ marginBottom: 18 }}
        >
          <span>{message}</span>
          <button
            type="button"
            onClick={() => setMessage("")}
            className="za-alert-close"
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

      {/* CREATE LOGIN CREDENTIALS FORM */}
      <form onSubmit={createAccount} className="za-panel">
        <h2 className="za-panel-title">Create Login Credentials</h2>
        <p className="za-panel-subtitle">
          Select an existing {accountType} and assign login details.
        </p>

        <div className="za-form-fields">
          <div>
            <label className="za-label">Select {accountType}</label>

            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              disabled={
                loading ||
                !selectedInstitutionId ||
                availablePeople.length === 0
              }
              required
              className="za-select"
            >
              <option value="">
                {loading ? "Loading..." : `Choose ${accountType}`}
              </option>

              {availablePeople.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.full_name || "Unnamed"}
                  {accountType === "student" && person.admission_no
                    ? ` (${person.admission_no})`
                    : ""}
                  {accountType === "teacher" && person.employee_no
                    ? ` (${person.employee_no})`
                    : ""}
                </option>
              ))}
            </select>

            {!loading && selectedInstitutionId && availablePeople.length === 0 && (
              <p className="za-hint-warn">
                No eligible {accountType} records are available for a new login
                account.
              </p>
            )}

            {selectedPerson && (
              <p className="za-hint-selected">
                Selected: {selectedPerson.full_name || "Unnamed"}
              </p>
            )}
          </div>

          <div>
            <label className="za-label">Username</label>

            <input
              type="text"
              value={username}
              onChange={(e) =>
                setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))
              }
              minLength={3}
              maxLength={30}
              pattern="[a-z0-9][a-z0-9._-]{2,29}"
              required
              placeholder="e.g. shayan123"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="za-input"
            />

            <p className="za-hint">
              3–30 characters. Use lowercase letters, numbers, dots, hyphens or
              underscores.
            </p>
          </div>

          <div>
            <label className="za-label">Password / Code</label>

            <div className="za-password-wrap">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                maxLength={100}
                required
                placeholder="Create a password or code"
                autoComplete="new-password"
                className="za-input"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="za-password-toggle"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <p className="za-hint">
              Minimum 8 characters. Give this password privately to the student
              or teacher.
            </p>
          </div>

          <button
            type="submit"
            disabled={
              saving ||
              loading ||
              !selectedInstitutionId ||
              availablePeople.length === 0
            }
            className="za-btn-primary"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            {saving ? "Creating Account..." : "Create Login Account"}
          </button>
        </div>
      </form>

      {/* EXISTING LOGIN ACCOUNTS (WITH SEARCH & EDIT USERNAME/CODE) */}
      <section className="za-accounts-card">
        <div className="za-accounts-head">
          <div>
            <h2 className="za-panel-title">
              Existing {accountType} Login Accounts
            </h2>
            <p className="za-panel-subtitle">
              Search {accountType}s or update their login username and password
              / code.
            </p>
          </div>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${accountType} name, username or ${
              accountType === "student" ? "admission no" : "employee no"
            }...`}
            className="za-search-input"
          />
        </div>

        {loading ? (
          <p className="za-empty-msg">Loading accounts...</p>
        ) : filteredAccountsCreated.length === 0 ? (
          <p className="za-empty-msg">
            {searchQuery.trim()
              ? `No ${accountType} login accounts match "${searchQuery}".`
              : `No login accounts have been created for these ${accountType}s yet.`}
          </p>
        ) : (
          <div>
            {filteredAccountsCreated.map((person) => {
              const idLabel =
                accountType === "student"
                  ? person.admission_no
                  : person.employee_no;
              const isEditing = editingPersonId === person.id;

              return (
                <div key={person.id} className="za-account-row">
                  <div className="za-account-main">
                    <div className="za-person-info">
                      <div className="za-avatar">
                        {getInitials(person.full_name)}
                      </div>
                      <div>
                        <p className="za-person-name">
                          {person.full_name || "Unnamed"}
                          {idLabel && (
                            <span className="za-id-badge">{idLabel}</span>
                          )}
                        </p>
                        <p className="za-person-user">
                          Username:{" "}
                          <span>{person.username || "Not available"}</span>
                        </p>
                      </div>
                    </div>

                    <div className="za-row-actions">
                      <span className="za-status-pill">
                        <span className="za-status-dot" />
                        Login Active
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          isEditing
                            ? cancelEditingAccount()
                            : startEditingAccount(person)
                        }
                        className="za-btn-edit"
                      >
                        {isEditing ? "Cancel" : "Change Login"}
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <form
                      onSubmit={(e) => void saveUpdatedCredentials(e, person)}
                      className="za-edit-box"
                    >
                      <div className="za-edit-grid">
                        <div>
                          <label className="za-label">New Username</label>
                          <input
                            type="text"
                            value={editUsername}
                            onChange={(e) =>
                              setEditUsername(
                                e.target.value.toLowerCase().replace(/\s/g, "")
                              )
                            }
                            minLength={3}
                            maxLength={30}
                            pattern="[a-z0-9][a-z0-9._-]{2,29}"
                            placeholder="Enter new username"
                            autoComplete="off"
                            className="za-input"
                          />
                        </div>

                        <div>
                          <label className="za-label">
                            New Password / Code (Optional)
                          </label>
                          <div className="za-password-wrap">
                            <input
                              type={showEditPassword ? "text" : "password"}
                              value={editPassword}
                              onChange={(e) => setEditPassword(e.target.value)}
                              minLength={8}
                              maxLength={100}
                              placeholder="Leave blank to keep current"
                              autoComplete="new-password"
                              className="za-input"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setShowEditPassword((prev) => !prev)
                              }
                              className="za-password-toggle"
                            >
                              {showEditPassword ? "Hide" : "Show"}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="za-edit-actions">
                        <button
                          type="submit"
                          disabled={updatingId === person.id}
                          className="za-btn-primary"
                          style={{ width: "auto", minHeight: 38, fontSize: 13 }}
                        >
                          {updatingId === person.id
                            ? "Updating..."
                            : "Save New Credentials"}
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditingAccount}
                          className="za-btn-secondary"
                          style={{ width: "auto", minHeight: 38, fontSize: 13 }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* REFRESH BUTTON */}
      <button
        type="button"
        onClick={() => void loadPeople(accountType, selectedInstitutionId)}
        disabled={loading || saving || !selectedInstitutionId}
        className="za-btn-secondary"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          aria-hidden="true"
        >
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
          <path d="M16 16h5v5" />
        </svg>
        {loading ? "Refreshing..." : "Refresh Records"}
      </button>
    </main>
  );
}
