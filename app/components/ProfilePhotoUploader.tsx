"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Camera, Download, Trash2, Upload, User } from "lucide-react";
import { supabase } from "../../lib/supabase";

type ProfilePhotoUploaderProps = {
  value: string | null;
  onChange: (url: string | null) => void;
  folder: "students" | "teachers";
  label?: string;
  targetMaxKb?: number;
  downloadFileName?: string;
};

function getHdPhotoUrl(url: string): string {
  if (url.includes("-thumb.webp")) {
    return url.replace("-thumb.webp", "-hd.webp");
  }
  return url;
}

async function loadImage(file: File): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image load failed"));
      el.src = bitmapUrl;
    });
    return { img, cleanup: () => URL.revokeObjectURL(bitmapUrl) };
  } catch (err) {
    URL.revokeObjectURL(bitmapUrl);
    throw err;
  }
}

async function renderWebP(
  img: HTMLImageElement,
  maxDim: number,
  quality: number
): Promise<Blob> {
  const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
  const w = Math.max(1, Math.round(img.width * ratio));
  const h = Math.max(1, Math.round(img.height * ratio));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/webp", quality)
  );
  if (!blob) throw new Error("WebP conversion failed");
  return blob;
}

async function createDualQualityWebP(
  file: File
): Promise<{
  thumbBlob: Blob;
  thumbKb: number;
  hdBlob: Blob;
  hdKb: number;
}> {
  const { img, cleanup } = await loadImage(file);
  try {
    // 1. Lightweight 220px thumbnail for instant UI loading
    const thumbBlob = await renderWebP(img, 220, 0.72);
    // 2. Crisp 1600px HD copy for downloads & printing
    const hdBlob = await renderWebP(img, 1600, 0.9);

    return {
      thumbBlob,
      thumbKb: Number((thumbBlob.size / 1024).toFixed(1)),
      hdBlob,
      hdKb: Number((hdBlob.size / 1024).toFixed(1)),
    };
  } finally {
    cleanup();
  }
}

export default function ProfilePhotoUploader({
  value,
  onChange,
  folder,
  label = "Profile Photo (Optional — Fast Preview + HD Download)",
  downloadFileName,
}: ProfilePhotoUploaderProps) {
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);

  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [infoText, setInfoText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  async function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !supabase) return;

    if (!file.type.startsWith("image/")) {
      setErrorText("Please select a valid image file.");
      return;
    }

    setUploading(true);
    setErrorText(null);
    setInfoText("Saving fast preview & HD copy...");

    try {
      const { thumbBlob, thumbKb, hdBlob, hdKb } = await createDualQualityWebP(file);
      const baseName = `${folder}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      const thumbPath = `${baseName}-thumb.webp`;
      const hdPath = `${baseName}-hd.webp`;

      const [thumbUpload, hdUpload] = await Promise.all([
        supabase.storage.from("avatars").upload(thumbPath, thumbBlob, {
          contentType: "image/webp",
          upsert: true,
        }),
        supabase.storage.from("avatars").upload(hdPath, hdBlob, {
          contentType: "image/webp",
          upsert: true,
        }),
      ]);

      if (thumbUpload.error) throw thumbUpload.error;
      if (hdUpload.error) throw hdUpload.error;

      const { data: pubData } = supabase.storage
        .from("avatars")
        .getPublicUrl(thumbPath);

      onChange(pubData.publicUrl);
      setInfoText(`Saved: ${thumbKb} KB preview + ${hdKb} KB HD copy`);
    } catch (err: unknown) {
      setInfoText(null);
      setErrorText(
        err instanceof Error ? err.message : "Could not upload photo."
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleDownloadPhoto() {
    if (!value || downloading) return;
    setDownloading(true);
    setErrorText(null);

    try {
      const hdUrl = getHdPhotoUrl(value);
      let response = await fetch(hdUrl);
      if (!response.ok && hdUrl !== value) {
        response = await fetch(value);
      }
      if (!response.ok) throw new Error("Failed to download HD photo.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const safeName = (downloadFileName || `${folder}-photo`)
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "");

      const link = document.createElement("a");
      link.href = url;
      link.download = `${safeName}-HD.webp`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setErrorText(
        err instanceof Error ? err.message : "Could not download HD photo."
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 14,
        padding: "12px 14px",
        borderRadius: 12,
        background: "#faf6ed",
        border: "1px dashed #d7c5a1",
      }}
    >
      {/* Hidden Gallery / Laptop File Picker */}
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelected}
        style={{ display: "none" }}
      />

      {/* Hidden Direct Camera Capture */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleFileSelected}
        style={{ display: "none" }}
      />

      {/* Preview Avatar */}
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: "50%",
          overflow: "hidden",
          border: "2px solid #c59b43",
          background: "#ffffff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {value ? (
          <img
            src={value}
            alt="Profile preview"
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <User size={28} color="#9c8a70" />
        )}
      </div>

      {/* Controls */}
      <div style={{ flex: 1, minWidth: 200 }}>
        <div
          style={{
            fontSize: 12.5,
            fontWeight: 700,
            color: "#3b2e1e",
            marginBottom: 6,
          }}
        >
          {label}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            disabled={uploading}
            onClick={() => galleryRef.current?.click()}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "7px 12px",
              borderRadius: 8,
              border: "1px solid #2b6e49",
              background: "#eef8f2",
              color: "#1f5939",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Upload size={14} />
            Upload (Gallery / PC)
          </button>

          <button
            type="button"
            disabled={uploading}
            onClick={() => cameraRef.current?.click()}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "7px 12px",
              borderRadius: 8,
              border: "1px solid #2c4c7c",
              background: "#eef3fa",
              color: "#1e3a63",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Camera size={14} />
            Take Photo (Camera)
          </button>

          {value && (
            <>
              <button
                type="button"
                disabled={downloading}
                onClick={() => void handleDownloadPhoto()}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "7px 10px",
                  borderRadius: 8,
                  border: "1px solid #c59b43",
                  background: "#fbf6ea",
                  color: "#7d5b1b",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Download size={14} />
                {downloading ? "Downloading HD..." : "Download HD"}
              </button>

              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setInfoText(null);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "7px 10px",
                  borderRadius: 8,
                  border: "1px solid #f0caca",
                  background: "#fff4f4",
                  color: "#a82828",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Trash2 size={14} />
                Remove
              </button>
            </>
          )}
        </div>

        {infoText && (
          <div style={{ marginTop: 5, fontSize: 11.5, color: "#1e5b3f", fontWeight: 600 }}>
            {infoText}
          </div>
        )}
        {errorText && (
          <div style={{ marginTop: 5, fontSize: 11.5, color: "#992626", fontWeight: 600 }}>
            {errorText}
          </div>
        )}
      </div>
    </div>
  );
}
