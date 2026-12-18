
"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import ManagementLayout from "../components/ManagementLayout";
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
  const [selectedInstitutionId, setSelectedInstitutionId] =
    useState("");
  const [institutionName, setInstitutionName] = useState("");

  const [assetPaths, setAssetPaths] =
    useState<AssetState>(EMPTY_PATHS);
  const [assetUrls, setAssetUrls] =
    useState<UrlState>(EMPTY_URLS);
  const [assetFiles, setAssetFiles] =
    useState<FileState>(EMPTY_FILES);
  const [assetPreviews, setAssetPreviews] =
    useState<UrlState>(EMPTY_URLS);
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

      const kinds: AssetKind[] = [
        "logo",
        "stamp",
        "signature",
      ];

      for (const kind of kinds) {
        const path = paths[kind];

        if (!path) continue;

        const { data: signed, error: signedError } =
          await client.storage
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

      if (
        data.role !== "admin" &&
        data.role !== "platform_owner"
      ) {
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
          await client
            .from("institutions")
            .select("id, name")
            .order("name");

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

        const { data: institution, error: institutionError } =
          await client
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
        previous
          ? { ...previous, full_name: trimmedName }
          : previous
      );

      setProfileName(trimmedName);
      setMessage("Your full name was updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update your name."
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
    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/webp",
    ];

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

  async function saveReceiptAssets(
    event: FormEvent<HTMLFormElement>
  ) {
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

      const kinds: AssetKind[] = [
        "logo",
        "stamp",
        "signature",
      ];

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

        const { data, error: signedError } =
          await client.storage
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
        await client.storage
          .from(BUCKET)
          .remove(newlyUploaded);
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

  async function handlePasswordChange(
    event: FormEvent<HTMLFormElement>
  ) {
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

      const { error: updateError } =
        await supabase.auth.updateUser({
          password: newPassword,
        });

      if (updateError) throw updateError;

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

  if (loading) {
    return (
      <ManagementLayout
        title="Settings"
        description="Manage your account and platform configuration"
      >
        <div className="p-6 text-center text-gray-500">
          Loading settings...
        </div>
      </ManagementLayout>
    );
  }

  return (
    <ManagementLayout
      title="Settings"
      description="Manage your account and platform configuration"
    >
      <div className="space-y-6 p-4 md:p-6">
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

        {/* Account information */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-2 text-lg font-semibold text-gray-800">
            Account Information
          </h2>

          <p className="mb-5 text-sm text-gray-500">
            Update your personal account details.
          </p>

          <div className="mb-5 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm text-gray-500">Account Role</p>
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

          <div className="space-y-5">
            <form onSubmit={handleNameChange} className="space-y-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Full Name
                </label>

                <input
                  type="text"
                  value={profileName}
                  onChange={(event) =>
                    setProfileName(event.target.value)
                  }
                  minLength={2}
                  maxLength={100}
                  required
                  autoComplete="name"
                  className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-amber-500"
                  placeholder="Enter your full name"
                />
              </div>

              <button
                type="submit"
                disabled={nameSaving}
                className="rounded-lg bg-slate-800 px-5 py-3 font-medium text-white hover:bg-slate-900 disabled:opacity-60"
              >
                {nameSaving ? "Saving..." : "Save Full Name"}
              </button>
            </form>

            <div className="border-t border-gray-100" />

            <form onSubmit={handleEmailChange} className="space-y-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Email Address
                </label>

                <input
                  type="email"
                  value={profileEmail}
                  onChange={(event) =>
                    setProfileEmail(event.target.value)
                  }
                  required
                  autoComplete="email"
                  className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-amber-500"
                  placeholder="Enter your email address"
                />
              </div>

              <p className="text-xs leading-5 text-gray-500">
                Changing your email requires confirmation. Check
                your new email inbox and follow the confirmation
                instructions before the account email changes.
              </p>

              <button
                type="submit"
                disabled={emailSaving}
                className="rounded-lg bg-slate-800 px-5 py-3 font-medium text-white hover:bg-slate-900 disabled:opacity-60"
              >
                {emailSaving ? "Requesting change..." : "Change Email Address"}
              </button>
            </form>
          </div>
        </section>

        {/* Receipt authorization and institution logo */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-2 text-lg font-semibold text-gray-800">
            Receipt Authorization & Branding
          </h2>

          <p className="mb-5 text-sm text-gray-500">
            Manage your institution's logo, official stamp and
            optional authorized signature for computerized fee
            receipts.
          </p>

          {profile?.role === "platform_owner" && (
            <div className="mb-5">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Select institution
              </label>

              <select
                value={selectedInstitutionId}
                onChange={(event) =>
                  void changeInstitution(event.target.value)
                }
                disabled={assetsLoading || assetsSaving}
                className="w-full rounded-lg border border-gray-300 p-3"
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
            <form onSubmit={saveReceiptAssets} className="space-y-6">
              <div className="rounded-lg bg-gray-50 p-3">
                <p className="text-sm text-gray-500">
                  Current institution
                </p>
                <p className="font-semibold text-gray-800">
                  {institutionName}
                </p>
              </div>

              {assetsLoading ? (
                <p className="text-sm text-gray-500">
                  Loading institution images...
                </p>
              ) : (
                <>
                  <div className="grid gap-6 md:grid-cols-2">
                    {ASSET_DETAILS.map((asset) => {
                      const kind = asset.kind;

                      const preview =
                        assetPreviews[kind] ||
                        (!removeAssets[kind]
                          ? assetUrls[kind]
                          : "");

                      return (
                        <div
                          key={kind}
                          className="rounded-lg border border-gray-200 p-4"
                        >
                          <h3 className="font-semibold text-gray-800">
                            {asset.title}
                          </h3>

                          <p className="mt-1 text-xs text-gray-500">
                            {asset.description}
                          </p>

                          <p className="mt-2 text-xs text-gray-400">
                            PNG, JPG or WebP. Maximum 2 MB.
                          </p>

                          {preview ? (
                            <div className="mt-4 flex min-h-36 items-center justify-center rounded-lg bg-gray-50 p-3">
                              <img
                                src={preview}
                                alt={asset.alt}
                                className="max-h-36 max-w-full object-contain"
                              />
                            </div>
                          ) : (
                            <div className="mt-4 flex min-h-36 items-center justify-center rounded-lg border border-dashed border-gray-300 px-3 text-center text-sm text-gray-400">
                              {asset.emptyText}
                            </div>
                          )}

                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(event) =>
                              handleAssetFile(kind, event)
                            }
                            className="mt-4 block w-full text-sm"
                          />

                          {assetFiles[kind] && (
                            <p className="mt-2 break-all text-xs text-green-700">
                              Selected: {assetFiles[kind]?.name}
                            </p>
                          )}

                          {assetPaths[kind] &&
                            !removeAssets[kind] && (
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
                                      URL.revokeObjectURL(
                                        previous[kind]
                                      );
                                    }

                                    return {
                                      ...previous,
                                      [kind]: "",
                                    };
                                  });
                                }}
                                className="mt-3 text-sm font-medium text-red-600"
                              >
                                Remove current {kind}
                              </button>
                            )}

                          {removeAssets[kind] && (
                            <button
                              type="button"
                              onClick={() =>
                                setRemoveAssets((previous) => ({
                                  ...previous,
                                  [kind]: false,
                                }))
                              }
                              className="mt-3 text-sm font-medium text-gray-600"
                            >
                              Cancel removal
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
                    Each institution has its own logo, stamp and
                    signature. These images are stored privately.
                    The authorized signature is optional.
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
                    className="rounded-lg bg-slate-800 px-5 py-3 font-medium text-white hover:bg-slate-900 disabled:opacity-50"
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
              <p className="text-sm text-gray-500">
                Select an institution to manage its logo and
                receipt images.
              </p>
            )}
        </section>

        {/* Password */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-2 text-lg font-semibold text-gray-800">
            Change Password
          </h2>

          <p className="mb-5 text-sm text-gray-500">
            Verify your current password before choosing a new one.
          </p>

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
                onChange={(event) =>
                  setCurrentPassword(event.target.value)
                }
                required
                autoComplete="current-password"
                className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(event) =>
                  setNewPassword(event.target.value)
                }
                required
                minLength={6}
                autoComplete="new-password"
                className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
                required
                minLength={6}
                autoComplete="new-password"
                className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-amber-500"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-800 px-5 py-3 font-medium text-white hover:bg-slate-900 disabled:opacity-60"
            >
              {saving ? "Updating..." : "Update Password"}
            </button>
          </form>
        </section>

        {/* Platform configuration */}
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
      </div>
    </ManagementLayout>
  );
}
