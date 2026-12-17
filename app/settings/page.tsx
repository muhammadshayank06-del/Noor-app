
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

type ReceiptAssets = {
  receipt_stamp_path: string | null;
  receipt_signature_path: string | null;
};

const BUCKET = "institution-receipt-assets";
const MAX_FILE_SIZE = 2 * 1024 * 1024;

export default function SettingsPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Receipt authorization settings
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] =
    useState("");
  const [institutionName, setInstitutionName] = useState("");

  const [stampPath, setStampPath] = useState<string | null>(null);
  const [signaturePath, setSignaturePath] = useState<string | null>(null);

  const [stampUrl, setStampUrl] = useState("");
  const [signatureUrl, setSignatureUrl] = useState("");

  const [stampFile, setStampFile] = useState<File | null>(null);
  const [signatureFile, setSignatureFile] = useState<File | null>(null);

  const [stampPreview, setStampPreview] = useState("");
  const [signaturePreview, setSignaturePreview] = useState("");

  const [removeStamp, setRemoveStamp] = useState(false);
  const [removeSignature, setRemoveSignature] = useState(false);
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [assetsSaving, setAssetsSaving] = useState(false);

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
            setSelectedInstitutionId(list[0].id);
            setInstitutionName(list[0].name);
            await loadReceiptAssets(list[0].id, active);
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
          setSelectedInstitutionId(institution.id);
          setInstitutionName(institution.name);
          await loadReceiptAssets(institution.id, active);
        }
      }

      if (active) setLoading(false);
    }

    async function loadReceiptAssets(
      institutionId: string,
      isActive: boolean
    ) {
      const client = supabase;
      if (!client) return;

      setAssetsLoading(true);

      const { data, error: assetError } = await client
        .from("institutions")
        .select("receipt_stamp_path, receipt_signature_path")
        .eq("id", institutionId)
        .maybeSingle();

      if (!isActive) return;

      if (assetError || !data) {
        setError(
          assetError?.message || "Unable to load receipt settings."
        );
        setAssetsLoading(false);
        return;
      }

      const assets = data as ReceiptAssets;

      setStampPath(assets.receipt_stamp_path);
      setSignaturePath(assets.receipt_signature_path);

      setStampFile(null);
      setSignatureFile(null);
      setStampPreview("");
      setSignaturePreview("");
      setRemoveStamp(false);
      setRemoveSignature(false);

      if (assets.receipt_stamp_path) {
        const { data: signed } = await client.storage
          .from(BUCKET)
          .createSignedUrl(assets.receipt_stamp_path, 3600);

        if (!isActive) return;
        setStampUrl(signed?.signedUrl || "");
      } else {
        setStampUrl("");
      }

      if (assets.receipt_signature_path) {
        const { data: signed } = await client.storage
          .from(BUCKET)
          .createSignedUrl(assets.receipt_signature_path, 3600);

        if (!isActive) return;
        setSignatureUrl(signed?.signedUrl || "");
      } else {
        setSignatureUrl("");
      }

      if (isActive) setAssetsLoading(false);
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [router]);

  async function changeInstitution(institutionId: string) {
    setSelectedInstitutionId(institutionId);

    const institution = institutions.find(
      (item) => item.id === institutionId
    );

    setInstitutionName(institution?.name || "");
    setError("");
    setMessage("");

    if (!institutionId || !supabase) return;

    setAssetsLoading(true);

    const { data, error: assetError } = await supabase
      .from("institutions")
      .select("receipt_stamp_path, receipt_signature_path")
      .eq("id", institutionId)
      .maybeSingle();

    if (assetError || !data) {
      setError(
        assetError?.message || "Unable to load receipt settings."
      );
      setAssetsLoading(false);
      return;
    }

    const assets = data as ReceiptAssets;

    setStampPath(assets.receipt_stamp_path);
    setSignaturePath(assets.receipt_signature_path);

    setStampFile(null);
    setSignatureFile(null);
    setStampPreview("");
    setSignaturePreview("");
    setRemoveStamp(false);
    setRemoveSignature(false);

    if (assets.receipt_stamp_path) {
      const { data: signed } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(assets.receipt_stamp_path, 3600);

      setStampUrl(signed?.signedUrl || "");
    } else {
      setStampUrl("");
    }

    if (assets.receipt_signature_path) {
      const { data: signed } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(assets.receipt_signature_path, 3600);

      setSignatureUrl(signed?.signedUrl || "");
    } else {
      setSignatureUrl("");
    }

    setAssetsLoading(false);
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

  function handleStampFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const validation = validateImage(file);

    if (validation) {
      setError(validation);
      event.target.value = "";
      return;
    }

    setError("");
    setStampFile(file);
    setStampPreview(URL.createObjectURL(file));
    setRemoveStamp(false);
  }

  function handleSignatureFile(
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
    setSignatureFile(file);
    setSignaturePreview(URL.createObjectURL(file));
    setRemoveSignature(false);
  }

  async function uploadAsset(
    file: File,
    institutionId: string,
    assetType: "stamp" | "signature"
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

    const path = `${institutionId}/${assetType}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${extension}`;

    const { error: uploadError } = await client.storage
      .from(BUCKET)
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      throw uploadError;
    }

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

    let newStampPath: string | null = null;
    let newSignaturePath: string | null = null;

    try {
      const nextStampPath = removeStamp
        ? null
        : stampFile
        ? await uploadAsset(
            stampFile,
            selectedInstitutionId,
            "stamp"
          )
        : stampPath;

      if (stampFile && nextStampPath) {
        newStampPath = nextStampPath;
      }

      const nextSignaturePath = removeSignature
        ? null
        : signatureFile
        ? await uploadAsset(
            signatureFile,
            selectedInstitutionId,
            "signature"
          )
        : signaturePath;

      if (signatureFile && nextSignaturePath) {
        newSignaturePath = nextSignaturePath;
      }

      const { error: updateError } = await client.rpc(
        "update_institution_receipt_assets",
        {
          p_institution_id: selectedInstitutionId,
          p_stamp_path: nextStampPath,
          p_signature_path: nextSignaturePath,
        }
      );

      if (updateError) {
        throw updateError;
      }

      const oldPathsToRemove: string[] = [];

      if (
        stampPath &&
        (removeStamp || (stampFile && stampPath !== nextStampPath))
      ) {
        oldPathsToRemove.push(stampPath);
      }

      if (
        signaturePath &&
        (removeSignature ||
          (signatureFile && signaturePath !== nextSignaturePath))
      ) {
        oldPathsToRemove.push(signaturePath);
      }

      if (oldPathsToRemove.length > 0) {
        const { error: removeError } = await client.storage
          .from(BUCKET)
          .remove(oldPathsToRemove);

        if (removeError) {
          setMessage(
            "Settings saved, but an old image could not be removed. You can retry later."
          );
        }
      }

      setStampPath(nextStampPath);
      setSignaturePath(nextSignaturePath);

      if (nextStampPath) {
        const { data } = await client.storage
          .from(BUCKET)
          .createSignedUrl(nextStampPath, 3600);

        setStampUrl(data?.signedUrl || "");
      } else {
        setStampUrl("");
      }

      if (nextSignaturePath) {
        const { data } = await client.storage
          .from(BUCKET)
          .createSignedUrl(nextSignaturePath, 3600);

        setSignatureUrl(data?.signedUrl || "");
      } else {
        setSignatureUrl("");
      }

      setStampFile(null);
      setSignatureFile(null);
      setStampPreview("");
      setSignaturePreview("");
      setRemoveStamp(false);
      setRemoveSignature(false);

      if (!message) {
        setMessage("Receipt authorization settings saved successfully.");
      }
    } catch (err) {
      if (newStampPath || newSignaturePath) {
        const cleanup = [
          newStampPath,
          newSignaturePath,
        ].filter(Boolean) as string[];

        await client.storage.from(BUCKET).remove(cleanup);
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

      if (updateError) {
        throw updateError;
      }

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

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-800">
            Account Information
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm text-gray-500">Full Name</p>
              <p className="font-medium text-gray-800">
                {profile?.full_name || "Not provided"}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Email Address</p>
              <p className="font-medium text-gray-800">
                {profile?.email || "Not provided"}
              </p>
            </div>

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
        </section>

        {/* Receipt authorization */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-2 text-lg font-semibold text-gray-800">
            Receipt Authorization
          </h2>

          <p className="mb-5 text-sm text-gray-500">
            Upload your institution's official stamp and optional
            authorized signature. These images will be available for
            computerized fee receipts.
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
                  Loading receipt images...
                </p>
              ) : (
                <>
                  <div className="grid gap-6 md:grid-cols-2">
                    <div className="rounded-lg border border-gray-200 p-4">
                      <h3 className="font-semibold text-gray-800">
                        Official Institution Stamp
                      </h3>

                      <p className="mt-1 text-xs text-gray-500">
                        PNG, JPG or WebP. Maximum 2 MB.
                      </p>

                      {(stampPreview || (stampUrl && !removeStamp)) ? (
                        <div className="mt-4 flex min-h-36 items-center justify-center rounded-lg bg-gray-50 p-3">
                          <img
                            src={stampPreview || stampUrl}
                            alt="Institution stamp preview"
                            className="max-h-36 max-w-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="mt-4 flex min-h-36 items-center justify-center rounded-lg border border-dashed border-gray-300 text-sm text-gray-400">
                          No stamp uploaded
                        </div>
                      )}

                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleStampFile}
                        className="mt-4 block w-full text-sm"
                      />

                      {stampFile && (
                        <p className="mt-2 text-xs text-green-700">
                          Selected: {stampFile.name}
                        </p>
                      )}

                      {stampPath && !removeStamp && (
                        <button
                          type="button"
                          onClick={() => {
                            setRemoveStamp(true);
                            setStampFile(null);
                            setStampPreview("");
                          }}
                          className="mt-3 text-sm font-medium text-red-600"
                        >
                          Remove current stamp
                        </button>
                      )}

                      {removeStamp && (
                        <button
                          type="button"
                          onClick={() => setRemoveStamp(false)}
                          className="mt-3 text-sm font-medium text-gray-600"
                        >
                          Cancel removal
                        </button>
                      )}
                    </div>

                    <div className="rounded-lg border border-gray-200 p-4">
                      <h3 className="font-semibold text-gray-800">
                        Authorized Signature (Optional)
                      </h3>

                      <p className="mt-1 text-xs text-gray-500">
                        Upload an authorized signature image if
                        your institution uses one.
                      </p>

                      {(signaturePreview ||
                        (signatureUrl && !removeSignature)) ? (
                        <div className="mt-4 flex min-h-36 items-center justify-center rounded-lg bg-gray-50 p-3">
                          <img
                            src={signaturePreview || signatureUrl}
                            alt="Authorized signature preview"
                            className="max-h-36 max-w-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="mt-4 flex min-h-36 items-center justify-center rounded-lg border border-dashed border-gray-300 text-sm text-gray-400">
                          No signature uploaded
                        </div>
                      )}

                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleSignatureFile}
                        className="mt-4 block w-full text-sm"
                      />

                      {signatureFile && (
                        <p className="mt-2 text-xs text-green-700">
                          Selected: {signatureFile.name}
                        </p>
                      )}

                      {signaturePath && !removeSignature && (
                        <button
                          type="button"
                          onClick={() => {
                            setRemoveSignature(true);
                            setSignatureFile(null);
                            setSignaturePreview("");
                          }}
                          className="mt-3 text-sm font-medium text-red-600"
                        >
                          Remove current signature
                        </button>
                      )}

                      {removeSignature && (
                        <button
                          type="button"
                          onClick={() => setRemoveSignature(false)}
                          className="mt-3 text-sm font-medium text-gray-600"
                        >
                          Cancel removal
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
                    Your uploaded images are stored privately and
                    associated with this institution only. The
                    signature is optional; a digital stamp can be
                    used on its own.
                  </div>

                  <button
                    type="submit"
                    disabled={
                      assetsSaving ||
                      (!stampFile &&
                        !signatureFile &&
                        !removeStamp &&
                        !removeSignature)
                    }
                    className="rounded-lg bg-green-800 px-5 py-3 font-medium text-white hover:bg-green-900 disabled:opacity-50"
                  >
                    {assetsSaving
                      ? "Saving receipt settings..."
                      : "Save Receipt Authorization"}
                  </button>
                </>
              )}
            </form>
          )}

          {!selectedInstitutionId &&
            profile?.role === "platform_owner" && (
              <p className="text-sm text-gray-500">
                Select an institution to manage its receipt images.
              </p>
            )}
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-800">
            Change Password
          </h2>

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
                onChange={(e) =>
                  setCurrentPassword(e.target.value)
                }
                className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-green-700"
                autoComplete="current-password"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) =>
                  setNewPassword(e.target.value)
                }
                className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-green-700"
                autoComplete="new-password"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(e.target.value)
                }
                className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-green-700"
                autoComplete="new-password"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-green-800 px-5 py-3 font-medium text-white hover:bg-green-900 disabled:opacity-60"
            >
              {saving ? "Updating..." : "Update Password"}
            </button>
          </form>
        </section>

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
