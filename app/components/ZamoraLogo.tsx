"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

let cachedLogoUrl: string | null = null;

export function clearZamoraLogoCache(newUrl?: string | null) {
  cachedLogoUrl = newUrl || null;
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("zamora-logo-updated", { detail: cachedLogoUrl })
    );
  }
}

export function ZamoraBuiltinCrest({ size = 54 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 84"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="ZAMORA Crest"
      style={{
        width: "100%",
        height: "100%",
        display: "block",
        background: "linear-gradient(135deg, #132047 0%, #1d326e 100%)",
      }}
    >
      <defs>
        <linearGradient
          id="zamoraCrestShield"
          x1="12"
          y1="8"
          x2="68"
          y2="76"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1B2A59" />
          <stop offset="100%" stopColor="#0D1633" />
        </linearGradient>
        <linearGradient
          id="zamoraCrestGold"
          x1="10"
          y1="6"
          x2="70"
          y2="78"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#F5E6C4" />
          <stop offset="50%" stopColor="#C9A255" />
          <stop offset="100%" stopColor="#F2DFB6" />
        </linearGradient>
      </defs>

      <path
        d="M40 6C49 12 59 14 67 14V41C67 59 55 71 40 78C25 71 13 59 13 41V14C21 14 31 12 40 6Z"
        fill="url(#zamoraCrestShield)"
        stroke="url(#zamoraCrestGold)"
        strokeWidth="3"
      />
      <polygon
        points="40,14.5 41.4,18 45.2,18.2 42.2,20.5 43.2,24 40,22 36.8,24 37.8,20.5 34.8,18.2 38.6,18"
        fill="#F2DFB6"
      />
      <path
        d="M28 27H52L28 47H52"
        stroke="#FFFFFF"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25 53.5C30 51.5 36 52.5 40 55.5C44 52.5 50 51.5 55 53.5V60.5C50 58.5 44 59.5 40 62.5C36 59.5 30 58.5 25 60.5V53.5Z"
        fill="#15224A"
        stroke="#F2DFB6"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M17 65H63L60 73H20L17 65Z"
        fill="#0F193B"
        stroke="#E3C88D"
        strokeWidth="1.5"
      />
      <text
        x="40"
        y="70.7"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="6.8"
        fontWeight="800"
        letterSpacing="1.3"
        fontFamily="Inter, system-ui, sans-serif"
      >
        ZAMORA
      </text>
    </svg>
  );
}

export default function ZamoraLogo({
  size = 54,
  alt = "ZAMORA Crest",
  style,
}: {
  size?: number;
  alt?: string;
  style?: React.CSSProperties;
}) {
  const [logoSrc, setLogoSrc] = useState<string | null>(cachedLogoUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadLogo() {
      if (!supabase) return;
      const { data } = await supabase
        .from("platform_settings")
        .select("logo_url")
        .eq("id", "default")
        .maybeSingle();

      if (active) {
        const url = data?.logo_url?.trim() || null;
        cachedLogoUrl = url;
        setImgFailed(false);
        setLogoSrc(url);
      }
    }

    void loadLogo();

    function handleUpdate(e: Event) {
      const custom = e as CustomEvent<string | null>;
      setImgFailed(false);
      setLogoSrc(custom.detail || null);
    }

    window.addEventListener("zamora-logo-updated", handleUpdate);
    return () => {
      active = false;
      window.removeEventListener("zamora-logo-updated", handleUpdate);
    };
  }, []);

  if (!logoSrc || imgFailed) {
    return <ZamoraBuiltinCrest size={size} />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logoSrc}
      alt={alt}
      width={size}
      height={size}
      onError={() => setImgFailed(true)}
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        display: "block",
        ...style,
      }}
    />
  );
}
