import ManagementLayout from "../components/ManagementLayout";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ManagementLayout title="" description="">
      {children}
    </ManagementLayout>
  );
}
