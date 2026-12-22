"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const FALLBACK_LOGO = "/IMG_20261221_082200.jpg";
let cachedLogoUrl: string | null = null;

export function clearZamoraLogoCache(newUrl?: string) {
  cachedLogoUrl = newUrl ?? null;
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("zamora-logo-updated", { detail: newUrl || FALLBACK_LOGO })
    );
  }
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
  const [logoSrc, setLogoSrc] = useState<string>(
    cachedLogoUrl || FALLBACK_LOGO
  );

  useEffect(() => {
    let active = true;

    async function loadLogo() {
      if (!supabase) return;
      const { data } = await supabase
        .from("platform_settings")
        .select("logo_url")
        .eq("id", "default")
        .maybeSingle();

      if (active && data?.logo_url) {
        cachedLogoUrl = data.logo_url;
        setLogoSrc(data.logo_url);
      }
    }

    void loadLogo();

    function handleUpdate(e: Event) {
      const custom = e as CustomEvent<string>;
      if (custom.detail) {
        setLogoSrc(custom.detail);
      }
    }

    window.addEventListener("zamora-logo-updated", handleUpdate);
    return () => {
      active = false;
      window.removeEventListener("zamora-logo-updated", handleUpdate);
    };
  }, []);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logoSrc}
      alt={alt}
      width={size}
      height={size}
      onError={() => setLogoSrc(FALLBACK_LOGO)}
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
