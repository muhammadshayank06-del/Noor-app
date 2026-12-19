"use client";

import { useEffect, useState, type FormEvent, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Teacher = {
  id: string;
  employee_no: string;
  full_name: string;
  designation: string | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  qualification: string | null;
  joining_date: string | null;
  salary: number | null;
  status: string | null;
};

const blank = {
  employee_no: "",
  full_name: "",
  designation: "",
  gender: "",
  phone: "",
  email: "",
  address: "",
  qualification: "",
  joining_date: "",
  salary: "",
  status: "active",
  password: "",
};

type FormData = typeof blank;

export default function TeachersPage() {
  const router = useRouter();

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [form, setForm] = useState<FormData>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const inputStyle: CSSProperties = {
    width: "100%",
    padding: "11px",
    border: "1px solid #d8e4df",
    borderRadius: "8px",
    boxSizing: "border-box",
    color: "#173c35",
    background: "#fff",
  };

  const labelStyle: CSSProperties = {
    display: "block",
    marginBottom: "6px",
    fontSize: "13px",
    fontWeight: 600,
    color: "#365b53",
  };

  const buttonStyle: CSSProperties = {
    padding: "10px 15px",
    border: 0,
    borderRadius: "8px",
    background: "#174b40",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 600,
  };

  useEffect(() => {
    checkAccess();
  }, []);

  async function checkAccess() {
    if (!supabase) {
      setError("Supabase connection is unavailable.");
      setLoading(false);
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      router.replace("/dashboard");
      return;
    }

    await loadTeachers();
  }

  async function loadTeachers() {
    if (!supabase) return;

    setLoading(true);

    const { data, error: loadError } = await
