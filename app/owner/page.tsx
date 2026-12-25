"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Copy,
  KeyRound,
  LogOut,
  Megaphone,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import ZamoraLogo from "../components/ZamoraLogo";
import OwnerInstitutionStatsCard from "../components/OwnerInstitutionStatsCard";
import OwnerDeveloperSettingsCard from "../components/OwnerDeveloperSettingsCard";

type Institution = {
  id: string;
  name: string;
  code: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  admin_username: string | null;
  admin_code: string | null;
  status: string;
  created_at?: string | null;
};

type StudentStats = {
  active_students: number;
  inactive_students: number;
  total_students: number;
};

export default function PlatformOwnerInstitutionsPage() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [studentStats, setStudentStats] = useState<Record<string, StudentStats>>({});

  // New Institution + Admin Form
  const [instName, setInstName] = useState("");
  const [instCode, setInstCode] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [adminFullName, setAdminFullName] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminCode, setAdminCode] = useState("");

  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function verifyPlatformOwner() {
    if (!supabase) {
      setNotice({ type: "err", text: "Supabase is not configured." });
      setLoading(false);
      return false;
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, institution_id")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      profile.role !== "platform_owner" ||
      profile.institution_id !== null
    ) {
      router.replace("/");
      return false;
    }

    return true;
  }

  async function loadInstitutions() {
    if (!supabase) return;
    setLoading(true);

    // Strictly query only the institutions table — zero access to internal student/class/fee records
    const instRes = await supabase
      .from("institutions")
      .select("id, name, code, city, phone, email, admin_username, admin_code, status, created_at")
      .order("created_at", { ascending: false });

    if (instRes.error) {
      setNotice({ type: "err", text: instRes.error.message });
    } else {
      const normalized = ((instRes.data || []) as Record<string, unknown>[]).map((row) => ({
        id: String(row.id ?? ""),
        name: String(row.name ?? "Unnamed Institution"),
        code: row.code != null ? String(row.code) : null,
        city: row.city != null ? String(row.city) : null,
        phone: row.phone != null ? String(row.phone) : null,
        email: row.email != null ? String(row.email) : null,
        admin_username: row.admin_username != null ? String(row.admin_username) : null,
        admin_code: row.admin_code != null ? String(row.admin_code) : null,
        status: row.status != null ? String(row.status) : "active",
        created_at: row.created_at != null ? String(row.created_at) : null,
      }));
      setInstitutions(normalized);
    }

    // Load Active / Inactive student counts securely via RPC (counts only, no private student data)
    const statsRes = await supabase.rpc("get_institution_student_counts");
    if (statsRes.error) {
      const msg = `Student stats RPC error: ${statsRes.error.message}`;
      setNotice({ type: "err", text: msg });
      window.alert(msg);
    } else if (statsRes.data) {
      const map: Record<string, StudentStats> = {};
      for (const row of statsRes.data as Record<string, unknown>[]) {
        const instId = String(row.institution_id ?? "");
        if (instId) {
          map[instId] = {
            active_students: Number(row.active_students ?? 0),
            inactive_students: Number(row.inactive_students ?? 0),
            total_students: Number(row.total_students ?? 0),
          };
        }
      }
      setStudentStats(map);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const ok = await verifyPlatformOwner();
      if (!active) return;
      if (ok) {
        setAuthorized(true);
        await loadInstitutions();
      }
    }
    void init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      if (supabase) {
        await supabase.auth.signOut();
      }
    } finally {
      router.replace("/login");
    }
  }

  function generateCodes() {
    const num = String(institutions.length + 1).padStart(2, "0");
    const slug = instName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 10);
    const code = `INST-${new Date().getFullYear()}-${num}`;
    const user = slug ? `${slug}_admin` : `admin_${num}`;
    const randomPass = `Zamora#${Math.floor(1000 + Math.random() * 9000)}`;

    setInstCode(code);
    setAdminUsername(user);
    setAdminCode(randomPass);
  }

  async function handleCreateInstitution(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || saving) return;

    const cleanName = instName.trim();
    const cleanCode = instCode.trim().toUpperCase();
    const cleanAdminUser = adminUsername.trim().toLowerCase();
    const cleanAdminCode = adminCode.trim();

    if (!cleanName || !cleanCode) {
      setNotice({ type: "err", text: "Institution Name and Institution Code are required." });
      return;
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(cleanAdminUser)) {
      setNotice({
        type: "err",
        text: "Admin Username must be 3–30 characters (letters, numbers, dots, underscores, or hyphens).",
      });
      return;
    }

    if (cleanAdminCode.length < 8) {
      setNotice({
        type: "err",
        text: "Admin Code / Password must be at least 8 characters.",
      });
      return;
    }

    setSaving(true);
    setNotice(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Your platform owner session expired. Please log in again.");
      }

      const { data: newInst, error: instError } = await supabase
        .from("institutions")
        .insert({
          name: cleanName,
          code: cleanCode,
          city: city.trim() || null,
          phone: phone.trim() || null,
          email: email.trim() || null,
          admin_username: cleanAdminUser,
          admin_code: cleanAdminCode,
          status: "active",
        })
        .select("id")
        .single();

      if (instError || !newInst) {
        throw new Error(instError?.message || "Failed to create institution.");
      }

      const response = await fetch("/api/login-accounts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          institution_id: newInst.id,
          full_name: adminFullName.trim() || `${cleanName} Admin`,
          username: cleanAdminUser,
          password: cleanAdminCode,
          account_type: "admin",
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        await supabase.from("institutions").delete().eq("id", newInst.id);
        throw new Error(
          result.error || "Failed to create Admin login account for this institution."
        );
      }

      setNotice({
        type: "ok",
        text: `Institution "${cleanName}" created! Admin Username: ${cleanAdminUser} | Admin Code: ${cleanAdminCode}`,
      });

      setInstName("");
      setInstCode("");
      setCity("");
      setPhone("");
      setEmail("");
      setAdminFullName("");
      setAdminUsername("");
      setAdminCode("");

      await loadInstitutions();
    } catch (err: unknown) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Unable to add institution.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function toggleInstitutionStatus(inst: Institution) {
    if (!supabase) return;
    const nextStatus = inst.status === "active" ? "suspended" : "active";
    const { error } = await supabase
      .from("institutions")
      .update({ status: nextStatus })
      .eq("id", inst.id);

    if (error) {
      setNotice({ type: "err", text: error.message });
    } else {
      setNotice({
        type: "ok",
        text: `Institution "${inst.name}" is now ${nextStatus.toUpperCase()}.`,
      });
      await loadInstitutions();
    }
  }

  async function deleteInstitution(inst: Institution) {
    if (!supabase) return;

    if (inst.status === "active") {
      const msg = `Suspend "${inst.name}" first before deleting to prevent accidental removal of an active campus.`;
      setNotice({ type: "err", text: msg });
      window.alert(msg);
      return;
    }

    const confirmed = window.confirm(
      `Delete suspended institution "${inst.name}" (${inst.code || ""})? This action cannot be undone.`
    );
    if (!confirmed) return;

    setNotice(null);

    const { data, error } = await supabase
      .from("institutions")
      .delete()
      .eq("id", inst.id)
      .select("id"); // Forces Supabase to confirm a row was actually deleted

    if (error) {
      const msg = `Delete failed: ${error.message}`;
      setNotice({ type: "err", text: msg });
      window.alert(msg);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (!data || data.length === 0) {
      const msg = `Could not delete "${inst.name}". Permission blocked (RLS DELETE policy on "institutions" table is blocking this user).`;
      setNotice({ type: "err", text: msg });
      window.alert(msg);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setInstitutions((prev) => prev.filter((item) => item.id !== inst.id));
    setNotice({ type: "ok", text: `Deleted institution "${inst.name}".` });
    await loadInstitutions();
  }

  function copyCredentials(inst: Institution) {
    const text = `Institution: ${inst.name}\nCode: ${inst.code || "—"}\nAdmin Username: ${inst.admin_username || "—"}\nAdmin Code / Password: ${inst.admin_code || "—"}`;
    navigator.clipboard?.writeText(text);
    setNotice({
      type: "ok",
      text: `Copied Admin Login Credentials for "${inst.name}" to clipboard!`,
    });
  }

  if (!authorized) {
    return (
      <div style={{ padding: 40, background: "#faf8f3", minHeight: "100vh", color: "#5c4d3c" }}>
        Verifying Platform Owner access...
      </div>
    );
  }

  const activeCount = institutions.filter((i) => i.status === "active").length;
  const suspendedCount = institutions.filter((i) => i.status !== "active").length;
  const codesIssuedCount = institutions.filter((i) => Boolean(i.admin_code)).length;

  return (
    <div style={pageShell}>
      <div style={containerStyle}>
        {/* PLATFORM OWNER HERO */}
        <header style={headerCard}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14, flex: "1 1 300px" }}>
              <div style={crestWrap}>
                <ZamoraLogo size={54} alt="ZAMORA Crest" />
              </div>
              <div>
                <div style={eyebrowBadge}>
                  <ShieldCheck size={14} /> ZAMORA PLATFORM OWNER CONSOLE
                </div>
                <h1 style={titleStyle}>Institutions &amp; Admin Codes</h1>
                <p style={subtitleStyle}>
                  Register new schools &amp; colleges, issue each institution its unique{" "}
                  <strong>Admin Username &amp; Admin Code</strong>, and manage campus access status.
                  Internal school records remain strictly private to each institution.
                </p>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <a href="#developer-contact-settings" style={goldOutlineBtn}>
                <Megaphone size={15} /> Developer Contact
              </a>
              <Link href="/users" style={backBtn}>
                <Users size={15} /> Admin Accounts
              </Link>
              <Link href="/settings" style={backBtn}>
                <Settings size={15} /> Settings
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                style={logoutBtn}
              >
                <LogOut size={15} /> {signingOut ? "Signing out..." : "Sign Out"}
              </button>
            </div>
          </div>

          <div style={kpiGrid}>
            <div style={kpiBox}>
              <span style={kpiLabel}>Total Institutions</span>
              <strong style={kpiValue}>{loading ? "—" : institutions.length}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Active Campuses</span>
              <strong style={{ ...kpiValue, color: "#1e5b3f" }}>
                {loading ? "—" : activeCount}
              </strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Suspended Campuses</span>
              <strong style={{ ...kpiValue, color: "#992626" }}>
                {loading ? "—" : suspendedCount}
              </strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Admin Codes Issued</span>
              <strong style={{ ...kpiValue, color: "#8f6922" }}>
                {loading ? "—" : codesIssuedCount}
              </strong>
            </div>
          </div>
        </header>

        {notice && (
          <div
            role="status"
            style={{
              ...noticeBanner,
              background: notice.type === "ok" ? "#f4fbf7" : "#fff5f5",
              borderColor: notice.type === "ok" ? "#b7dec8" : "#f1c2c2",
              color: notice.type === "ok" ? "#1e5b3f" : "#992626",
            }}
          >
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1 }}>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              style={{ border: 0, background: "transparent", color: "inherit", fontWeight: 700, fontSize: 18, cursor: "pointer" }}
            >
              ×
            </button>
          </div>
        )}

        {/* TOTAL & PER-INSTITUTION STUDENTS / TEACHERS / INSTITUTIONS OVERVIEW */}
        <OwnerInstitutionStatsCard />

        {/* LOGIN PAGE — DEVELOPER & SPONSORSHIP CONTACT SETTINGS (OWNER ONLY) */}
        <div id="developer-contact-settings">
          <OwnerDeveloperSettingsCard />
        </div>

        {/* REGISTER NEW INSTITUTION + ADMIN CODE FORM */}
        <section style={cardStyle}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <div>
              <h2 style={sectionHeading}>
                <Building2 size={20} color="#b68d40" />
                <span>Add New Institution &amp; Issue Admin Code</span>
              </h2>
              <p style={mutedText}>
                Create an isolated institution workspace and generate the Admin Username &amp; Admin Code that the school principal/admin will use to manage their own campus.
              </p>
            </div>
            <button type="button" onClick={generateCodes} style={goldOutlineBtn}>
              <Sparkles size={15} /> Auto-Generate Codes
            </button>
          </div>

          <form onSubmit={handleCreateInstitution}>
            <div style={formGrid}>
              <label style={labelStyle}>
                Institution / School Name *
                <input
                  required
                  value={instName}
                  onChange={(e) => setInstName(e.target.value)}
                  placeholder="e.g., ZAMORA Model High School"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Institution Code *
                <input
                  required
                  value={instCode}
                  onChange={(e) => setInstCode(e.target.value)}
                  placeholder="e.g., INST-2026-01"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                City / Campus Location
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g., Timergara, Dir Lower"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Official Phone
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g., 0300-1234567"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Official Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="principal@school.edu.pk"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Institution Admin Full Name
                <input
                  value={adminFullName}
                  onChange={(e) => setAdminFullName(e.target.value)}
                  placeholder="e.g., Principal Ahmad Khan"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Admin Login Username *
                <input
                  required
                  minLength={3}
                  maxLength={30}
                  pattern="[a-zA-Z0-9._-]+"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="e.g., zamora_admin01"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Admin Access Code / Password *
                <input
                  required
                  minLength={8}
                  value={adminCode}
                  onChange={(e) => setAdminCode(e.target.value)}
                  placeholder="Minimum 8 characters"
                  style={inputStyle}
                />
              </label>
            </div>

            <div style={{ marginTop: 16 }}>
              <button type="submit" disabled={saving} style={goldPrimaryBtn}>
                <Plus size={16} />
                {saving ? "Provisioning Institution..." : "Create Institution & Admin Account"}
              </button>
            </div>
          </form>
        </section>

        {/* REGISTERED INSTITUTIONS DIRECTORY */}
        <section style={cardStyle}>
          <div style={{ marginBottom: 14 }}>
            <h2 style={sectionHeading}>
              <KeyRound size={20} color="#b68d40" />
              <span>Registered Institutions ({institutions.length})</span>
            </h2>
            <p style={mutedText}>
              Each institution below operates in a strictly isolated tenant workspace with its own Admin, Teachers, Classes, and Students.
            </p>
          </div>

          {loading ? (
            <p style={mutedText}>Loading institutions...</p>
          ) : institutions.length === 0 ? (
            <p style={mutedText}>
              No institutions added yet. Use the form above to register your first institution and issue its Admin Code.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr style={{ background: "#f7f2e7" }}>
                    <th style={thStyle}>Code</th>
                    <th style={thStyle}>Institution Name</th>
                    <th style={thStyle}>City / Contact</th>
                    <th style={thStyle}>Students</th>
                    <th style={thStyle}>Admin Username &amp; Code</th>
                    <th style={thStyle}>Registered</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Owner Controls</th>
                  </tr>
                </thead>
                <tbody>
                  {institutions.map((inst) => {
                    const st = studentStats[inst.id] || {
                      active_students: 0,
                      inactive_students: 0,
                      total_students: 0,
                    };
                    return (
                      <tr key={inst.id}>
                        <td style={tdStyle}>
                          <span style={codePill}>{inst.code || "—"}</span>
                        </td>
                        <td style={tdStyle}>
                          <strong>{inst.name}</strong>
                        </td>
                        <td style={tdStyle}>
                          <div>{inst.city || "—"}</div>
                          {inst.phone && (
                            <div style={{ fontSize: 12, color: "#7a6850" }}>{inst.phone}</div>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                            <span style={statusActive}>Active: {st.active_students}</span>
                            <span style={statusSuspended}>Inactive: {st.inactive_students}</span>
                          </div>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700, color: "#1e5b3f" }}>
                            <KeyRound size={12} style={{ marginRight: 4, verticalAlign: "middle" }} />
                            {inst.admin_username || "—"}
                          </div>
                          <div style={{ fontSize: 12, fontFamily: "monospace", color: "#735318" }}>
                            Code: {inst.admin_code || "—"}
                          </div>
                        </td>
                        <td style={tdStyle}>
                          <span style={{ fontSize: 12.5, color: "#6d5c46" }}>
                            {inst.created_at
                              ? new Date(inst.created_at).toLocaleDateString("en-PK", {
                                  dateStyle: "medium",
                                })
                              : "—"}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <span style={inst.status === "active" ? statusActive : statusSuspended}>
                            {inst.status.toUpperCase()}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              onClick={() => copyCredentials(inst)}
                              style={iconActionBtn}
                              title="Copy Admin Credentials"
                            >
                              <Copy size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleInstitutionStatus(inst)}
                              style={goldOutlineBtnSmall}
                            >
                              {inst.status === "active" ? "Suspend" : "Activate"}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteInstitution(inst)}
                              style={iconDeleteBtn}
                              title="Delete Suspended Institution"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const pageShell: React.CSSProperties = {
  minHeight: "100vh",
  background: "linear-gradient(180deg, #faf8f3 0%, #f3ede0 100%)",
  color: "#2b2115",
  padding: "20px 14px 56px",
  fontFamily: "system-ui, -apple-system, sans-serif",
};

const containerStyle: React.CSSProperties = {
  maxWidth: 1200,
  margin: "0 auto",
  display: "grid",
  gap: 18,
};

const headerCard: React.CSSProperties = {
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: "22px 18px",
  boxShadow: "0 10px 30px rgba(84, 63, 30, 0.06)",
};

const crestWrap: React.CSSProperties = {
  width: 54,
  height: 54,
  flexShrink: 0,
  borderRadius: 14,
  overflow: "hidden",
  border: "1px solid #dfc99f",
  background: "#fffdf7",
};

const eyebrowBadge: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "5px 11px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#8f6922",
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 0.8,
  marginBottom: 8,
};

const titleStyle: React.CSSProperties = {
  margin: "0 0 6px",
  fontSize: 26,
  fontWeight: 800,
  color: "#2b2115",
};

const subtitleStyle: React.CSSProperties = {
  margin: 0,
  color: "#6d5c46",
  fontSize: 14,
  lineHeight: 1.5,
};

const kpiGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
  gap: 12,
  marginTop: 18,
};

const kpiBox: React.CSSProperties = {
  background: "#faf6ed",
  border: "1px solid #eadec6",
  borderRadius: 12,
  padding: "12px 14px",
};

const kpiLabel: React.CSSProperties = {
  display: "block",
  fontSize: 12,
  color: "#7a6850",
  fontWeight: 600,
};

const kpiValue: React.CSSProperties = {
  fontSize: 22,
  fontWeight: 800,
  color: "#2b2115",
};

const cardStyle: React.CSSProperties = {
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: "20px 18px",
  boxShadow: "0 8px 24px rgba(84, 63, 30, 0.05)",
};

const sectionHeading: React.CSSProperties = {
  margin: "0 0 6px",
  fontSize: 18,
  fontWeight: 700,
  display: "flex",
  alignItems: "center",
  gap: 8,
};

const mutedText: React.CSSProperties = {
  margin: 0,
  fontSize: 13.5,
  color: "#6d5c46",
};

const formGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
  gap: 12,
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 12,
  fontWeight: 600,
  color: "#4a3b28",
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "9px 11px",
  marginTop: 5,
  border: "1px solid #dccfb8",
  borderRadius: 10,
  background: "#ffffff",
  color: "#2b2115",
  fontSize: 13.5,
  boxSizing: "border-box",
};

const goldPrimaryBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  padding: "10px 16px",
  borderRadius: 10,
  border: "1px solid #9f782d",
  background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
  color: "#ffffff",
  fontWeight: 700,
  fontSize: 13.5,
  cursor: "pointer",
};

const goldOutlineBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "9px 13px",
  borderRadius: 10,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
};

const goldOutlineBtnSmall: React.CSSProperties = {
  padding: "5px 10px",
  borderRadius: 8,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 12,
  cursor: "pointer",
};

const backBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "9px 13px",
  borderRadius: 10,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  fontWeight: 600,
  fontSize: 13,
  textDecoration: "none",
};

const logoutBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "9px 14px",
  borderRadius: 10,
  border: "1px solid #f0caca",
  background: "#fff4f4",
  color: "#a82828",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
};

const noticeBanner: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "13px 14px",
  borderRadius: 12,
  border: "1px solid",
  fontSize: 13.5,
  fontWeight: 600,
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  minWidth: 880,
};

const thStyle: React.CSSProperties = {
  padding: "11px 10px",
  textAlign: "left",
  fontSize: 12,
  fontWeight: 700,
  color: "#5c4d3c",
  borderBottom: "1px solid #e4d7be",
};

const tdStyle: React.CSSProperties = {
  padding: "11px 10px",
  fontSize: 13,
  borderBottom: "1px solid #f0e8d8",
};

const codePill: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 9px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#735318",
  fontWeight: 700,
  fontSize: 12,
};

const statusActive: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 10px",
  borderRadius: 999,
  background: "#e7f6ee",
  border: "1px solid #b7dec8",
  color: "#1e5b3f",
  fontSize: 11.5,
  fontWeight: 700,
};

const statusSuspended: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 10px",
  borderRadius: 999,
  background: "#fff4f4",
  border: "1px solid #f0caca",
  color: "#a82828",
  fontSize: 11.5,
  fontWeight: 700,
};

const iconActionBtn: React.CSSProperties = {
  padding: "6px 8px",
  borderRadius: 8,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const iconDeleteBtn: React.CSSProperties = {
  padding: "6px 8px",
  borderRadius: 8,
  border: "1px solid #f0caca",
  background: "#fff4f4",
  color: "#a82828",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};
