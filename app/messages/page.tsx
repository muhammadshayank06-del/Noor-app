
"use client";

import ManagementLayout from "../components/ManagementLayout";

export default function MessagesPage() {
  return (
    <ManagementLayout
      title="Messages"
      description="ZAMORA Messaging Centre"
    >
      <div className="p-6">
        <h1 className="text-2xl font-bold text-gray-900">
          Messages
        </h1>
        <p className="mt-2 text-gray-500">
          Communicate with your institution.
        </p>
      </div>
    </ManagementLayout>
  );
}
