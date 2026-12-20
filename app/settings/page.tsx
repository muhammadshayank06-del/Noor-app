"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Profile = {
  full_name: string | null;
  email: string | null;
  role: string | null;
  institution_id: string | null;
};

type Institution = {
  id: string;
  name: string;
};

type AssetKind = "logo" | "stamp" | "signature";
type AssetState = Record<AssetKind, string | null>;
type FileState = Record<AssetKind, File | null>;
type UrlState = Record<AssetKind, string>;
type RemoveState = Record<AssetKind, boolean>;

const BUCKET = "institution-receipt-assets";
const MAX_FILE_SIZE = 2 * 1024 * 1024;

const EMPTY_PATHS: AssetState = {
  logo: null,
  stamp: null,
  signature: null,
};

const EMPTY_FILES: FileState = {
  logo: null,
  stamp: null,
  signature: null,
};

const EMPTY_URLS: UrlState = {
  logo: "",
  stamp: "",
  signature: "",
};

const EMPTY_REMOVE: RemoveState = {
  logo: false,
  stamp: false,
  signature: false,
};

const ASSET_DETAILS: {
  kind: AssetKind;
  title: string;
  description: string;
  emptyText: string;
  alt: string;
}[] = [
  {
    kind: "logo",
    title: "Institution Logo",
    description:
      "Upload your institution's official logo. It will appear in the fee receipt header.",
    emptyText: "No institution logo uploaded",
    alt: "Institution logo preview",
  },
  {
    kind: "stamp",
    title: "Official Institution Stamp",
    description:
      "Upload your institution's official stamp or seal for computerized receipts.",
    emptyText: "No official stamp uploaded",
    alt: "Institution stamp preview",
  },
  {
    kind: "signature",
    title: "Authorized Signature (Optional)",
    description:
      "Upload an authorized signature image if your institution uses one.",
    emptyText: "No signature uploaded",
    alt: "Authorized signature preview",
  },
];

const ZAMORA_SETTINGS_CSS = `
  .zamora-settings-page {
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
    padding: 24px 16px 64px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-settings-page *,
  .zamora-settings-page *::before,
  .zamora-settings-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-settings-page {
      padding: 32px 24px 76px;
    }
  }

  /* Hero Banner */
  .zs-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 24px 22px;
    margin-bottom: 22px;
    border: 1px solid #dfc99f;
    border-radius: 18px;
    background:
      radial-gradient(ellipse at 90% 10%, #f1dfbb 0%, transparent 42%),
      radial-gradient(ellipse at 10% 100%, #e9e7f3 0%, transparent 45%),
      linear-gradient(120deg, #fffdf7 0%, #f7f0e3 55%, #f4edf0 100%);
    box-shadow: 0 10px 28px rgba(128, 107, 66, 0.08), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 860px) {
    .zs-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 34px;
    }
  }

  .zs-badge {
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

  .zs-badge-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c5a05d;
  }

  .zs-title {
    margin: 0;
    color: #454258;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  @media (min-width: 640px) {
    .zs-title {
      font-size: 28px;
    }
  }

  .zs-subtitle {
    margin: 6px 0 0;
    max-width: 580px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.55;
  }

  .zs-role-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    align-self: flex-start;
    padding: 8px 14px;
    border: 1px solid #dfc99f;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.9);
    color: #6b4f26;
    font-size: 12px;
    font-weight: 700;
    text-transform: capitalize;
  }

  @media (min-width: 860px) {
    .zs-role-pill {
      align-self: center;
    }
  }

  /* Notice Banners */
  .zs-notice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border-radius: 14px;
    font-size: 13px;
    font-weight: 600;
    line-height: 1.5;
  }

  .zs-notice.success {
    border: 1px solid #dfc99f;
    background: #fdf8ee;
    color: #6b4f26;
  }

  .zs-notice.error {
    border: 1px solid #f4c7cb;
    background: #fff1f2;
    color: #b42318;
  }

  .zs-notice-close {
    border: 0;
    background: transparent;
    color: inherit;
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
    line-height: 1;
  }

  /* Luxury Cards */
  .zs-stack {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }

  .zs-card {
    position: relative;
    overflow: hidden;
    padding: 22px 20px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 8px 24px rgba(89, 72, 39, 0.06);
  }

  @media (min-width: 640px) {
    .zs-card {
      padding: 28px 30px;
    }
  }

  .zs-card-head {
    display: flex;
    align-items: flex-start;
    gap: 14px;
    margin-bottom: 20px;
  }

  .zs-card-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border: 1px solid #dfc99f;
    border-radius: 12px;
    background: #f8ecd1;
    color: #9e7b3f;
  }

  .zs-card-title {
    margin: 0;
    color: #454258;
    font-size: 18px;
    font-weight: 800;
    line-height: 1.25;
  }

  .zs-card-desc {
    margin: 5px 0 0;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.5;
  }

  /* Account Meta Tiles */
  .zs-meta-grid {
    display: grid;
    grid-template-columns: repeat(1, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 22px;
  }

  @media (min-width: 640px) {
    .zs-meta-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zs-meta-tile {
    padding: 14px 16px;
    border: 1px solid #ebe2d2;
    border-radius: 14px;
    background: #ffffff;
  }

  .zs-meta-label {
    margin: 0;
    color: #85899b;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zs-meta-value {
    margin: 5px 0 0;
    color: #3d3a4f;
    font-size: 15px;
    font-weight: 800;
    text-transform: capitalize;
  }

  /* Forms & Controls */
  .zs-form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 20px;
  }

  @media (min-width: 860px) {
    .zs-form-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px;
    }
  }

  .zs-subform {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 18px;
    border: 1px solid #ebe2d2;
    border-radius: 14px;
    background: #ffffff;
  }

  .zs-label {
    display: block;
    margin-bottom: 7px;
    color: #5c576b;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zs-control {
    width: 100%;
    min-width: 0;
    min-height: 44px;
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

  .zs-control:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zs-helper-text {
    margin: 0;
    color: #85899b;
    font-size: 12px;
    line-height: 1.5;
  }

  /* Gold & Danger Buttons */
  .zs-btn-gold {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    align-self: flex-start;
    min-height: 42px;
    padding: 0 18px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 5px 14px rgba(167, 134, 75, 0.24);
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }

  .zs-btn-gold:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 7px 18px rgba(167, 134, 75, 0.34);
  }

  .zs-btn-gold:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zs-btn-danger-soft {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 34px;
    padding: 0 12px;
    border: 1px solid #f4c7cb;
    border-radius: 9px;
    background: #fff1f2;
    color: #b42318;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .zs-btn-pearl-sm {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 34px;
    padding: 0 12px;
    border: 1px solid #dfc99f;
    border-radius: 9px;
    background: #faf4e8;
    color: #6b4f26;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  /* Receipt Assets & Bounded Preview Frame */
  .zs-inst-banner {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 14px 16px;
    margin-bottom: 18px;
    border: 1px solid #dfc99f;
    border-radius: 14px;
    background: linear-gradient(120deg, #fffdf7 0%, #f8f1e4 100%);
  }

  .zs-assets-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 16px;
  }

  @media (min-width: 760px) {
    .zs-assets-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 18px;
    }
  }

  .zs-asset-card {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 18px;
    border: 1px solid #ebe2d2;
    border-radius: 16px;
    background: #ffffff;
  }

  .zs-asset-title {
    margin: 0;
    color: #3d3a4f;
    font-size: 15px;
    font-weight: 800;
  }

  .zs-asset-desc {
    margin: 6px 0 0;
    color: #7d798a;
    font-size: 12.5px;
    line-height: 1.5;
  }

  .zs-asset-spec {
    margin: 8px 0 0;
    color: #9b97a6;
    font-size: 11.5px;
    font-weight: 600;
  }

  /* Strictly bounded image box so large logos never overflow */
  .zs-preview-frame {
    width: 100%;
    height: 156px;
    margin-top: 14px;
    padding: 12px;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid #e8dfd0;
    border-radius: 12px;
    background: #faf7f0;
  }

  .zs-preview-frame.empty {
    border-style: dashed;
    border-color: #d9ccb4;
    color: #85899b;
    font-size: 12.5px;
    font-weight: 600;
    text-align: center;
  }

  .zs-preview-img {
    display: block;
    max-width: 100%;
    max-height: 130px;
    width: auto;
    height: auto;
    object-fit: contain;
  }

  .zs-file-input {
    width: 100%;
    margin-top: 14px;
    padding: 9px 10px;
    border: 1px solid #e3d8c5;
    border-radius: 10px;
    background: #fffdf9;
    color: #454258;
    font-size: 12.5px;
  }

  .zs-file-input::file-selector-button {
    margin-right: 10px;
    padding: 6px 12px;
    border: 1px solid #dfc99f;
    border-radius: 8px;
    background: #f8ecd1;
    color: #6b4f26;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .zs-selected-file {
    margin: 8px 0 0;
    color: #2f7d63;
    font-size: 12px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  .zs-asset-actions {
    margin-top: 12px;
  }

  .zs-info-callout {
    padding: 13px 16px;
    margin: 18px 0;
    border: 1px solid #dfc99f;
    border-radius: 12px;
    background: #fdf8ee;
    color: #6b4f26;
    font-size: 12.5px;
    font-weight: 600;
    line-height: 1.5;
  }

  /* Password Form */
  .zs-password-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    max-width: 640px;
  }

  @media (min-width: 640px) {
    .zs-password-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .zs-password-full {
      grid-column: span 2;
    }
  }

  /* Platform Configuration Tiles */
  .zs-config-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  @media (min-width: 640px) {
    .zs-config-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (min-width: 960px) {
    .zs-config-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  .zs-config-tile {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 18px;
    border: 1px solid #ebe2d2;
    border-radius: 14px;
    background: #ffffff;
  }

  .zs-config-title {
    margin: 0;
    color: #3d3a4f;
    font-size: 15px;
    font-weight: 800;
  }

  .zs-config-desc {
    margin: 6px 0 14px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.45;
  }

  .zs-status-pill {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    padding: 4px 11px;
    border: 1px solid #dfc99f;
    border-radius: 999px;
    background: #f8ecd1;
    color: #7c5e2c;
    font-size: 11px;
    font-weight: 800;
  }
`;

export default function SettingsPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);

  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const [emailSaving, setEmailSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("");

  const [assetPaths, setAssetPaths] = useState<AssetState>(EMPTY_PATHS);
  const [assetUrls, setAssetUrls] = useState<UrlState>(EMPTY_URLS);
  const [assetFiles, setAssetFiles] = useState<FileState>(EMPTY_FILES);
  const [assetPreviews, setAssetPreviews] = useState<UrlState>(EMPTY_URLS);
  const [removeAssets, setRemoveAssets] =
    useState<RemoveState>(EMPTY_REMOVE);

  const [assetsLoading, setAssetsLoading] = useState(false);
  const [assetsSaving, setAssetsSaving] = useState(false);

  async function loadReceiptAssets(institutionId: string) {
    const client = supabase;

    if (!client) return;

    setAssetsLoading(true);
    setError("");

    setAssetPaths(EMPTY_PATHS);
    setAssetUrls(EMPTY_URLS);
    setAssetFiles(EMPTY_FILES);
    setAssetPreviews(EMPTY_URLS);
    setRemoveAssets(EMPTY_REMOVE);

    try {
      const { data, error: assetError } = await client
        .from("institutions")
        .select(
          "receipt_logo_path, receipt_stamp_path, receipt_signature_path"
        )
        .eq("id", institutionId)
        .maybeSingle();

      if (assetError) throw assetError;

      if (!data) {
        throw new Error("Unable to load institution receipt settings.");
      }

      const paths: AssetState = {
        logo: data.receipt_logo_path,
        stamp: data.receipt_stamp_path,
        signature: data.receipt_signature_path,
      };

      setAssetPaths(paths);

      const urls: UrlState = {
        logo: "",
        stamp: "",
        signature: "",
      };

      const kinds: AssetKind[] = ["logo", "stamp", "signature"];

      for (const kind of kinds) {
        const path = paths[kind];

        if (!path) continue;

        const { data: signed, error: signedError } = await client.storage
          .from(BUCKET)
          .createSignedUrl(path, 3600);

        if (signedError) throw signedError;

        urls[kind] = signed?.signedUrl || "";
      }

      setAssetUrls(urls);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load receipt images."
      );
    } finally {
      setAssetsLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      const client = supabase;

      if (!client) {
        setError("Supabase is not configured.");
        setLoading(false);
        return;
      }

      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data, error: profileError } = await client
        .from("profiles")
        .select("full_name, email, role, institution_id")
        .eq("id", user.id)
        .single();

      if (!active) return;

      if (profileError || !data) {
        setError("Unable to load your account information.");
        setLoading(false);
        return;
      }

      if (data.role !== "admin" && data.role !== "platform_owner") {
        router.replace("/login");
        return;
      }

      const loadedProfile = data as Profile;

      setProfile(loadedProfile);
      setProfileName(loadedProfile.full_name || "");
      setProfileEmail(user.email || loadedProfile.email || "");

      let institutionId = "";

      if (loadedProfile.role === "platform_owner") {
        const { data: institutionData, error: institutionError } =
          await client.from("institutions").select("id, name").order("name");

        if (!active) return;

        if (institutionError) {
          setError(institutionError.message);
        } else {
          const list = (institutionData ?? []) as Institution[];
          setInstitutions(list);

          if (list.length > 0) {
            institutionId = list[0].id;
            setSelectedInstitutionId(institutionId);
            setInstitutionName(list[0].name);
          }
        }
      } else {
        if (!loadedProfile.institution_id) {
          setError(
            "Your administrator account has no institution assigned."
          );
          setLoading(false);
          return;
        }

        const { data: institution, error: institutionError } = await client
          .from("institutions")
          .select("id, name")
          .eq("id", loadedProfile.institution_id)
          .maybeSingle();

        if (!active) return;

        if (institutionError || !institution) {
          setError("Unable to load your institution.");
        } else {
          institutionId = institution.id;
          setSelectedInstitutionId(institution.id);
          setInstitutionName(institution.name);
        }
      }

      if (institutionId) {
        await loadReceiptAssets(institutionId);
      }

      if (active) setLoading(false);
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleNameChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client) {
      setError("Supabase is not configured.");
      return;
    }

    const trimmedName = profileName.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setError("Your name must be between 2 and 100 characters.");
      return;
    }

    setNameSaving(true);
    setError("");
    setMessage("");

    try {
      const { error: updateError } = await client.rpc(
        "update_my_profile_name",
        { p_full_name: trimmedName }
      );

      if (updateError) throw updateError;

      setProfile((previous) =>
        previous ? { ...previous, full_name: trimmedName } : previous
      );

      setProfileName(trimmedName);
      setMessage("Your full name was updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update your name."
      );
    } finally {
      setNameSaving(false);
    }
  }

  async function handleEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client) {
      setError("Supabase is not configured.");
      return;
    }

    const nextEmail = profileEmail.trim().toLowerCase();

    if (!nextEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (nextEmail === (profile?.email || "").toLowerCase()) {
      setError("This is already your current email address.");
      return;
    }

    setEmailSaving(true);
    setError("");
    setMessage("");

    try {
      const { error: updateError } = await client.auth.updateUser({
        email: nextEmail,
      });

      if (updateError) throw updateError;

      setMessage(
        "Email change requested. Please check your new email address and follow the confirmation link. Your account email will change after confirmation."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to request an email change."
      );
    } finally {
      setEmailSaving(false);
    }
  }

  async function changeInstitution(institutionId: string) {
    setSelectedInstitutionId(institutionId);

    const institution = institutions.find(
      (item) => item.id === institutionId
    );

    setInstitutionName(institution?.name || "");
    setMessage("");
    setError("");

    if (!institutionId) {
      setAssetPaths(EMPTY_PATHS);
      setAssetUrls(EMPTY_URLS);
      setAssetFiles(EMPTY_FILES);
      setAssetPreviews(EMPTY_URLS);
      setRemoveAssets(EMPTY_REMOVE);
      return;
    }

    await loadReceiptAssets(institutionId);
  }

  function validateImage(file: File): string | null {
    const allowedTypes = ["image/png", "image/jpeg", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      return "Please select a PNG, JPG or WebP image.";
    }

    if (file.size > MAX_FILE_SIZE) {
      return "Image size must not exceed 2 MB.";
    }

    return null;
  }

  function handleAssetFile(
    kind: AssetKind,
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    const validation = validateImage(file);

    if (validation) {
      setError(validation);
      event.target.value = "";
      return;
    }

    setError("");
    setMessage("");

    const preview = URL.createObjectURL(file);

    setAssetFiles((previous) => ({
      ...previous,
      [kind]: file,
    }));

    setAssetPreviews((previous) => {
      if (previous[kind]) {
        URL.revokeObjectURL(previous[kind]);
      }

      return {
        ...previous,
        [kind]: preview,
      };
    });

    setRemoveAssets((previous) => ({
      ...previous,
      [kind]: false,
    }));
  }

  async function uploadAsset(
    file: File,
    institutionId: string,
    kind: AssetKind
  ): Promise<string> {
    const client = supabase;

    if (!client) {
      throw new Error("Supabase is not configured.");
    }

    const extension =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
        ? "webp"
        : "jpg";

    const path = `${institutionId}/${kind}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${extension}`;

    const { error: uploadError } = await client.storage
      .from(BUCKET)
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) throw uploadError;

    return path;
  }

  async function saveReceiptAssets(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client || !selectedInstitutionId) {
      setError("Please select an institution.");
      return;
    }

    setAssetsSaving(true);
    setError("");
    setMessage("");

    const newlyUploaded: string[] = [];

    try {
      const nextPaths: AssetState = {
        logo: assetPaths.logo,
        stamp: assetPaths.stamp,
        signature: assetPaths.signature,
      };

      const kinds: AssetKind[] = ["logo", "stamp", "signature"];

      for (const kind of kinds) {
        if (removeAssets[kind]) {
          nextPaths[kind] = null;
          continue;
        }

        const file = assetFiles[kind];

        if (file) {
          const uploadedPath = await uploadAsset(
            file,
            selectedInstitutionId,
            kind
          );

          newlyUploaded.push(uploadedPath);
          nextPaths[kind] = uploadedPath;
        }
      }

      const { error: updateError } = await client.rpc(
        "update_institution_receipt_assets",
        {
          p_institution_id: selectedInstitutionId,
          p_logo_path: nextPaths.logo,
          p_stamp_path: nextPaths.stamp,
          p_signature_path: nextPaths.signature,
        }
      );

      if (updateError) throw updateError;

      const oldPathsToRemove: string[] = [];

      for (const kind of kinds) {
        const oldPath = assetPaths[kind];

        if (
          oldPath &&
          (removeAssets[kind] ||
            (assetFiles[kind] && oldPath !== nextPaths[kind]))
        ) {
          oldPathsToRemove.push(oldPath);
        }
      }

      let cleanupWarning = "";

      if (oldPathsToRemove.length > 0) {
        const { error: removeError } = await client.storage
          .from(BUCKET)
          .remove(oldPathsToRemove);

        if (removeError) {
          cleanupWarning =
            " Settings were saved, but an old image could not be removed.";
        }
      }

      setAssetPaths(nextPaths);

      const nextUrls: UrlState = {
        logo: "",
        stamp: "",
        signature: "",
      };

      for (const kind of kinds) {
        const path = nextPaths[kind];

        if (!path) continue;

        const { data, error: signedError } = await client.storage
          .from(BUCKET)
          .createSignedUrl(path, 3600);

        if (signedError) {
          cleanupWarning +=
            " An image preview could not be refreshed; reload Settings to view it.";
        } else {
          nextUrls[kind] = data?.signedUrl || "";
        }
      }

      setAssetUrls(nextUrls);
      setAssetFiles(EMPTY_FILES);

      setAssetPreviews((previous) => {
        for (const kind of kinds) {
          if (previous[kind]) {
            URL.revokeObjectURL(previous[kind]);
          }
        }

        return EMPTY_URLS;
      });

      setRemoveAssets(EMPTY_REMOVE);

      setMessage(
        "Receipt authorization settings saved successfully." +
          cleanupWarning
      );
    } catch (err) {
      if (newlyUploaded.length > 0) {
        await client.storage.from(BUCKET).remove(newlyUploaded);
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save receipt authorization settings."
      );
    } finally {
      setAssetsSaving(false);
    }
  }

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");
    setError("");

    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Please complete all password fields.");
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
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user?.email) {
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

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) throw updateError;

      setMessage("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update password."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="zamora-settings-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_SETTINGS_CSS }} />
        <section className="zs-hero">
          <div>
            <div className="zs-badge">
              <span className="zs-badge-dot" />
              ZAMORA Management
            </div>
            <h1 className="zs-title">Settings</h1>
            <p className="zs-subtitle">
              Loading your account and platform configuration...
            </p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="zamora-settings-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_SETTINGS_CSS }} />

      {/* HERO BANNER */}
      <header className="zs-hero">
        <div>
          <div className="zs-badge">
            <span className="zs-badge-dot" />
            ZAMORA Management
          </div>
          <h1 className="zs-title">Settings</h1>
          <p className="zs-subtitle">
            Manage your personal account details, receipt branding assets,
            security credentials, and platform configuration.
          </p>
        </div>

        <div className="zs-role-pill">
          <span className="zs-badge-dot" />
          Role: {profile?.role?.replace("_", " ") || "Administrator"}
        </div>
      </header>

      {/* NOTICE BANNERS */}
      {error && (
        <div role="alert" className="zs-notice error">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="zs-notice-close"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {message && (
        <div role="status" className="zs-notice success">
          <span>{message}</span>
          <button
            type="button"
            onClick={() => setMessage("")}
            className="zs-notice-close"
            aria-label="Dismiss notice"
          >
            ×
          </button>
        </div>
      )}

      <div className="zs-stack">
        {/* ACCOUNT INFORMATION */}
        <section className="zs-card">
          <div className="zs-card-head">
            <div className="zs-card-icon">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <div>
              <h2 className="zs-card-title">Account Information</h2>
              <p className="zs-card-desc">
                Update your personal profile name and account email address.
              </p>
            </div>
          </div>

          <div className="zs-meta-grid">
            <div className="zs-meta-tile">
              <p className="zs-meta-label">Account Role</p>
              <p className="zs-meta-value">
                {profile?.role?.replace("_", " ") || "Not provided"}
              </p>
            </div>

            <div className="zs-meta-tile">
              <p className="zs-meta-label">Institution</p>
              <p className="zs-meta-value">
                {institutionName ||
                  (profile?.institution_id
                    ? "Institution assigned"
                    : "Platform account")}
              </p>
            </div>
          </div>

          <div className="zs-form-grid">
            <form onSubmit={handleNameChange} className="zs-subform">
              <div>
                <label className="zs-label">Full Name</label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(event) => setProfileName(event.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                  autoComplete="name"
                  className="zs-control"
                  placeholder="Enter your full name"
                />
              </div>

              <p className="zs-helper-text">
                This name appears across your administrative dashboard and
                activity records.
              </p>

              <button
                type="submit"
                disabled={nameSaving}
                className="zs-btn-gold"
              >
                {nameSaving ? "Saving..." : "Save Full Name"}
              </button>
            </form>

            <form onSubmit={handleEmailChange} className="zs-subform">
              <div>
                <label className="zs-label">Email Address</label>
                <input
                  type="email"
                  value={profileEmail}
                  onChange={(event) => setProfileEmail(event.target.value)}
                  required
                  autoComplete="email"
                  className="zs-control"
                  placeholder="Enter your email address"
                />
              </div>

              <p className="zs-helper-text">
                Changing your email requires confirmation via a verification
                link sent to your new inbox.
              </p>

              <button
                type="submit"
                disabled={emailSaving}
                className="zs-btn-gold"
              >
                {emailSaving ? "Requesting change..." : "Change Email Address"}
              </button>
            </form>
          </div>
        </section>

        {/* RECEIPT AUTHORIZATION AND BRANDING */}
        <section className="zs-card">
          <div className="zs-card-head">
            <div className="zs-card-icon">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
            </div>
            <div>
              <h2 className="zs-card-title">
                Receipt Authorization & Branding
              </h2>
              <p className="zs-card-desc">
                Manage your institution&apos;s logo, official stamp, and
                optional authorized signature for computerized fee receipts.
              </p>
            </div>
          </div>

          {profile?.role === "platform_owner" && (
            <div style={{ marginBottom: 18 }}>
              <label className="zs-label">Select Institution</label>
              <select
                value={selectedInstitutionId}
                onChange={(event) =>
                  void changeInstitution(event.target.value)
                }
                disabled={assetsLoading || assetsSaving}
                className="zs-control"
              >
                <option value="">Select institution</option>

                {institutions.map((institution) => (
                  <option key={institution.id} value={institution.id}>
                    {institution.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedInstitutionId && (
            <form onSubmit={saveReceiptAssets}>
              <div className="zs-inst-banner">
                <span className="zs-meta-label">Current Institution</span>
                <span
                  style={{
                    color: "#3d3a4f",
                    fontSize: 16,
                    fontWeight: 800,
                  }}
                >
                  {institutionName}
                </span>
              </div>

              {assetsLoading ? (
                <p className="zs-helper-text">
                  Loading institution images...
                </p>
              ) : (
                <>
                  <div className="zs-assets-grid">
                    {ASSET_DETAILS.map((asset) => {
                      const kind = asset.kind;

                      const preview =
                        assetPreviews[kind] ||
                        (!removeAssets[kind] ? assetUrls[kind] : "");

                      return (
                        <div key={kind} className="zs-asset-card">
                          <div>
                            <h3 className="zs-asset-title">{asset.title}</h3>
                            <p className="zs-asset-desc">
                              {asset.description}
                            </p>
                            <p className="zs-asset-spec">
                              PNG, JPG or WebP · Max 2 MB
                            </p>

                            {preview ? (
                              <div className="zs-preview-frame">
                                <img
                                  src={preview}
                                  alt={asset.alt}
                                  className="zs-preview-img"
                                />
                              </div>
                            ) : (
                              <div className="zs-preview-frame empty">
                                {asset.emptyText}
                              </div>
                            )}
                          </div>

                          <div>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(event) =>
                                handleAssetFile(kind, event)
                              }
                              className="zs-file-input"
                            />

                            {assetFiles[kind] && (
                              <p className="zs-selected-file">
                                Selected: {assetFiles[kind]?.name}
                              </p>
                            )}

                            {assetPaths[kind] && !removeAssets[kind] && (
                              <div className="zs-asset-actions">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRemoveAssets((previous) => ({
                                      ...previous,
                                      [kind]: true,
                                    }));

                                    setAssetFiles((previous) => ({
                                      ...previous,
                                      [kind]: null,
                                    }));

                                    setAssetPreviews((previous) => {
                                      if (previous[kind]) {
                                        URL.revokeObjectURL(previous[kind]);
                                      }

                                      return {
                                        ...previous,
                                        [kind]: "",
                                      };
                                    });
                                  }}
                                  className="zs-btn-danger-soft"
                                >
                                  Remove current {kind}
                                </button>
                              </div>
                            )}

                            {removeAssets[kind] && (
                              <div className="zs-asset-actions">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRemoveAssets((previous) => ({
                                      ...previous,
                                      [kind]: false,
                                    }))
                                  }
                                  className="zs-btn-pearl-sm"
                                >
                                  Cancel removal
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="zs-info-callout">
                    Each institution maintains its own private logo, stamp, and
                    optional signature stored securely for computerized fee
                    receipts.
                  </div>

                  <button
                    type="submit"
                    disabled={
                      assetsSaving ||
                      assetsLoading ||
                      !(
                        assetFiles.logo ||
                        assetFiles.stamp ||
                        assetFiles.signature ||
                        removeAssets.logo ||
                        removeAssets.stamp ||
                        removeAssets.signature
                      )
                    }
                    className="zs-btn-gold"
                  >
                    {assetsSaving
                      ? "Saving institution settings..."
                      : "Save Receipt Branding & Authorization"}
                  </button>
                </>
              )}
            </form>
          )}

          {!selectedInstitutionId &&
            profile?.role === "platform_owner" && (
              <p className="zs-helper-text">
                Select an institution to manage its logo and receipt images.
              </p>
            )}
        </section>

        {/* CHANGE PASSWORD */}
        <section className="zs-card">
          <div className="zs-card-head">
            <div className="zs-card-icon">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <div>
              <h2 className="zs-card-title">Change Password</h2>
              <p className="zs-card-desc">
                Verify your current password before setting a new credential.
              </p>
            </div>
          </div>

          <form onSubmit={handlePasswordChange} className="zs-password-grid">
            <div className="zs-password-full">
              <label className="zs-label">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
                autoComplete="current-password"
                className="zs-control"
                placeholder="Enter current password"
              />
            </div>

            <div>
              <label className="zs-label">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                className="zs-control"
                placeholder="At least 6 characters"
              />
            </div>

            <div>
              <label className="zs-label">Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                className="zs-control"
                placeholder="Re-enter new password"
              />
            </div>

            <div className="zs-password-full" style={{ marginTop: 4 }}>
              <button
                type="submit"
                disabled={saving}
                className="zs-btn-gold"
              >
                {saving ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </section>

        {/* PLATFORM CONFIGURATION */}
        <section className="zs-card">
          <div className="zs-card-head">
            <div className="zs-card-icon">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </div>
            <div>
              <h2 className="zs-card-title">Platform Configuration</h2>
              <p className="zs-card-desc">
                System-wide governance modules and upcoming administrative
                controls.
              </p>
            </div>
          </div>

          <div className="zs-config-grid">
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
              <div key={item.title} className="zs-config-tile">
                <div>
                  <h3 className="zs-config-title">{item.title}</h3>
                  <p className="zs-config-desc">{item.description}</p>
                </div>

                <span className="zs-status-pill">Configuration pending</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
