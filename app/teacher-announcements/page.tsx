
"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import {
  Bell,
  CalendarDays,
  RefreshCw,
  Loader2,
  Megaphone,
  AlertCircle,
  Users,
  GraduationCap,
} from "lucide-react";

type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: string;
  published: boolean;
  created_at: string;
};

export default function TeacherAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const client = supabase;

  const loadAnnouncements = useCallback(async () => {
    if (!client) {
      setError("Supabase connection is not configured.");
      setLoading(false);
      setRefreshing(false);
      return;
    }

    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        window.location.href = "/login";
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (profileError || profile?.role !== "teacher") {
        window.location.href = "/dashboard";
        return;
      }

      const { data, error: announcementError } = await client
        .from("announcements")
        .select("id,title,body,audience,published,created_at")
        .eq("published", true)
        .in("audience", ["all", "teachers"])
        .order("created_at", { ascending: false });

      if (announcementError) throw announcementError;

      setAnnouncements((data || []) as Announcement[]);
    } catch (err: any) {
      setError(err.message || "Unable to load announcements.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [client]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadAnnouncements();
  }

  function formatDate(value: string) {
    if (!value) return "Date unavailable";

    return new Date(value).toLocaleDateString("en-PK", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="animate-spin text-emerald-700" size={34} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-emerald-700">
            <Bell size={22} />
            <span className="text-sm font-semibold">
              TEACHER SERVICES
            </span>
          </div>

          <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl">
            Announcements
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Important school and college updates from your administration.
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center justify-center gap-2 rounded-xl border border-emerald-100 bg-white px-4 py-3 text-sm font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-50 disabled:opacity-60"
        >
          {refreshing ? (
            <Loader2 className="animate-spin" size={17} />
          ) : (
            <RefreshCw size={17} />
          )}
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-4 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Megaphone size={25} />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">
              {announcements.length}
            </p>
            <p className="text-sm text-slate-500">
              Published Announcements
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
            <Users size={25} />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800">
              Teacher Updates
            </p>
            <p className="text-sm text-slate-500">
              Announcements for teachers and everyone.
            </p>
          </div>
        </div>
      </div>

      {announcements.length === 0 ? (
        <div className="rounded-2xl border border-slate-100 bg-white px-5 py-12 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Bell size={30} />
          </div>

          <h2 className="text-lg font-bold text-slate-800">
            No Announcements Yet
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Published announcements from your administration will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((announcement) => (
            <article
              key={announcement.id}
              className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition hover:shadow-md"
            >
              <div className="border-l-4 border-emerald-600 p-5 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
                      <Megaphone size={22} />
                    </div>

                    <div className="min-w-0">
                      <h2 className="text-lg font-bold text-slate-800">
                        {announcement.title}
                      </h2>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <CalendarDays size={14} />
                          {formatDate(announcement.created_at)}
                        </span>

                        <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                          <GraduationCap size={14} />
                          {announcement.audience === "all"
                            ? "Everyone"
                            : "Teachers"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="w-fit rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                    Published
                  </span>
                </div>

                <div className="mt-5 whitespace-pre-wrap break-words text-sm leading-7 text-slate-600">
                  {announcement.body}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="pb-4 text-center text-xs text-slate-400">
        © 2026 ZAMORA · School & College Management
      </div>
    </div>
  );
}
