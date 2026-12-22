"use client";

import { useState } from "react";
import {
  Phone,
  Mail,
  MessageCircle,
  Megaphone,
  X,
  Sparkles,
  Code2,
} from "lucide-react";

// 👇 یہاں اپنا اصل نام، فون نمبر، واٹس ایپ اور ای میل لکھیں
const DEVELOPER_INFO = {
  title: "Developer & Sponsorship Desk",
  subtitle: "For Advertisements, Sponsorships & Custom Portal Development",
  name: "Your Name / Studio Name",
  phoneDisplay: "+92 300 0000000",
  phoneRaw: "+923000000000",
  whatsappNumber: "923000000000", // بغیر + کے ملک کے کوڈ کے ساتھ (مثلاً 923001234567)
  email: "developer@example.com",
};

export default function DeveloperContactButton() {
  const [open, setOpen] = useState(false);

  const whatsappUrl = `https://wa.me/${DEVELOPER_INFO.whatsappNumber}?text=${encodeURIComponent(
    "Hello! I visited your Institution Portal login page and would like to connect regarding Sponsorship / Advertisement."
  )}`;

  return (
    <>
      {/* MAIN LOGIN PAGE BUTTON */}
      <div
        style={{
          marginTop: "18px",
          display: "flex",
          justifyContent: "center",
          width: "100%",
        }}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "10px 18px",
            borderRadius: "999px",
            border: "1px solid #d8be88",
            background: "linear-gradient(135deg, #fffdf8, #f7ecd4)",
            color: "#7a5824",
            fontSize: "13px",
            fontWeight: 700,
            cursor: "pointer",
            boxShadow: "0 4px 14px rgba(168, 130, 62, 0.14)",
            transition: "all 0.2s ease",
          }}
        >
          <Megaphone size={15} color="#b48a44" />
          <span>Contact Developer • Sponsors &amp; Ads</span>
        </button>
      </div>

      {/* CONTACT MODAL POPUP */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(32, 30, 44, 0.55)",
            backdropFilter: "blur(4px)",
            display: "grid",
            placeItems: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "430px",
              borderRadius: "22px",
              border: "1px solid #e2cfa9",
              background:
                "linear-gradient(145deg, #fffefb 0%, #faf3e4 65%, #f6eff3 100%)",
              boxShadow: "0 20px 50px rgba(42, 34, 18, 0.28)",
              padding: "24px",
              position: "relative",
              color: "#363447",
              fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
            }}
          >
            {/* CLOSE BUTTON */}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              style={{
                position: "absolute",
                top: "16px",
                right: "16px",
                width: "34px",
                height: "34px",
                borderRadius: "10px",
                border: "1px solid #e4d6ba",
                background: "#ffffff",
                color: "#6c687a",
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
              }}
            >
              <X size={17} />
            </button>

            {/* HEADER */}
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "4px 11px",
                borderRadius: "999px",
                border: "1px solid #dec99d",
                background: "#ffffff",
                color: "#8f6d37",
                fontSize: "10.5px",
                fontWeight: 800,
                letterSpacing: "1px",
                textTransform: "uppercase",
                marginBottom: "10px",
              }}
            >
              <Sparkles size={12} />
              SPONSORS &amp; ADVERTISEMENTS
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                marginBottom: "10px",
              }}
            >
              <div
                style={{
                  width: "46px",
                  height: "46px",
                  borderRadius: "14px",
                  border: "1.5px solid #dec694",
                  background: "linear-gradient(145deg, #fffdf9, #f5e6c8)",
                  color: "#9e7634",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <Code2 size={24} />
              </div>
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#3a374c",
                  }}
                >
                  {DEVELOPER_INFO.title}
                </h3>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontSize: "12.5px",
                    color: "#6f6c7e",
                  }}
                >
                  {DEVELOPER_INFO.name}
                </p>
              </div>
            </div>

            <p
              style={{
                margin: "0 0 18px",
                fontSize: "13.5px",
                lineHeight: 1.55,
                color: "#524f63",
              }}
            >
              {DEVELOPER_INFO.subtitle}. Reach out directly via phone,
              WhatsApp, or email:
            </p>

            {/* CONTACT ACTION CARDS */}
            <div style={{ display: "grid", gap: "10px" }}>
              {/* PHONE CALL */}
              <a
                href={`tel:${DEVELOPER_INFO.phoneRaw}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "12px 14px",
                  borderRadius: "13px",
                  border: "1px solid #e4d6ba",
                  background: "#ffffff",
                  textDecoration: "none",
                  color: "#363447",
                }}
              >
                <div
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "10px",
                    background: "#fcf4e3",
                    color: "#9b7435",
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <Phone size={18} />
                </div>
                <div>
                  <span
                    style={{
                      display: "block",
                      fontSize: "10.5px",
                      fontWeight: 800,
                      textTransform: "uppercase",
                      color: "#8b8e9e",
                    }}
                  >
                    Phone / Direct Call
                  </span>
                  <strong style={{ fontSize: "14px", color: "#363447" }}>
                    {DEVELOPER_INFO.phoneDisplay}
                  </strong>
                </div>
              </a>

              {/* WHATSAPP */}
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "12px 14px",
                  borderRadius: "13px",
                  border: "1px solid #bfe3cb",
                  background: "#f3fbf6",
                  textDecoration: "none",
                  color: "#1f5c35",
                }}
              >
                <div
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "10px",
                    background: "#dcf5e5",
                    color: "#1d7a42",
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <MessageCircle size={18} />
                </div>
                <div>
                  <span
                    style={{
                      display: "block",
                      fontSize: "10.5px",
                      fontWeight: 800,
                      textTransform: "uppercase",
                      color: "#3f7d56",
                    }}
                  >
                    WhatsApp Message
                  </span>
                  <strong style={{ fontSize: "14px" }}>
                    Chat on WhatsApp ({DEVELOPER_INFO.phoneDisplay})
                  </strong>
                </div>
              </a>

              {/* EMAIL */}
              <a
                href={`mailto:${DEVELOPER_INFO.email}?subject=${encodeURIComponent(
                  "Sponsorship / Advertisement Inquiry"
                )}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "12px 14px",
                  borderRadius: "13px",
                  border: "1px solid #e4d6ba",
                  background: "#ffffff",
                  textDecoration: "none",
                  color: "#363447",
                }}
              >
                <div
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "10px",
                    background: "#fcf4e3",
                    color: "#9b7435",
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <Mail size={18} />
                </div>
                <div>
                  <span
                    style={{
                      display: "block",
                      fontSize: "10.5px",
                      fontWeight: 800,
                      textTransform: "uppercase",
                      color: "#8b8e9e",
                    }}
                  >
                    Official Email
                  </span>
                  <strong
                    style={{
                      fontSize: "14px",
                      color: "#363447",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {DEVELOPER_INFO.email}
                  </strong>
                </div>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
