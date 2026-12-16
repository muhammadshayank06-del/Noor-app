
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import ManagementLayout from "../components/ManagementLayout";

type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: string;
  published: boolean;
  created_at: string;
};

export default function AnnouncementsPage() {
  const router = useRouter();

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("all");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  async function verifyAdmin() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      return false;
    }

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    setAuthorized(true);
    return true;
  }

  async function loadAnnouncements() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("announcements")
      .select("id, title, body, audience, published, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      setNotice(error.message);
    } else {
      setAnnouncements(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadAnnouncements();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !title.trim() || !body.trim()) {
      setNotice("Please enter an announcement title and message.");
      return;
    }

    setSaving(true);
    setNotice("");

    const isAdmin = await verifyAdmin();

    if (!isAdmin) {
      setSaving(false);
      return;
    }

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData.user) {
      setNotice(userError?.message || "Please log in again.");
      setSaving(false);
      return;
    }

    const { error } = await supabase.from("announcements").insert({
      title: title.trim(),
      body: body.trim(),
      audience,
      published: false,
      created_by: userData.user.id,
    });

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Announcement saved as a draft.");
      setTitle("");
      setBody("");
      setAudience("all");
      await loadAnnouncements();
    }

    setSaving(false);
  }

  async function togglePublished(item: Announcement) {
    if (!supabase) return;

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    const { error } = await supabase
      .from("announcements")
      .update({ published: !item.published })
      .eq("id", item.id);

    if (error) {
      setNotice(error.message);
    } else {
      setNotice(
        item.published
          ? "Announcement moved to draft."
          : "Announcement published."
      );
      await loadAnnouncements();
    }
  }

  if (!authorized && loading) {
    return (
      <ManagementLayout
        title="Announcements"
        description="Create and manage college notices and announcements."
      >
        <p>Verifying administrator access...</p>
      </ManagementLayout>
    );
  }

  return (
    <ManagementLayout
      title="Announcements"
      description="Create and manage college notices and announcements."
    >
      <section className="panel" style={{ padding: 20, marginBottom: 20 }}>
        <h2 style={{ marginTop: 0 }}>Create Announcement</h2>

        <form onSubmit={handleSubmit}>
          <div style={{ display: "grid", gap: 14 }}>
            <label>
              Announcement Title
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter announcement title"
                style={fieldStyle}
              />
            </label>

            <label>
              Message
              <textarea
                required
                rows={5}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your announcement here..."
                style={fieldStyle}
              />
            </label>

            <label>
              Audience
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                style={fieldStyle}
              >
                <option value="all">Everyone</option>
                <option value="students">Students</option>
                <option value="teachers">Teachers</option>
                <option value="parents">Parents</option>
              </select>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="primary-btn"
            >
              {saving ? "Saving..." : "Save Announcement as Draft"}
            </button>
          </div>
        </form>

        {notice && (
          <p role="status" style={{ marginTop: 14 }}>
            {notice}
          </p>
        )}
      </section>

      <section className="panel" style={{ padding: 20 }}>
        <h2 style={{ marginTop: 0 }}>Announcement List</h2>

        {loading ? (
          <p>Loading announcements...</p>
        ) : announcements.length === 0 ? (
          <p>No announcements created yet.</p>
        ) : (
          <div style={{ display: "grid", gap: 14 }}>
            {announcements.map((item) => (
              <article
                key={item.id}
                style={{
                  padding: 16,
                  border: "1px solid #e1e8e3",
                  borderRadius: 10,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <h3 style={{ margin: 0 }}>{item.title}</h3>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: item.published ? "#16834b" : "#8a681b",
                    }}
                  >
                    {item.published ? "Published" : "Draft"}
                  </span>
                </div>

                <p style={{ whiteSpace: "pre-wrap" }}>{item.body}</p>

                <p style={{ fontSize: 13, color: "#718078" }}>
                  Audience: {item.audience} |{" "}
                  {new Date(item.created_at).toLocaleDateString()}
                </p>

                <button
                  type="button"
                  className="outline-btn"
                  onClick={() => togglePublished(item)}
                >
                  {item.published ? "Move to Draft" : "Publish"}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </ManagementLayout>
  );
}

const fieldStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: 12,
  marginTop: 6,
  border: "1px solid #d5ddd8",
  borderRadius: 8,
  background: "white",
  color: "#172b27",
};
