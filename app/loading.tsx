import Image from "next/image";

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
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
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes zamoraGoldPulse {
              0% { transform: translateX(-100%); }
              100% { transform: translateX(220%); }
            }
          `,
        }}
      />

      <div
        style={{
          width: "100%",
          maxWidth: 360,
          background: "#fffdf9",
          border: "1px solid #e6dcc8",
          borderRadius: 22,
          padding: "28px 22px",
          textAlign: "center",
          boxShadow: "0 12px 32px rgba(84, 63, 30, 0.06)",
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            margin: "0 auto 14px",
            borderRadius: 16,
            overflow: "hidden",
            border: "1px solid #dfc99f",
            background: "#fffdf7",
            boxShadow: "0 6px 14px rgba(143, 105, 34, 0.12)",
          }}
        >
          <Image
            src="/IMG_20261221_082200.jpg"
            alt="ZAMORA Crest"
            width={64}
            height={64}
            priority
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>

        <div
          style={{
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "#8f6922",
            marginBottom: 6,
          }}
        >
          ZAMORA
        </div>

        <p
          style={{
            margin: "0 0 16px",
            fontSize: 13.5,
            fontWeight: 600,
            color: "#6d5c46",
          }}
        >
          Preparing workspace...
        </p>

        <div
          style={{
            width: "72%",
            height: 4,
            margin: "0 auto",
            borderRadius: 999,
            background: "#efe6d3",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: "45%",
              height: "100%",
              borderRadius: 999,
              background: "linear-gradient(90deg, #c59b43, #9f782d)",
              animation: "zamoraGoldPulse 1.25s ease-in-out infinite",
            }}
          />
        </div>
      </div>
    </div>
  );
}
