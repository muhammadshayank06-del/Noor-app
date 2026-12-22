"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { clearZamoraLogoCache } from "./ZamoraLogo";
import {
  Code2,
  Phone,
  Mail,
  MessageCircle,
  Save,
  Megaphone,
  CheckCircle2,
  Loader2,
  Upload,
  RotateCcw,
} from "lucide-react";

const DEFAULT_LOGO_URL = "/IMG_20261221_082200.jpg";

type PlatformDevSettings = {
  logo_url: string;
  dev_badge: string;
  dev_title: string;
  dev_name: string;
  dev_tagline: string;
  dev_phone: string;
  dev_whatsapp: string;
  dev_email: string;
};

const INITIAL_SETTINGS: PlatformDevSettings = {
  logo_url: DEFAULT_LOGO_URL,
  dev_badge: "Sponsors & Advertisements",
  dev_title: "Developer & Sponsorship Desk",
  dev_name: "ZAMORA ERP Developer",
  dev_tagline:
    "For brand sponsorships, campus advertisements, or custom institution software development, reach out directly:",
  dev_phone: "+92 300 0000000",
  dev_whatsapp: "923000000000",
  dev_email: "developer@zamora.edu.pk",
};

export default function OwnerDeveloperSettingsCard() {
  const [form, setForm] = useState<PlatformDevSettings>(INITIAL_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      if (!supabase) return;
      const { data } = await supabase
        .from("platform_settings")
        .select(
          "logo_url, dev_badge, dev_title, dev_name, dev_tagline, dev_phone, dev_whatsapp, dev_email"
        )
        .eq("id", "default")
        .maybeSingle();

      if (active) {
        if (data) {
          setForm({
            logo_url: data.logo_url || DEFAULT_LOGO_URL,
            dev_badge: data.dev_badge || INITIAL_SETTINGS.dev_badge,
            dev_title: data.dev_title || INITIAL_SETTINGS.dev_title,
            dev_name: data.dev_name || INITIAL_SETTINGS.dev_name,
            dev_tagline: data.dev_tagline || INITIAL_SETTINGS.dev_tagline,
            dev_phone: data.dev_phone || "",
            dev_whatsapp: data.dev_whatsapp || "",
            dev_email: data.dev_email || "",
          });
        }
        setLoading(false);
      }
    }

    void loadSettings();
    return () => {
      active = false;
    };
  }, []);

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;

    if (!file.type.startsWith("image/")) {
      setStatusMsg({ type: "err", text: "Please select a valid image file." });
      return;
    }

    setUploadingLogo(true);
    setStatusMsg(null);

    try {
      const ext = file.name.split(".").pop() || "jpg";
      const filePath = `zamora-logo-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("platform-assets")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      const { data: publicData } = supabase.storage
        .from("platform-assets")
        .getPublicUrl(filePath);

      const newLogoUrl = publicData.publicUrl;

      const { error: saveError } = await supabase
        .from("platform_settings")
        .upsert(
          {
            id: "default",
            logo_url: newLogoUrl,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

      if (saveError) {
        throw new Error(saveError.message);
      }

      setForm((prev) => ({ ...prev, logo_url: newLogoUrl }));
      clearZamoraLogoCache(newLogoUrl);
      setStatusMsg({
        type: "ok",
        text: "ZAMORA Logo updated! It is now live on the Login Page and everywhere in the app.",
      });
    } catch (err: unknown) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Logo upload failed.",
      });
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  }

  async function handleResetDefaultLogo() {
    if (!supabase) return;
    setUploadingLogo(true);
    setStatusMsg(null);

    const { error } = await supabase.from("platform_settings").upsert(
      {
        id: "default",
        logo_url: DEFAULT_LOGO_URL,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    if (error) {
      setStatusMsg({ type: "err", text: error.message });
    } else {
      setForm((prev) => ({ ...prev, logo_url: DEFAULT_LOGO_URL }));
      clearZamoraLogoCache(DEFAULT_LOGO_URL);
      setStatusMsg({
        type: "ok",
        text: "Restored original ZAMORA logo across the Login Page and app.",
      });
    }
    setUploadingLogo(false);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;

    setSaving(true);
    setStatusMsg(null);

    const cleanWhatsapp = form.dev_whatsapp.replace(/[^0-9]/g, "");

    const { error } = await supabase.from("platform_settings").upsert(
      {
        id: "default",
        logo_url: form.logo_url.trim() || DEFAULT_LOGO_URL,
        dev_badge: form.dev_badge.trim() || INITIAL_SETTINGS.dev_badge,
        dev_title: form.dev_title.trim() || INITIAL_SETTINGS.dev_title,
        dev_name: form.dev_name.trim() || INITIAL_SETTINGS.dev_name,
        dev_tagline: form.dev_tagline.trim() || INITIAL_SETTINGS.dev_tagline,
        dev_phone: form.dev_phone.trim(),
        dev_whatsapp: cleanWhatsapp,
        dev_email: form.dev_email.trim(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    if (error) {
      setStatusMsg({ type: "err", text: error.message });
    } else {
      setForm((prev) => ({ ...prev, dev_whatsapp: cleanWhatsapp }));
      clearZamoraLogoCache(form.logo_url.trim() || DEFAULT_LOGO_URL);
      setStatusMsg({
        type: "ok",
        text: "Logo & Developer Contact saved! Live on the Login Page and across the app.",
      });
    }

    setSaving(false);
  }

  return (
    <section
      style={{
        padding: "22px",
        marginBottom: "22px",
        borderRadius: "18px",
        border: "1px solid #d7e0f5",
        background: "linear-gradient(145deg, #ffffff 0%, #f6f8fe 100%)",
        boxShadow: "0 8px 24px rgba(19, 32, 71, 0.06)",
        fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          marginBottom: "16px",
        }}
      >
        <div
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "13px",
            background: "linear-gradient(135deg, #132047 0%, #243b7d 100%)",
            color: "#ffffff",
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
          }}
        >
          <Megaphone size={20} />
        </div>
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: "17px",
              fontWeight: 800,
              color: "#141f3d",
            }}
          >
            Platform Branding (Logo) &amp; Login Page Developer Contact
          </h2>
          <p
            style={{
              margin: "3px 0 0",
              fontSize: "12.5px",
              color: "#69738c",
            }}
          >
            Only Owner can edit. Updating the ZAMORA logo or contact info here
            updates the main Login Page and everywhere in the app automatically.
          </p>
        </div>
      </div>

      {statusMsg && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "11px 14px",
            marginBottom: "16px",
            borderRadius: "12px",
            background: statusMsg.type === "ok" ? "#e6f8f4" : "#fff1f3",
            border:
              statusMsg.type === "ok"
                ? "1px solid #bcebe1"
                : "1px solid #fecdd6",
            color: statusMsg.type === "ok" ? "#0b5e4f" : "#be123c",
            fontSize: "13px",
            fontWeight: 700,
          }}
        >
          {statusMsg.type === "ok" && <CheckCircle2 size={16} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {loading ? (
        <div style={{ padding: "20px", textAlign: "center", color: "#69738c" }}>
          <Loader2 size={22} className="animate-spin" />
        </div>
      ) : (
        <form onSubmit={handleSave}>
          {/* GLOBAL ZAMORA LOGO UPDATER */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "14px",
              padding: "14px 16px",
              marginBottom: "18px",
              borderRadius: "14px",
              background: "#ffffff",
              border: "1px solid #dce3f5",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 16,
                  overflow: "hidden",
                  border: "2px solid #dfc99f",
                  background: "#fffdf7",
                  flexShrink: 0,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.logo_url || DEFAULT_LOGO_URL}
                  alt="Current ZAMORA Logo"
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>
              <div>
                <div
                  style={{
                    fontSize: "13.5px",
                    fontWeight: 800,
                    color: "#141f3d",
                  }}
                >
                  Global ZAMORA Logo (Login Page &amp; App-Wide)
                </div>
                <div
                  style={{
                    fontSize: "12px",
                    color: "#69738c",
                    marginTop: "2px",
                  }}
                >
                  Upload a square PNG/JPG crest to replace the logo across all
                  pages at once.
                </div>
              </div>
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 14px",
                  borderRadius: "10px",
                  background:
                    "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
                  color: "#ffffff",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  cursor: uploadingLogo ? "not-allowed" : "pointer",
                }}
              >
                <Upload size={14} />
                <span>
                  {uploadingLogo ? "Uploading..." : "Upload New Logo"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingLogo}
                  onChange={handleLogoFileChange}
                  style={{ display: "none" }}
                />
              </label>

              {form.logo_url !== DEFAULT_LOGO_URL && (
                <button
                  type="button"
                  disabled={uploadingLogo}
                  onClick={handleResetDefaultLogo}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "9px 12px",
                    borderRadius: "10px",
                    border: "1px solid #d5dceb",
                    background: "#f8f9fc",
                    color: "#3d496b",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <RotateCcw size={13} />
                  <span>Reset Default</span>
                </button>
              )}
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "14px",
              marginBottom: "14px",
            }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#2b3654",
                  marginBottom: "5px",
                }}
              >
                Developer / Studio Name
              </label>
              <div style={{ position: "relative" }}>
                <Code2
                  size={15}
                  color="#6b7794"
                  style={{ position: "absolute", left: 12, top: 12 }}
                />
                <input
                  type="text"
                  value={form.dev_name}
                  onChange={(e) =>
                    setForm({ ...form, dev_name: e.target.value })
                  }
                  placeholder="ZAMORA ERP Developer"
                  style={{
                    width: "100%",
                    padding: "10px 12px 10px 36px",
                    borderRadius: "11px",
                    border: "1px solid #d5dceb",
                    background: "#ffffff",
                    fontSize: "13.5px",
                    color: "#141f3d",
                  }}
                />
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#2b3654",
                  marginBottom: "5px",
                }}
              >
                Direct Phone Number
              </label>
              <div style={{ position: "relative" }}>
                <Phone
                  size={15}
                  color="#6b7794"
                  style={{ position: "absolute", left: 12, top: 12 }}
                />
                <input
                  type="text"
                  value={form.dev_phone}
                  onChange={(e) =>
                    setForm({ ...form, dev_phone: e.target.value })
                  }
                  placeholder="+92 300 1234567"
                  style={{
                    width: "100%",
                    padding: "10px 12px 10px 36px",
                    borderRadius: "11px",
                    border: "1px solid #d5dceb",
                    background: "#ffffff",
                    fontSize: "13.5px",
                    color: "#141f3d",
                  }}
                />
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#2b3654",
                  marginBottom: "5px",
                }}
              >
                WhatsApp Number (with country code, no +)
              </label>
              <div style={{ position: "relative" }}>
                <MessageCircle
                  size={15}
                  color="#12b89a"
                  style={{ position: "absolute", left: 12, top: 12 }}
                />
                <input
                  type="text"
                  value={form.dev_whatsapp}
                  onChange={(e) =>
                    setForm({ ...form, dev_whatsapp: e.target.value })
                  }
                  placeholder="923001234567"
                  style={{
                    width: "100%",
                    padding: "10px 12px 10px 36px",
                    borderRadius: "11px",
                    border: "1px solid #d5dceb",
                    background: "#ffffff",
                    fontSize: "13.5px",
                    color: "#141f3d",
                  }}
                />
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#2b3654",
                  marginBottom: "5px",
                }}
              >
                Official Contact Email
              </label>
              <div style={{ position: "relative" }}>
                <Mail
                  size={15}
                  color="#6b7794"
                  style={{ position: "absolute", left: 12, top: 12 }}
                />
                <input
                  type="email"
                  value={form.dev_email}
                  onChange={(e) =>
                    setForm({ ...form, dev_email: e.target.value })
                  }
                  placeholder="developer@zamora.edu.pk"
                  style={{
                    width: "100%",
                    padding: "10px 12px 10px 36px",
                    borderRadius: "11px",
                    border: "1px solid #d5dceb",
                    background: "#ffffff",
                    fontSize: "13.5px",
                    color: "#141f3d",
                  }}
                />
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#2b3654",
                  marginBottom: "5px",
                }}
              >
                Popup Heading
              </label>
              <input
                type="text"
                value={form.dev_title}
                onChange={(e) =>
                  setForm({ ...form, dev_title: e.target.value })
                }
                placeholder="Developer & Sponsorship Desk"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "11px",
                  border: "1px solid #d5dceb",
                  background: "#ffffff",
                  fontSize: "13.5px",
                  color: "#141f3d",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#2b3654",
                  marginBottom: "5px",
                }}
              >
                Top Badge Text
              </label>
              <input
                type="text"
                value={form.dev_badge}
                onChange={(e) =>
                  setForm({ ...form, dev_badge: e.target.value })
                }
                placeholder="Sponsors & Advertisements"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "11px",
                  border: "1px solid #d5dceb",
                  background: "#ffffff",
                  fontSize: "13.5px",
                  color: "#141f3d",
                }}
              />
            </div>
          </div>

          <div style={{ marginBottom: "14px" }}>
            <label
              style={{
                display: "block",
                fontSize: "12px",
                fontWeight: 700,
                color: "#2b3654",
                marginBottom: "5px",
              }}
            >
              Description Message for Sponsors &amp; Visitors
            </label>
            <textarea
              rows={2}
              value={form.dev_tagline}
              onChange={(e) =>
                setForm({ ...form, dev_tagline: e.target.value })
              }
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "11px",
                border: "1px solid #d5dceb",
                background: "#ffffff",
                fontFamily: "inherit",
                fontSize: "13.5px",
                color: "#141f3d",
              }}
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "11px 18px",
              borderRadius: "12px",
              border: 0,
              background: "linear-gradient(135deg, #132047 0%, #2a438c 100%)",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 800,
              cursor: saving ? "not-allowed" : "pointer",
              boxShadow: "0 6px 16px rgba(19, 32, 71, 0.22)",
            }}
          >
            <Save size={16} />
            <span>
              {saving ? "Saving Settings..." : "Save Logo & Contact Info"}
            </span>
          </button>
        </form>
      )}
    </section>
  );
}
