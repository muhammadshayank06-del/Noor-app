"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

export type InstitutionBranding = {
  id: string;
  name: string;
  logo_url: string | null;
  uniform_image_url: string | null;
  uniform_notes: string | null;
};

type Props = {
  institutionId: string;
  editable?: boolean;
  onUpdated?: (updated: InstitutionBranding) => void;
};

export default function InstitutionBrandingCard({
  institutionId,
  editable = false,
  onUpdated,
}: Props) {
  const [branding, setBranding] = useState<InstitutionBranding | null>(null);
  const [uniformNotes, setUniformNotes] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingUniform, setUploadingUniform] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadBranding() {
      if (!supabase || !institutionId) return;

      const { data, error } = await supabase
        .from("institutions")
        .select("id, name, logo_url, uniform_image_url, uniform_notes")
        .eq("id", institutionId)
        .maybeSingle();

      if (!active) return;

      if (!error && data) {
        const record = data as InstitutionBranding;
        setBranding(record);
        setUniformNotes(record.uniform_notes || "");
      }
    }

    void loadBranding();
    return () => {
      active = false;
    };
  }, [institutionId]);

  async function uploadAsset(
    file: File,
    folder: "logos" | "uniforms",
    column: "logo_url" | "uniform_image_url"
  ) {
    if (!supabase || !institutionId || !branding) return;

    const isLogo = column === "logo_url";
    if (isLogo) setUploadingLogo(true);
    else setUploadingUniform(true);
    setMessage("");

    try {
      const ext = file.name.split(".").pop() || "png";
      const filePath = `${institutionId}/${folder}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("institution-assets")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: pubData } = supabase.storage
        .from("institution-assets")
        .getPublicUrl(filePath);

      const publicUrl = pubData.publicUrl;

      const { error: updateError } = await supabase
        .from("institutions")
        .update({ [column]: publicUrl })
        .eq("id", institutionId);

      if (updateError) throw updateError;

      const updated: InstitutionBranding = {
        ...branding,
        [column]: publicUrl,
      };
      setBranding(updated);
      onUpdated?.(updated);
      setMessage(
        isLogo
          ? "Institution logo updated! Now visible across all dashboards."
          : "Uniform sample image updated! Now visible to students and teachers."
      );
    } catch (err: unknown) {
      setMessage(
        err instanceof Error ? err.message : "Failed to upload image."
      );
    } finally {
      if (isLogo) setUploadingLogo(false);
      else setUploadingUniform(false);
    }
  }

  async function handleSaveNotes() {
    if (!supabase || !institutionId || !branding) return;
    setSavingNotes(true);
    setMessage("");

    const { error } = await supabase
      .from("institutions")
      .update({ uniform_notes: uniformNotes.trim() || null })
      .eq("id", institutionId);

    if (error) {
      setMessage(error.message);
    } else {
      const updated: InstitutionBranding = {
        ...branding,
        uniform_notes: uniformNotes.trim() || null,
      };
      setBranding(updated);
      onUpdated?.(updated);
      setMessage("Uniform guidelines saved and synced to portals!");
    }

    setSavingNotes(false);
  }

  if (!branding) return null;

  return (
    <section
      style={{
        padding: "22px",
        marginBottom: "20px",
        border: "1px solid #dfc99f",
        borderRadius: "16px",
        background: "linear-gradient(145deg, #fffefa, #fbf7ee)",
        boxShadow: "0 6px 20px rgba(89, 72, 39, 0.05)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          marginBottom: "14px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {branding.logo_url ? (
            <img
              src={branding.logo_url}
              alt={`${branding.name} Logo`}
              style={{
                width: 52,
                height: 52,
                borderRadius: 12,
                objectFit: "cover",
                border: "1.5px solid #c5a05d",
                background: "#fff",
              }}
            />
          ) : null}
          <div>
            <h2
              style={{
                margin: 0,
                fontSize: "17px",
                fontWeight: 800,
                color: "#454258",
              }}
            >
              {editable
                ? "Institution Branding & Official Uniform Sample"
                : `${branding.name} — Official Profile & Uniform`}
            </h2>
            <p
              style={{
                margin: "3px 0 0",
                fontSize: "12.5px",
                color: "#7d798a",
              }}
            >
              {editable
                ? "Only admins can edit. Changes appear automatically on Main, Student & Teacher dashboards."
                : "Official institution handbook, rules, and dress code provided by administration."}
            </p>
          </div>
        </div>

        {/* BUTTON TO OPEN FULL INSTITUTION PROFILE & HANDBOOK PAGE */}
        <Link
          href="/institution-profile"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "10px 16px",
            borderRadius: "10px",
            border: "1px solid #b9985d",
            background: "linear-gradient(135deg, #d9bd83, #b99250)",
            color: "#fffdf7",
            fontSize: "13px",
            fontWeight: 700,
            textDecoration: "none",
            boxShadow: "0 4px 12px rgba(185, 146, 80, 0.22)",
          }}
        >
          {editable
            ? "Edit Full Institution Profile & Rules →"
            : "View Full Institution Profile & Rules →"}
        </Link>
      </div>

      {message && (
        <div
          style={{
            padding: "10px 14px",
            marginBottom: "14px",
            borderRadius: "10px",
            background: "#fdf8ee",
            border: "1px solid #dfc99f",
            color: "#6b4f26",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          {message}
        </div>
      )}

      {(editable || branding.uniform_image_url || branding.uniform_notes) && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: editable
              ? "repeat(auto-fit, minmax(260px, 1fr))"
              : "1fr",
            gap: "16px",
          }}
        >
          {/* LOGO UPLOAD CARD (ADMIN ONLY) */}
          {editable && (
            <div
              style={{
                padding: "16px",
                borderRadius: "12px",
                border: "1px solid #e6dcc8",
                background: "#ffffff",
              }}
            >
              <strong
                style={{
                  display: "block",
                  fontSize: "12px",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  color: "#5c576b",
                  marginBottom: "10px",
                }}
              >
                1. Institution Logo
              </strong>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "14px",
                  marginBottom: "12px",
                }}
              >
                {branding.logo_url ? (
                  <img
                    src={branding.logo_url}
                    alt="Institution Logo"
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: 12,
                      objectFit: "cover",
                      border: "1px solid #dfc99f",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: 12,
                      border: "1px dashed #c5a05d",
                      display: "grid",
                      placeItems: "center",
                      fontSize: "11px",
                      color: "#8c682b",
                      textAlign: "center",
                      padding: "4px",
                    }}
                  >
                    No Logo
                  </div>
                )}

                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "9px 14px",
                    borderRadius: "10px",
                    background: "linear-gradient(135deg, #d9bd83, #b99250)",
                    color: "#fff",
                    fontSize: "13px",
                    fontWeight: 700,
                    cursor: uploadingLogo ? "not-allowed" : "pointer",
                  }}
                >
                  {uploadingLogo ? "Uploading Logo..." : "Upload / Change Logo"}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingLogo}
                    style={{ display: "none" }}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadAsset(file, "logos", "logo_url");
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* UNIFORM SAMPLE CARD (ADMIN EDITABLE / STUDENT & TEACHER READ-ONLY) */}
          <div
            style={{
              padding: "16px",
              borderRadius: "12px",
              border: "1px solid #e6dcc8",
              background: "#ffffff",
            }}
          >
            {editable && (
              <strong
                style={{
                  display: "block",
                  fontSize: "12px",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  color: "#5c576b",
                  marginBottom: "10px",
                }}
              >
                2. Uniform Sample &amp; Guidelines
              </strong>
            )}

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "16px",
                alignItems: "flex-start",
              }}
            >
              {branding.uniform_image_url ? (
                <a
                  href={branding.uniform_image_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Click to view full uniform image"
                >
                  <img
                    src={branding.uniform_image_url}
                    alt="Official School Uniform Sample"
                    style={{
                      width: 140,
                      height: 165,
                      borderRadius: 12,
                      objectFit: "cover",
                      border: "1.5px solid #dfc99f",
                    }}
                  />
                </a>
              ) : editable ? (
                <div
                  style={{
                    width: 140,
                    height: 165,
                    borderRadius: 12,
                    border: "1px dashed #c5a05d",
                    display: "grid",
                    placeItems: "center",
                    fontSize: "12px",
                    color: "#8c682b",
                    textAlign: "center",
                    padding: "8px",
                  }}
                >
                  No Uniform Sample Uploaded
                </div>
              ) : null}

              <div style={{ flex: 1, minWidth: 200 }}>
                {editable ? (
                  <>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "8px 14px",
                        marginBottom: "10px",
                        borderRadius: "10px",
                        background: "#fdf8ee",
                        border: "1px solid #c5a05d",
                        color: "#7c5e2c",
                        fontSize: "12.5px",
                        fontWeight: 700,
                        cursor: uploadingUniform ? "not-allowed" : "pointer",
                      }}
                    >
                      {uploadingUniform
                        ? "Uploading Sample..."
                        : "Upload Uniform Sample Photo"}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingUniform}
                        style={{ display: "none" }}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void uploadAsset(
                              file,
                              "uniforms",
                              "uniform_image_url"
                            );
                          }
                        }}
                      />
                    </label>

                    <textarea
                      rows={3}
                      value={uniformNotes}
                      onChange={(e) => setUniformNotes(e.target.value)}
                      placeholder="e.g., White shirt, navy blue trousers/skirt, black shoes, and institution badge on pocket."
                      style={{
                        width: "100%",
                        padding: "10px 12px",
                        borderRadius: "10px",
                        border: "1px solid #e3d8c5",
                        fontFamily: "inherit",
                        fontSize: "13px",
                        marginBottom: "8px",
                      }}
                    />

                    <button
                      type="button"
                      disabled={savingNotes}
                      onClick={() => void handleSaveNotes()}
                      style={{
                        padding: "8px 16px",
                        borderRadius: "10px",
                        border: "1px solid #b9985d",
                        background: "linear-gradient(135deg, #d9bd83, #b99250)",
                        color: "#fff",
                        fontSize: "13px",
                        fontWeight: 700,
                        cursor: savingNotes ? "not-allowed" : "pointer",
                      }}
                    >
                      {savingNotes ? "Saving..." : "Save Uniform Details"}
                    </button>
                  </>
                ) : (
                  <div
                    style={{
                      fontSize: "13.5px",
                      lineHeight: 1.6,
                      color: "#3d3a4f",
                      whiteSpace: "pre-line",
                    }}
                  >
                    {branding.uniform_notes ||
                      "Please follow the official uniform sample shown on the left."}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
