"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type InstitutionOption = {
  id: string;
  name: string;
  code: string | null;
};

type AuthContext = {
  userId: string;
  role: "platform_owner" | "admin";
  institutionId: string | null;
};

type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: string;
  published: boolean;
  created_at: string;
  institution_id?: string | null;
};

const ZAMORA_ANNOUNCEMENTS_CSS = `
  .zamora-announcements-page {
    width: 100%;
    max-width: 1080px;
    margin: 0 auto;
    padding: 24px 16px 60px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-announcements-page *,
  .zamora-announcements-page *::before,
  .zamora-announcements-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-announcements-page {
      padding: 32px 24px 72px;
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
    max-width: 560px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.55;
  }

  .za-campus-box {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px 14px;
    border: 1px solid #dfc99f;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.85);
    min-width: 240px;
  }

  .za-campus-label {
    color: #8c682b;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.9px;
    text-transform: uppercase;
  }

  /* Notice Banner */
  .za-notice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border: 1px solid #dfc99f;
    border-radius: 14px;
    background: #fdf8ee;
    color: #6b4f26;
    font-size: 13px;
    font-weight: 600;
  }

  .za-notice-close {
    border: 0;
    background: transparent;
    color: #8c682b;
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
    line-height: 1;
  }

  /* KPI Summary Cards */
  .za-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 20px;
  }

  @media (min-width: 720px) {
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

  @media (min-width: 720px) {
    .za-stat-card.span-mobile {
      grid-column: span 1;
    }
  }

  .za-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .za-stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .za-stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .za-stat-card.amber::before {
    background: linear-gradient(90deg, #e7a977, #c26a32);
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
    font-size: 24px;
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

  .za-stat-icon.amber {
    background: #fcebe0;
    color: #ba642d;
  }

  /* Create Announcement Card */
  .za-form-card {
    padding: 20px;
    margin-bottom: 20px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  @media (min-width: 640px) {
    .za-form-card {
      padding: 24px 26px;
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

  .za-form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    margin-top: 18px;
  }

  @media (min-width: 768px) {
    .za-form-grid {
      grid-template-columns: 2fr 1fr;
      gap: 16px;
    }

    .za-full-span {
      grid-column: span 2;
    }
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
  .za-textarea,
  .za-select {
    width: 100%;
    min-width: 0;
    padding: 11px 14px;
    border: 1px solid #e3d8c5;
    border-radius: 12px;
    background: #ffffff;
    color: #30344b;
    font-family: inherit;
    font-size: 14px;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .za-input,
  .za-select {
    min-height: 44px;
  }

  .za-textarea {
    resize: vertical;
    line-height: 1.55;
  }

  .za-input:focus,
  .za-textarea:focus,
  .za-select:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .za-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 46px;
    padding: 0 22px;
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
    opacity: 0.6;
    cursor: not-allowed;
  }

  /* Announcement List Container */
  .za-list-card {
    overflow: hidden;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: #fffefa;
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .za-list-head {
    padding: 20px 22px;
    border-bottom: 1px solid #ebe2d2;
    background: linear-gradient(120deg, #fffdf8, #f8f2e6);
  }

  .za-cards-stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 18px;
  }

  @media (min-width: 640px) {
    .za-cards-stack {
      padding: 22px;
      gap: 16px;
    }
  }

  /* Individual Announcement Item */
  .za-item {
    padding: 18px 20px;
    border: 1px solid #ebe2d2;
    border-radius: 14px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .za-item:hover {
    border-color: #d7be92;
    box-shadow: 0 6px 18px rgba(128, 107, 66, 0.07);
  }

  .za-item-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .za-item-title {
    margin: 0;
    color: #3d3a4f;
    font-size: 16px;
    font-weight: 800;
    line-height: 1.35;
  }

  .za-status-pill {
    display: inline-flex;
    align-items: center;
    padding: 4px 11px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .za-status-pill.published {
    border: 1px solid #c5e6d5;
    background: #e4f4ec;
    color: #2b7556;
  }

  .za-status-pill.draft {
    border: 1px solid #ecd8ac;
    background: #fdf6e7;
    color: #8c682b;
  }

  .za-item-body {
    margin: 10px 0 0;
    color: #4f4c61;
    font-size: 14px;
    line-height: 1.6;
    white-space: pre-wrap;
  }

  .za-item-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid #f1eadc;
  }

  .za-meta-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    color: #85899b;
    font-size: 12px;
    font-weight: 600;
  }

  .za-audience-tag {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border: 1px solid #e4d8c3;
    border-radius: 8px;
    background: #faf4e8;
    color: #7c5e2c;
    font-size: 11.5px;
    font-weight: 700;
    text-transform: capitalize;
  }

  .za-btn-publish {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 7px 14px;
    border: 1px solid #c5e6d5;
    border-radius: 10px;
    background: #e4f4ec;
    color: #2b7556;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .za-btn-publish:hover {
    background: #d2ece0;
  }

  .za-btn-draft {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 7px 14px;
    border: 1px solid #dfc99f;
    border-radius: 10px;
    background: #ffffff;
    color: #7c5e2c;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .za-btn-draft:hover {
    background: #fff9ec;
  }

  .za-empty-msg {
    padding: 26px 22px;
    margin: 0;
    color: #85899b;
    font-size: 13.5px;
  }
`;

export default function AnnouncementsPage() {
  const router = useRouter();

  const [userRole, setUserRole] = useState<"platform_owner" | "admin" | null>(null);
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>("");
  const [institutionName, setInstitutionName] = useState<string>("ZAMORA");

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("all");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  async function verifyAdmin(): Promise<AuthContext | null> {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      return null;
    }

    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError || !userData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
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
      return null;
    }

    const role = profile.role as "platform_owner" | "admin";
    setUserRole(role);
    setAuthorized(true);

    return {
      userId: userData.user.id,
      role,
      institutionId: profile.institution_id ?? null,
    };
  }

  async function loadAnnouncements(targetInstitutionId: string) {
    if (!supabase || !targetInstitutionId) {
      setAnnouncements([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from("announcements")
      .select("id, title, body, audience, published, created_at, institution_id")
      .eq("institution_id", targetInstitutionId)
      .order("created_at", { ascending: false });

    if (error) {
      setNotice(error.message);
    } else {
      setAnnouncements((data as Announcement[]) || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      const auth = await verifyAdmin();
      if (!active || !auth || !supabase) {
        setLoading(false);
        return;
      }

      if (auth.role === "admin") {
        if (!auth.institutionId) {
          setNotice("Your administrator account has no institution assigned.");
          setLoading(false);
          return;
        }

        const { data: inst } = await supabase
          .from("institutions")
          .select("name")
          .eq("id", auth.institutionId)
          .maybeSingle();

        if (!active) return;

        setSelectedInstitutionId(auth.institutionId);
        setInstitutionName(inst?.name || "ZAMORA");
        await loadAnnouncements(auth.institutionId);
        return;
      }

      // Platform Owner: load institutions for campus switcher
      const { data: instList, error: instError } = await supabase
        .from("institutions")
        .select("id, name, code")
        .order("name", { ascending: true });

      if (!active) return;

      if (instError) {
        setNotice(instError.message);
        setLoading(false);
        return;
      }

      const available = (instList as InstitutionOption[]) || [];
      setInstitutions(available);

      const defaultInst = available[0];
      if (defaultInst) {
        setSelectedInstitutionId(defaultInst.id);
        setInstitutionName(defaultInst.name);
        await loadAnnouncements(defaultInst.id);
      } else {
        setNotice(
          "No institutions registered yet. Create an institution in the Platform Owner Console first."
        );
        setLoading(false);
      }
    }

    void initialize();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleInstitutionSwitch(newInstitutionId: string) {
    setSelectedInstitutionId(newInstitutionId);
    const chosen = institutions.find((i) => i.id === newInstitutionId);
    setInstitutionName(chosen?.name || "ZAMORA");
    setNotice("");
    await loadAnnouncements(newInstitutionId);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !title.trim() || !body.trim()) {
      setNotice("Please enter an announcement title and message.");
      return;
    }

    setSaving(true);
    setNotice("");

    const auth = await verifyAdmin();

    if (!auth) {
      setSaving(false);
      return;
    }

    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;

    if (!activeInstitutionId) {
      setNotice("Please select an institution first.");
      setSaving(false);
      return;
    }

    const { error } = await supabase.from("announcements").insert({
      title: title.trim(),
      body: body.trim(),
      audience,
      published: false,
      created_by: auth.userId,
      institution_id: activeInstitutionId,
    });

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Announcement saved as a draft.");
      setTitle("");
      setBody("");
      setAudience("all");
      await loadAnnouncements(activeInstitutionId);
    }

    setSaving(false);
  }

  async function togglePublished(item: Announcement) {
    if (!supabase) return;

    const auth = await verifyAdmin();

    if (!auth) return;

    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;

    if (!activeInstitutionId) return;

    const { error } = await supabase
      .from("announcements")
      .update({ published: !item.published })
      .eq("id", item.id)
      .eq("institution_id", activeInstitutionId);

    if (error) {
      setNotice(error.message);
    } else {
      setNotice(
        item.published
          ? "Announcement moved to draft."
          : "Announcement published."
      );
      await loadAnnouncements(activeInstitutionId);
    }
  }

  const publishedCount = announcements.filter((a) => a.published).length;
  const draftCount = announcements.filter((a) => !a.published).length;

  const formatAudienceLabel = (aud: string) => {
    if (aud === "all") return "Everyone";
    return aud;
  };

  if (!authorized && loading) {
    return (
      <main className="zamora-announcements-page">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_ANNOUNCEMENTS_CSS }}
        />
        <section className="za-hero">
          <div>
            <div className="za-badge">
              <span className="za-badge-dot" />
              {institutionName} Management
            </div>
            <h1 className="za-title">Announcements</h1>
            <p className="za-subtitle">Verifying administrator access...</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="zamora-announcements-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_ANNOUNCEMENTS_CSS }} />

      {/* HERO BANNER */}
      <section className="za-hero">
        <div>
          <div className="za-badge">
            <span className="za-badge-dot" />
            {institutionName} Management
          </div>
          <h1 className="za-title">Announcements</h1>
          <p className="za-subtitle">
            Draft, publish, and broadcast official college notices to students,
            teachers, and parents.
          </p>
        </div>

        {userRole === "platform_owner" && institutions.length > 0 && (
          <div className="za-campus-box">
            <label htmlFor="za-campus-select" className="za-campus-label">
              Viewing Institution Campus
            </label>
            <select
              id="za-campus-select"
              value={selectedInstitutionId}
              onChange={(e) => void handleInstitutionSwitch(e.target.value)}
              className="za-select"
            >
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}
                  {inst.code ? ` (${inst.code})` : ""}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* NOTICE BANNER */}
      {notice && (
        <div role="status" className="za-notice">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="za-notice-close"
            aria-label="Dismiss notice"
          >
            ×
          </button>
        </div>
      )}

      {/* KPI SUMMARY CARDS */}
      <section className="za-stats-grid">
        <div className="za-stat-card gold">
          <div>
            <p className="za-stat-label">Total Notices</p>
            <p className="za-stat-value">
              {loading ? "-" : announcements.length}
            </p>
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
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          </div>
        </div>

        <div className="za-stat-card green">
          <div>
            <p className="za-stat-label">Published</p>
            <p className="za-stat-value">{loading ? "-" : publishedCount}</p>
          </div>
          <div className="za-stat-icon green">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              aria-hidden="true"
            >
              <path d="m5 12 4 4L19 6" />
            </svg>
          </div>
        </div>

        <div className="za-stat-card amber span-mobile">
          <div>
            <p className="za-stat-label">Drafts</p>
            <p className="za-stat-value">{loading ? "-" : draftCount}</p>
          </div>
          <div className="za-stat-icon amber">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </div>
        </div>
      </section>

      {/* CREATE ANNOUNCEMENT CARD */}
      <section className="za-form-card">
        <h2 className="za-panel-title">Create Announcement</h2>
        <p className="za-panel-subtitle">
          Compose a new college announcement and save it as a draft before
          publishing.
        </p>

        <form onSubmit={handleSubmit} className="za-form-grid">
          <div>
            <label className="za-label">Announcement Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter announcement title"
              className="za-input"
            />
          </div>

          <div>
            <label className="za-label">Audience</label>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="za-select"
            >
              <option value="all">Everyone</option>
              <option value="students">Students</option>
              <option value="teachers">Teachers</option>
              <option value="parents">Parents</option>
            </select>
          </div>

          <div className="za-full-span">
            <label className="za-label">Message</label>
            <textarea
              required
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your announcement here..."
              className="za-textarea"
            />
          </div>

          <div className="za-full-span">
            <button
              type="submit"
              disabled={saving || !selectedInstitutionId}
              className="za-btn-primary"
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                aria-hidden="true"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {saving ? "Saving..." : "Save Announcement as Draft"}
            </button>
          </div>
        </form>
      </section>

      {/* ANNOUNCEMENT LIST CARD */}
      <section className="za-list-card">
        <div className="za-list-head">
          <h2 className="za-panel-title">Announcement List</h2>
          <p className="za-panel-subtitle">
            All drafted and published announcements in {institutionName}.
          </p>
        </div>

        {loading ? (
          <p className="za-empty-msg">Loading announcements...</p>
        ) : announcements.length === 0 ? (
          <p className="za-empty-msg">No announcements created yet.</p>
        ) : (
          <div className="za-cards-stack">
            {announcements.map((item) => (
              <article key={item.id} className="za-item">
                <div className="za-item-top">
                  <h3 className="za-item-title">{item.title}</h3>
                  <span
                    className={`za-status-pill ${
                      item.published ? "published" : "draft"
                    }`}
                  >
                    {item.published ? "Published" : "Draft"}
                  </span>
                </div>

                <p className="za-item-body">{item.body}</p>

                <div className="za-item-footer">
                  <div className="za-meta-row">
                    <span className="za-audience-tag">
                      Audience: {formatAudienceLabel(item.audience)}
                    </span>
                    <span>•</span>
                    <span>
                      {new Date(item.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <button
                    type="button"
                    className={
                      item.published ? "za-btn-draft" : "za-btn-publish"
                    }
                    onClick={() => void togglePublished(item)}
                  >
                    {item.published ? "Move to Draft" : "Publish"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
