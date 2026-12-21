import Link from "next/link";
import Image from "next/image";

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "calc(100vh - 60px)",
        background: "linear-gradient(180deg, #faf8f3 0%, #f3ede0 100%)",
        color: "#2b2115",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 480,
          background: "#fffdf9",
          border: "1px solid #e6dcc8",
          borderRadius: 22,
          padding: "32px 24px",
          textAlign: "center",
          boxShadow: "0 14px 36px rgba(84, 63, 30, 0.08)",
        }}
      >
        <div
          style={{
            width: 72,
            height: 72,
            margin: "0 auto 16px",
            borderRadius: 18,
            overflow: "hidden",
            border: "1px solid #dfc99f",
            background: "#fffdf7",
            boxShadow: "0 6px 16px rgba(143, 105, 34, 0.14)",
          }}
        >
          <Image
            src="/IMG_20261221_082200.jpg"
            alt="ZAMORA Crest"
            width={72}
            height={72}
            priority
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>

        <div
          style={{
            display: "inline-block",
            padding: "5px 12px",
            borderRadius: 999,
            background: "#f7f0df",
            border: "1px solid #e2cfa4",
            color: "#8f6922",
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            marginBottom: 12,
          }}
        >
          Error 404 • Page Not Found
        </div>

        <h1
          style={{
            margin: "0 0 8px",
            fontSize: 24,
            fontWeight: 800,
            color: "#2b2115",
            lineHeight: 1.25,
          }}
        >
          Portal Page Unavailable
        </h1>

        <p
          style={{
            margin: "0 0 24px",
            fontSize: 14,
            color: "#6d5c46",
            lineHeight: 1.6,
          }}
        >
          The ZAMORA portal page you requested could not be found or may have been moved. Please return to your campus dashboard or sign in again.
        </p>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "11px 20px",
              borderRadius: 11,
              border: "1px solid #9f782d",
              background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
              color: "#ffffff",
              fontSize: 13.5,
              fontWeight: 700,
              textDecoration: "none",
              boxShadow: "0 6px 16px rgba(159, 120, 45, 0.22)",
            }}
          >
            Return to Dashboard
          </Link>

          <Link
            href="/login"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "11px 18px",
              borderRadius: 11,
              border: "1px solid #dccfb8",
              background: "#faf6ed",
              color: "#4a3b28",
              fontSize: 13.5,
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            Go to Login
          </Link>
        </div>
      </div>
    </main>
  );
}
