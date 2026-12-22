"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  Building2,
  BookOpen,
  ShieldCheck,
  Clock,
  MapPin,
  Phone,
  Mail,
  Globe,
  UserCheck,
  Sparkles,
  ArrowLeft,
  Edit3,
  Save,
  X,
  Loader2,
  Award,
  History,
  Target,
  Shirt,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type InstitutionFullProfile = {
  id: string;
  name: string;
  logo_url: string | null;
  uniform_image_url: string | null;
  uniform_notes: string | null;
  tagline: string | null;
  established_year: string | null;
  registration_no: string | null;
  principal_name: string | null;
  principal_message: string | null;
  about_history: string | null;
  mission_vision: string | null;
  rules_regulations: string | null;
  timings: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
};

const PAGE_CSS = `
  body:has(.zip-shell) aside,
  body:has(.zip-shell) [data-sidebar],
  body:has(.zip-shell) .sidebar-back-bar,
  body:has(.zip-shell) [aria-label*="sidebar" i],
  body:has(.zip-shell) [aria-label*="Back to Sidebar" i] {
    display: none !important;
  }

  .zip-shell {
    min-height: 100vh;
    width: 100%;
    overflow-x: hidden;
    background:
      radial-gradient(circle at 12% 0%, #fcf7ec 0%, transparent 45%),
      radial-gradient(circle at 92% 14%, #f4eff8 0%, transparent 42%),
      #faf8f3;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif;
    padding: 18px 14px 60px;
  }

  .zip-shell *, .zip-shell *::before, .zip-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zip-shell { padding: 28px 24px 72px; }
  }

  .zip-container {
    max-width: 1140px;
    margin: 0 auto;
  }

  .zip-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    padding: 12px 16px;
    margin-bottom: 20px;
    border: 1px solid #e7decb;
    border-radius: 16px;
    background: rgba(255, 254, 250, 0.94);
    box-shadow: 0 4px 18px rgba(105, 86, 48, 0.04);
  }

  .zip-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 15px;
    border-radius: 11px;
    border: 1px solid #e2d6be;
    background: linear-gradient(145deg, #ffffff, #f8f3e8);
    color: #4b475c;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.18s ease;
  }

  .zip-btn:hover {
    border-color: #c7a25e;
    background: #fff9ed;
    color: #7d5c27;
  }

  .zip-btn.gold {
    border-color: #b9985d;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    box-shadow: 0 4px 14px rgba(185, 146, 80, 0.25);
  }

  .zip-btn.gold:hover {
    opacity: 0.95;
    color: #fffdf7;
  }

  .zip-hero {
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding: 26px 22px;
    margin-bottom: 22px;
    border: 1px solid #e2cfa9;
    border-radius: 22px;
    background:
      radial-gradient(ellipse at 92% 12%, #f5e5c3 0%, transparent 45%),
      radial-gradient(ellipse at 8% 95%, #edeaf6 0%, transparent 48%),
      linear-gradient(125deg, #fffefb 0%, #faf3e4 56%, #f6eff3 100%);
    box-shadow: 0 10px 30px rgba(132, 108, 63, 0.08);
  }

  @media (min-width: 768px) {
    .zip-hero {
      flex-direction: row;
      align-items: center;
      padding: 34px 38px;
    }
  }

  .zip-logo-box {
    width: 96px;
    height: 96px;
    flex-shrink: 0;
    overflow: hidden;
    border-radius: 24px;
    border: 2px solid #dec694;
    background: linear-gradient(145deg, #fffdf9, #f5e6c8);
    color: #9e7634;
    display: grid;
    place-items: center;
    box-shadow: 0 10px 24px rgba(166, 127, 62, 0.16);
  }

  .zip-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 12px;
    border: 1px solid #dec99d;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.92);
    color: #8f6d37;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 1.4px;
    text-transform: uppercase;
  }

  .zip-title {
    margin: 12px 0 6px;
    font-size: clamp(24px, 4vw, 34px);
    font-weight: 800;
    color: #3a374c;
    line-height: 1.2;
  }

  .zip-tagline {
    margin: 0;
    font-size: 14px;
    color: #6f6c7e;
    line-height: 1.6;
  }

  .zip-meta-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 14px;
  }

  .zip-meta-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    border: 1px solid #e6d7b8;
    background: rgba(255, 255, 255, 0.88);
    color: #7c653a;
    font-size: 12px;
    font-weight: 700;
  }

  .zip-grid-2 {
    display: grid;
    grid-template-columns: 1fr;
    gap: 18px;
    margin-bottom: 20px;
  }

  @media (min-width: 820px) {
    .zip-grid-2 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .zip-card {
    padding: 22px 20px;
    margin-bottom: 20px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  .zip-grid-2 .zip-card {
    margin-bottom: 0;
  }

  .zip-card-head {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 14px;
  }

  .zip-icon-badge {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    border-radius: 12px;
    border: 1px solid #e6d7b8;
    background: #fcf6e8;
    color: #9b7435;
    display: grid;
    place-items: center;
  }

  .zip-card-head h2 {
    margin: 0;
    font-size: 17.5px;
    font-weight: 800;
    color: #3a374c;
  }

  .zip-card-head p {
    margin: 2px 0 0;
    font-size: 12px;
    color: #848799;
  }

  .zip-body-text {
    margin: 0;
    font-size: 14px;
    line-height: 1.75;
    color: #4b485c;
    white-space: pre-line;
  }

  .zip-contact-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
  }

  @media (min-width: 640px) {
    .zip-contact-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .zip-contact-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid #f0e8d8;
    background: #fcfaf5;
  }

  .zip-contact-item span {
    display: block;
    font-size: 10.5px;
    font-weight: 800;
    text-transform: uppercase;
    color: #8b8e9e;
  }

  .zip-contact-item strong {
    display: block;
    margin-top: 3px;
    font-size: 13.5px;
    color: #363447;
    overflow-wrap: anywhere;
  }

  .zip-field {
    margin-bottom: 14px;
  }

  .zip-field label {
    display: block;
    margin-bottom: 6px;
    font-size: 12px;
    font-weight: 700;
    color: #4b485c;
  }

  .zip-input, .zip-textarea {
    width: 100%;
    padding: 10px 13px;
    border-radius: 11px;
    border: 1px solid #dfd3bc;
    background: #fffefb;
    font-family: inherit;
    font-size: 13.5px;
    color: #363447;
  }

  .zip-input:focus, .zip-textarea:focus {
    outline: none;
    border-color: #b99250;
  }

  .zip-spin {
    animation: zipSpin 1s linear infinite;
  }

  @keyframes zipSpin {
    to { transform: rotate(360deg); }
  }
`;

export default function InstitutionProfilePage() {
  const router = useRouter();

  const [role, setRole] = useState<string>("");
  const [institution, setInstitution] = useState<InstitutionFullProfile | null>(null);
  const [form, setForm] = useState<Partial<InstitutionFullProfile>>({});
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!supabase) return;

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: userProfile } = await supabase
        .from("profiles")
        .select("role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

      if (!userProfile?.institution_id) {
        router.replace("/login");
        return;
      }

      const { data: instData } = await supabase
        .from("institutions")
        .select("*")
        .eq("id", userProfile.institution_id)
        .maybeSingle();

      if (active) {
        setRole(userProfile.role || "");
        if (instData) {
          const record = instData as InstitutionFullProfile;
          setInstitution(record);
          setForm(record);
        }
        setLoading(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, [router]);

  function handleBack() {
    if (role === "student") router.push("/student-dashboard");
    else if (role === "teacher") router.push("/teacher-dashboard");
    else router.push("/");
  }

  async function handleSave() {
    if (!supabase || !institution) return;
    setSaving(true);
    setNotice("");

    const payload = {
      tagline: form.tagline?.trim() || null,
      established_year: form.established_year?.trim() || null,
      registration_no: form.registration_no?.trim() || null,
      principal_name: form.principal_name?.trim() || null,
      principal_message: form.principal_message?.trim() || null,
      about_history: form.about_history?.trim() || null,
      mission_vision: form.mission_vision?.trim() || null,
      rules_regulations: form.rules_regulations?.trim() || null,
      timings: form.timings?.trim() || null,
      address: form.address?.trim() || null,
      phone: form.phone?.trim() || null,
      email: form.email?.trim() || null,
      website: form.website?.trim() || null,
    };

    const { error } = await supabase
      .from("institutions")
      .update(payload)
      .eq("id", institution.id);

    if (error) {
      setNotice(`Error: ${error.message}`);
    } else {
      const updated = { ...institution, ...payload };
      setInstitution(updated);
      setEditing(false);
      setNotice("Institution profile & handbook updated successfully!");
    }

    setSaving(false);
  }

  const canEdit = role === "admin" || role === "platform_owner";

  if (loading) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#faf8f3",
        }}
      >
        <style dangerouslySetInnerHTML={{ __html: PAGE_CSS }} />
        <Loader2 className="zip-spin" size={36} color="#b99250" />
      </main>
    );
  }

  if (!institution) return null;

  return (
    <main className="zip-shell">
      <style dangerouslySetInnerHTML={{ __html: PAGE_CSS }} />

      <div className="zip-container">
        {/* TOP NAVIGATION BAR */}
        <div className="zip-topbar">
          <button type="button" className="zip-btn" onClick={handleBack}>
            <ArrowLeft size={16} />
            <span>Back to Dashboard</span>
          </button>

          {canEdit && (
            <div style={{ display: "flex", gap: 8 }}>
              {editing ? (
                <>
                  <button
                    type="button"
                    className="zip-btn"
                    onClick={() => {
                      setForm(institution);
                      setEditing(false);
                    }}
                  >
                    <X size={16} />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="button"
                    className="zip-btn gold"
                    disabled={saving}
                    onClick={() => void handleSave()}
                  >
                    <Save size={16} />
                    <span>{saving ? "Saving..." : "Save Profile"}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="zip-btn gold"
                  onClick={() => setEditing(true)}
                >
                  <Edit3 size={16} />
                  <span>Edit Institution Profile</span>
                </button>
              )}
            </div>
          )}
        </div>

        {notice && (
          <div
            style={{
              padding: "12px 16px",
              marginBottom: "18px",
              borderRadius: "12px",
              background: "#fdf8ee",
              border: "1px solid #dfc99f",
              color: "#6b4f26",
              fontSize: "13.5px",
              fontWeight: 700,
            }}
          >
            {notice}
          </div>
        )}

        {/* HERO HEADER WITH LOGO & KEY DETAILS */}
        <section className="zip-hero">
          <div className="zip-logo-box">
            {institution.logo_url ? (
              <img
                src={institution.logo_url}
                alt={`${institution.name} Logo`}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <GraduationCap size={48} />
            )}
          </div>

          <div style={{ flex: 1 }}>
            <span className="zip-pill">
              <Sparkles size={12} />
              INSTITUTION PROFILE &amp; HANDBOOK
            </span>
            <h1 className="zip-title">{institution.name}</h1>
            <p className="zip-tagline">
              {institution.tagline ||
                "Official Institutional Overview, History, Policies & Academic Standards"}
            </p>

            <div className="zip-meta-badges">
              {institution.established_year && (
                <span className="zip-meta-chip">
                  <Award size={14} />
                  Est. {institution.established_year}
                </span>
              )}
              {institution.registration_no && (
                <span className="zip-meta-chip">
                  <Building2 size={14} />
                  Reg #: {institution.registration_no}
                </span>
              )}
              {institution.principal_name && (
                <span className="zip-meta-chip">
                  <UserCheck size={14} />
                  Principal: {institution.principal_name}
                </span>
              )}
              {institution.timings && (
                <span className="zip-meta-chip">
                  <Clock size={14} />
                  {institution.timings}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* EDIT MODE FORM FOR ADMIN */}
        {editing ? (
          <section className="zip-card">
            <div className="zip-card-head">
              <div className="zip-icon-badge">
                <Edit3 size={20} />
              </div>
              <div>
                <h2>Edit Institution Details &amp; Handbook</h2>
                <p>
                  Fill in the details below so Students and Teachers can view
                  your complete institution profile.
                </p>
              </div>
            </div>

            <div className="zip-grid-2">
              <div className="zip-field">
                <label>Motto / Tagline</label>
                <input
                  className="zip-input"
                  value={form.tagline || ""}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  placeholder="e.g., Excellence in Education & Character Building"
                />
              </div>
              <div className="zip-field">
                <label>Established Year</label>
                <input
                  className="zip-input"
                  value={form.established_year || ""}
                  onChange={(e) =>
                    setForm({ ...form, established_year: e.target.value })
                  }
                  placeholder="e.g., 2005"
                />
              </div>
              <div className="zip-field">
                <label>Registration / Affiliation No.</label>
                <input
                  className="zip-input"
                  value={form.registration_no || ""}
                  onChange={(e) =>
                    setForm({ ...form, registration_no: e.target.value })
                  }
                  placeholder="e.g., BISE-12345"
                />
              </div>
              <div className="zip-field">
                <label>Principal / Director Name</label>
                <input
                  className="zip-input"
                  value={form.principal_name || ""}
                  onChange={(e) =>
                    setForm({ ...form, principal_name: e.target.value })
                  }
                  placeholder="e.g., Prof. Muhammad Tariq"
                />
              </div>
              <div className="zip-field">
                <label>Campus Timings</label>
                <input
                  className="zip-input"
                  value={form.timings || ""}
                  onChange={(e) => setForm({ ...form, timings: e.target.value })}
                  placeholder="e.g., Mon - Sat: 8:00 AM to 2:00 PM"
                />
              </div>
              <div className="zip-field">
                <label>Phone Number</label>
                <input
                  className="zip-input"
                  value={form.phone || ""}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="e.g., +92 300 1234567"
                />
              </div>
              <div className="zip-field">
                <label>Official Email</label>
                <input
                  className="zip-input"
                  value={form.email || ""}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="e.g., info@institution.edu.pk"
                />
              </div>
              <div className="zip-field">
                <label>Website</label>
                <input
                  className="zip-input"
                  value={form.website || ""}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                  placeholder="e.g., www.institution.edu.pk"
                />
              </div>
            </div>

            <div className="zip-field">
              <label>Campus Address</label>
              <input
                className="zip-input"
                value={form.address || ""}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Complete campus street address, city"
              />
            </div>

            <div className="zip-field">
              <label>Institution History &amp; Background</label>
              <textarea
                rows={4}
                className="zip-textarea"
                value={form.about_history || ""}
                onChange={(e) =>
                  setForm({ ...form, about_history: e.target.value })
                }
                placeholder="Write about the founding, journey, and achievements of your institution..."
              />
            </div>

            <div className="zip-field">
              <label>Mission &amp; Vision</label>
              <textarea
                rows={3}
                className="zip-textarea"
                value={form.mission_vision || ""}
                onChange={(e) =>
                  setForm({ ...form, mission_vision: e.target.value })
                }
                placeholder="Our mission and educational vision for students..."
              />
            </div>

            <div className="zip-field">
              <label>Principal&apos;s Message</label>
              <textarea
                rows={3}
                className="zip-textarea"
                value={form.principal_message || ""}
                onChange={(e) =>
                  setForm({ ...form, principal_message: e.target.value })
                }
                placeholder="A welcome message from the Principal to students and teachers..."
              />
            </div>

            <div className="zip-field">
              <label>Rules, Regulations &amp; Code of Conduct</label>
              <textarea
                rows={6}
                className="zip-textarea"
                value={form.rules_regulations || ""}
                onChange={(e) =>
                  setForm({ ...form, rules_regulations: e.target.value })
                }
                placeholder={"1. Punctuality and 85% minimum attendance is mandatory.\n2. Proper institution uniform must be worn daily.\n3. Mobile phones are strictly prohibited on campus..."}
              />
            </div>
          </section>
        ) : (
          <>
            {/* HISTORY & MISSION/VISION */}
            <div className="zip-grid-2">
              <section className="zip-card">
                <div className="zip-card-head">
                  <div className="zip-icon-badge">
                    <History size={20} />
                  </div>
                  <div>
                    <h2>History &amp; Overview</h2>
                    <p>Our institutional legacy and background</p>
                  </div>
                </div>
                <p className="zip-body-text">
                  {institution.about_history ||
                    "Institution history has not been added by the administration yet."}
                </p>
              </section>

              <section className="zip-card">
                <div className="zip-card-head">
                  <div className="zip-icon-badge">
                    <Target size={20} />
                  </div>
                  <div>
                    <h2>Mission &amp; Vision</h2>
                    <p>Our academic goals and core values</p>
                  </div>
                </div>
                <p className="zip-body-text">
                  {institution.mission_vision ||
                    "Dedicated to nurturing academic excellence, discipline, and leadership in every student."}
                </p>
              </section>
            </div>

            {/* PRINCIPAL MESSAGE */}
            {institution.principal_message && (
              <section className="zip-card">
                <div className="zip-card-head">
                  <div className="zip-icon-badge">
                    <UserCheck size={20} />
                  </div>
                  <div>
                    <h2>
                      Message from{" "}
                      {institution.principal_name || "the Principal"}
                    </h2>
                    <p>Leadership desk</p>
                  </div>
                </div>
                <p className="zip-body-text">{institution.principal_message}</p>
              </section>
            )}

            {/* RULES & REGULATIONS */}
            <section className="zip-card">
              <div className="zip-card-head">
                <div className="zip-icon-badge">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h2>Rules, Regulations &amp; Discipline Policy</h2>
                  <p>Mandatory guidelines for all students and faculty</p>
                </div>
              </div>
              <p className="zip-body-text">
                {institution.rules_regulations ||
                  "Standard institutional rules and discipline guidelines apply to all enrolled students and staff members."}
              </p>
            </section>

            {/* UNIFORM SAMPLE & DRESS CODE */}
            {(institution.uniform_image_url || institution.uniform_notes) && (
              <section className="zip-card">
                <div className="zip-card-head">
                  <div className="zip-icon-badge">
                    <Shirt size={20} />
                  </div>
                  <div>
                    <h2>Official Uniform &amp; Dress Code</h2>
                    <p>Approved campus attire</p>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "18px",
                    alignItems: "flex-start",
                  }}
                >
                  {institution.uniform_image_url && (
                    <a
                      href={institution.uniform_image_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <img
                        src={institution.uniform_image_url}
                        alt="Official Uniform Sample"
                        style={{
                          width: 150,
                          height: 180,
                          borderRadius: 14,
                          objectFit: "cover",
                          border: "1.5px solid #dfc99f",
                        }}
                      />
                    </a>
                  )}
                  <p className="zip-body-text" style={{ flex: 1, minWidth: 220 }}>
                    {institution.uniform_notes ||
                      "Students must wear the official uniform shown in the sample."}
                  </p>
                </div>
              </section>
            )}

            {/* CONTACT & CAMPUS INFO */}
            <section className="zip-card">
              <div className="zip-card-head">
                <div className="zip-icon-badge">
                  <BookOpen size={20} />
                </div>
                <div>
                  <h2>Campus Contact &amp; Timings</h2>
                  <p>Official communication and schedule details</p>
                </div>
              </div>

              <div className="zip-contact-grid">
                <div className="zip-contact-item">
                  <Clock size={18} color="#9b7435" />
                  <div>
                    <span>Campus Timings</span>
                    <strong>{institution.timings || "Not specified"}</strong>
                  </div>
                </div>
                <div className="zip-contact-item">
                  <Phone size={18} color="#9b7435" />
                  <div>
                    <span>Phone</span>
                    <strong>{institution.phone || "Not specified"}</strong>
                  </div>
                </div>
                <div className="zip-contact-item">
                  <Mail size={18} color="#9b7435" />
                  <div>
                    <span>Email</span>
                    <strong>{institution.email || "Not specified"}</strong>
                  </div>
                </div>
                <div className="zip-contact-item">
                  <Globe size={18} color="#9b7435" />
                  <div>
                    <span>Website</span>
                    <strong>{institution.website || "Not specified"}</strong>
                  </div>
                </div>
                <div
                  className="zip-contact-item"
                  style={{ gridColumn: "1 / -1" }}
                >
                  <MapPin size={18} color="#9b7435" />
                  <div>
                    <span>Campus Address</span>
                    <strong>{institution.address || "Not specified"}</strong>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
