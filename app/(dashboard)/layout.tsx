import Sidebar from "../components/Sidebar";

const DASHBOARD_LAYOUT_CSS = `
  .z-dashboard-shell {
    display: flex;
    min-height: 100vh;
    width: 100%;
    background: #fbf8f1;
  }

  .z-dashboard-content {
    flex: 1;
    min-width: 0;
    overflow-y: auto;
  }

  @media print {
    .z-dashboard-shell {
      display: block !important;
      min-height: auto !important;
      background: #ffffff !important;
    }

    .z-dashboard-content {
      overflow: visible !important;
    }
  }
`;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="z-dashboard-shell">
      <style dangerouslySetInnerHTML={{ __html: DASHBOARD_LAYOUT_CSS }} />
      <Sidebar />
      <div className="z-dashboard-content">{children}</div>
    </div>
  );
}
