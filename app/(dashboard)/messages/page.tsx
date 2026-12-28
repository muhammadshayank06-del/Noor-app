"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { supabase } from "../../../lib/supabase";

type Profile = {
  id: string;
  full_name: string | null;
  role: string | null;
  institution_id: string | null;
};

type Institution = {
  id: string;
  name: string;
};

type Recipient = {
  id: string;
  full_name: string | null;
  role: string | null;
};

type Message = {
  id: string;
  institution_id: string;
  sender_id: string;
  receiver_id: string;
  subject: string;
  message: string;
  is_read: boolean;
  created_at: string;
};

type Tab = "inbox" | "sent";
type RecipientRoleFilter = "all" | "student" | "teacher";

const ZAMORA_MESSAGES_CSS = `
  .zamora-messages-page {
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
    padding: 24px 16px 64px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-messages-page *,
  .zamora-messages-page *::before,
  .zamora-messages-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-messages-page {
      padding: 32px 24px 76px;
    }
  }

  /* Hero Banner */
  .zm-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 24px 22px;
    margin-bottom: 20px;
    border: 1px solid #dfc99f;
    border-radius: 18px;
    background:
      radial-gradient(ellipse at 90% 10%, #f1dfbb 0%, transparent 42%),
      radial-gradient(ellipse at 10% 100%, #e9e7f3 0%, transparent 45%),
      linear-gradient(120deg, #fffdf7 0%, #f7f0e3 55%, #f4edf0 100%);
    box-shadow: 0 10px 28px rgba(128, 107, 66, 0.08), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 860px) {
    .zm-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 34px;
    }
  }

  .zm-badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 11px;
    margin-bottom: 10px;
    border: 1px solid #ddc99f;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.85);
    color: #92713f;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zm-badge-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c5a05d;
  }

  .zm-title {
    margin: 0;
    color: #454258;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  @media (min-width: 640px) {
    .zm-title {
      font-size: 28px;
    }
  }

  .zm-subtitle {
    margin: 6px 0 0;
    max-width: 580px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.55;
  }

  /* Notice Banners */
  .zm-notice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border-radius: 14px;
    font-size: 13px;
    font-weight: 600;
  }

  .zm-notice.success {
    border: 1px solid #dfc99f;
    background: #fdf8ee;
    color: #6b4f26;
  }

  .zm-notice.error {
    border: 1px solid #f4c7cb;
    background: #fff1f2;
    color: #b42318;
  }

  .zm-notice-close {
    border: 0;
    background: transparent;
    color: inherit;
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
    line-height: 1;
  }

  /* KPI Summary Strip */
  .zm-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 20px;
  }

  @media (min-width: 720px) {
    .zm-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zm-stat-card {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 16px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zm-stat-card.span-mobile {
    grid-column: span 2;
  }

  @media (min-width: 720px) {
    .zm-stat-card.span-mobile {
      grid-column: span 1;
    }
  }

  .zm-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zm-stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .zm-stat-card.indigo::before {
    background: linear-gradient(90deg, #8e86b8, #584e87);
  }

  .zm-stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .zm-stat-label {
    margin: 0;
    color: #85899b;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zm-stat-value {
    margin: 6px 0 0;
    color: #3d3a4f;
    font-size: 24px;
    font-weight: 800;
    line-height: 1.1;
  }

  .zm-stat-icon {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 12px;
  }

  .zm-stat-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zm-stat-icon.indigo {
    background: #eae7f5;
    color: #5c538a;
  }

  .zm-stat-icon.green {
    background: #dff0e7;
    color: #32866a;
  }

  /* Institution Switcher Panel */
  .zm-inst-panel {
    padding: 18px 20px;
    margin-bottom: 20px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  /* Main Split-Pane Layout */
  .zm-workspace {
    display: grid;
    grid-template-columns: 1fr;
    gap: 20px;
    align-items: start;
  }

  @media (min-width: 960px) {
    .zm-workspace {
      grid-template-columns: 360px minmax(0, 1fr);
      gap: 22px;
    }
  }

  /* Panels */
  .zm-panel {
    overflow: hidden;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 8px 24px rgba(89, 72, 39, 0.06);
  }

  /* Mailbox Header */
  .zm-mailbox-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 18px 20px;
    border-bottom: 1px solid #ebe2d2;
    background:
      radial-gradient(ellipse at 90% 10%, #f1dfbb 0%, transparent 50%),
      linear-gradient(120deg, #fffdf7 0%, #f8f1e4 100%);
  }

  .zm-mailbox-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .zm-panel-title {
    margin: 0;
    color: #454258;
    font-size: 18px;
    font-weight: 800;
  }

  .zm-panel-subtitle {
    margin: 4px 0 0;
    color: #85899b;
    font-size: 12.5px;
    font-weight: 600;
  }

  /* Gold & Pearl Buttons */
  .zm-btn-gold {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 40px;
    padding: 0 16px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 5px 14px rgba(167, 134, 75, 0.24);
    transition: transform 0.16s ease, box-shadow 0.16s ease;
    white-space: nowrap;
  }

  .zm-btn-gold:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 7px 18px rgba(167, 134, 75, 0.34);
  }

  .zm-btn-gold:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zm-btn-pearl {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 40px;
    padding: 0 14px;
    border: 1px solid #dfc99f;
    border-radius: 12px;
    background: #ffffff;
    color: #6b4f26;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.16s ease, border-color 0.16s ease;
    white-space: nowrap;
  }

  .zm-btn-pearl:hover:not(:disabled) {
    background: #fff9ec;
    border-color: #c5a05d;
  }

  .zm-btn-icon {
    min-height: 36px;
    min-width: 36px;
    padding: 0 10px;
    border: 1px solid #dfc99f;
    border-radius: 10px;
    background: #ffffff;
    color: #6b4f26;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }

  .zm-btn-icon:hover:not(:disabled) {
    background: #fff9ec;
    border-color: #c5a05d;
  }

  .zm-mark-read-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 16px;
    background: #fdf6e7;
    border-bottom: 1px solid #ebe2d2;
    font-size: 12px;
    color: #6b4f26;
    font-weight: 600;
  }

  .zm-link-btn {
    border: 0;
    background: transparent;
    color: #8c682b;
    font-size: 12px;
    font-weight: 800;
    text-decoration: underline;
    cursor: pointer;
    padding: 0;
  }

  /* Segmented Tabs (Inbox / Sent) */
  .zm-tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    padding: 12px 16px 0;
  }

  .zm-tab-btn {
    min-height: 38px;
    padding: 8px 12px;
    border: 1px solid #e4d8c3;
    border-radius: 10px;
    background: #ffffff;
    color: #7d798a;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.16s ease;
  }

  .zm-tab-btn.active {
    border-color: #b9985d;
    background: linear-gradient(135deg, #f8ecd1, #efe0be);
    color: #6b4f26;
    font-weight: 800;
  }

  /* Search & Form Controls */
  .zm-search-box {
    padding: 12px 16px;
    border-bottom: 1px solid #ebe2d2;
  }

  .zm-label {
    display: block;
    margin-bottom: 7px;
    color: #5c576b;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zm-control,
  .zm-textarea {
    width: 100%;
    min-width: 0;
    padding: 11px 14px;
    border: 1px solid #e3d8c5;
    border-radius: 12px;
    background: #ffffff;
    color: #30344b;
    font-family: inherit;
    font-size: 14px;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zm-control {
    min-height: 44px;
  }

  .zm-textarea {
    resize: vertical;
    line-height: 1.55;
  }

  .zm-control:focus,
  .zm-textarea:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  /* Compose Recipient Search & Filter Chips */
  .zm-recipient-search-wrap {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 10px;
  }

  .zm-role-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .zm-role-chip {
    padding: 5px 12px;
    border: 1px solid #e1d5c0;
    border-radius: 999px;
    background: #ffffff;
    color: #696478;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .zm-role-chip.active {
    border-color: #b9985d;
    background: #f8ecd1;
    color: #6b4f26;
  }

  .zm-recipient-count {
    margin: 6px 0 0;
    color: #85899b;
    font-size: 12px;
    font-weight: 600;
  }

  /* Message List */
  .zm-thread-list {
    max-height: 520px;
    overflow-y: auto;
    background: #ffffff;
  }

  .zm-thread-item {
    display: block;
    width: 100%;
    padding: 15px 18px;
    border: 0;
    border-bottom: 1px solid #f2ece0;
    background: #ffffff;
    text-align: left;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .zm-thread-item:last-child {
    border-bottom: 0;
  }

  .zm-thread-item:hover {
    background: #fffcf5;
  }

  .zm-thread-item.selected {
    background: #fdf6e7;
    border-left: 3px solid #c5a05d;
  }

  .zm-thread-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .zm-thread-sender {
    color: #3d3a4f;
    font-size: 14px;
    font-weight: 800;
  }

  .zm-unread-pill {
    display: inline-flex;
    align-items: center;
    padding: 2px 9px;
    border: 1px solid #dfc99f;
    border-radius: 999px;
    background: #f8ecd1;
    color: #7c5e2c;
    font-size: 11px;
    font-weight: 800;
  }

  .zm-thread-subject {
    margin: 5px 0 0;
    color: #4f4c61;
    font-size: 13px;
    font-weight: 700;
  }

  .zm-thread-preview {
    margin: 4px 0 0;
    color: #7d798a;
    font-size: 12.5px;
    line-height: 1.45;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .zm-thread-date {
    margin: 7px 0 0;
    color: #9b97a6;
    font-size: 11px;
    font-weight: 600;
  }

  .zm-list-empty {
    padding: 36px 20px;
    text-align: center;
    color: #85899b;
    font-size: 13.5px;
  }

  /* Right Pane: Compose / Conversation / Empty State */
  .zm-detail-panel {
    min-height: 460px;
    display: flex;
    flex-direction: column;
  }

  .zm-compose-body {
    padding: 22px 20px;
  }

  @media (min-width: 640px) {
    .zm-compose-body {
      padding: 28px 30px;
    }
  }

  .zm-form-stack {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-top: 20px;
  }

  .zm-form-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 6px;
  }

  /* Conversation Header & Chat Stream */
  .zm-conv-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 18px 22px;
    border-bottom: 1px solid #ebe2d2;
    background: #fffdf7;
  }

  .zm-back-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 6px 12px;
    margin-bottom: 6px;
    border: 1px solid #dfc99f;
    border-radius: 9px;
    background: #faf4e8;
    color: #6b4f26;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  @media (min-width: 960px) {
    .zm-back-btn {
      display: none;
    }
  }

  .zm-chat-stream {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 20px;
    background: #faf7f0;
    max-height: 460px;
    overflow-y: auto;
  }

  .zm-bubble-row {
    display: flex;
  }

  .zm-bubble-row.mine {
    justify-content: flex-end;
  }

  .zm-bubble-row.theirs {
    justify-content: flex-start;
  }

  .zm-bubble {
    max-width: 86%;
    padding: 14px 16px;
    border-radius: 16px;
    box-shadow: 0 4px 12px rgba(89, 72, 39, 0.06);
  }

  .zm-bubble.mine {
    border: 1px solid #b9985d;
    background: linear-gradient(135deg, #c9a768, #a88242);
    color: #fffdf7;
  }

  .zm-bubble.theirs {
    border: 1px solid #e8dfd0;
    background: #ffffff;
    color: #30344b;
  }

  .zm-bubble-meta {
    margin: 0 0 6px;
    font-size: 11px;
    font-weight: 700;
    opacity: 0.82;
  }

  .zm-bubble-subject {
    margin: 0 0 6px;
    font-size: 13.5px;
    font-weight: 800;
  }

  .zm-bubble-text {
    margin: 0;
    font-size: 14px;
    line-height: 1.55;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  /* Quick Reply Bar */
  .zm-reply-bar {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 16px 20px;
    border-top: 1px solid #ebe2d2;
    background: #ffffff;
  }

  @media (min-width: 640px) {
    .zm-reply-bar {
      flex-direction: row;
      align-items: flex-end;
    }
  }

  /* Empty State */
  .zm-empty-state {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 48px 24px;
    text-align: center;
    background: #ffffff;
  }

  .zm-empty-icon {
    width: 64px;
    height: 64px;
    margin-bottom: 16px;
    display: grid;
    place-items: center;
    border: 1px solid #dfc99f;
    border-radius: 18px;
    background: linear-gradient(145deg, #fffdf7, #f7edd9);
    color: #9e7b3f;
  }

  .zm-empty-title {
    margin: 0;
    color: #454258;
    font-size: 19px;
    font-weight: 800;
  }

  .zm-empty-desc {
    margin: 8px auto 22px;
    max-width: 360px;
    color: #7d798a;
    font-size: 13.5px;
    line-height: 1.55;
  }
`;

export default function MessagesPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [institutionId, setInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("ZAMORA");
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  const [tab, setTab] = useState<Tab>("inbox");
  const [selectedUser, setSelectedUser] = useState("");
  const [showCompose, setShowCompose] = useState(false);

  // Compose state + student/recipient search bar
  const [recipientSearch, setRecipientSearch] = useState("");
  const [recipientRoleFilter, setRecipientRoleFilter] =
    useState<RecipientRoleFilter>("all");
  const [recipientId, setRecipientId] = useState("");
  const [subject, setSubject] = useState("");
  const [messageText, setMessageText] = useState("");
  const [replyText, setReplyText] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const userId = profile?.id ?? "";
  const isPlatformOwner = profile?.role === "platform_owner";

  const loadMessages = useCallback(async () => {
    if (!supabase || !userId || !institutionId) return;

    const { data, error: queryError } = await supabase
      .from("messages")
      .select(
        "id,institution_id,sender_id,receiver_id,subject,message,is_read,created_at"
      )
      .eq("institution_id", institutionId)
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(queryError.message);
      return;
    }

    setMessages((data ?? []) as Message[]);
  }, [userId, institutionId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadMessages();
    setRefreshing(false);
  };

  useEffect(() => {
    let active = true;

    async function initialize() {
      if (!supabase) {
        setError("Supabase is not configured.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        if (active) {
          setError("Please log in to use Messages.");
          setLoading(false);
        }
        return;
      }

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id,full_name,role,institution_id")
        .eq("id", user.id)
        .single();

      if (profileError || !profileData) {
        if (active) {
          setError(profileError?.message || "Profile not found.");
          setLoading(false);
        }
        return;
      }

      if (!active) return;

      const currentProfile = profileData as Profile;
      setProfile(currentProfile);

      if (currentProfile.role === "platform_owner") {
        const { data, error: institutionError } = await supabase
          .from("institutions")
          .select("id,name")
          .order("name");

        if (institutionError) {
          setError(institutionError.message);
          setLoading(false);
          return;
        }

        if (!active) return;

        const list = (data ?? []) as Institution[];
        setInstitutions(list);

        if (list.length > 0) {
          setInstitutionId(list[0].id);
          setInstitutionName(list[0].name);
        } else {
          setError("No institutions are available yet.");
        }
      } else if (currentProfile.institution_id) {
        setInstitutionId(currentProfile.institution_id);
        const { data: inst } = await supabase
          .from("institutions")
          .select("name")
          .eq("id", currentProfile.institution_id)
          .maybeSingle();
        if (active && inst?.name) {
          setInstitutionName(inst.name);
        }
      } else {
        setError("Your account is not assigned to an institution.");
      }

      if (active) setLoading(false);
    }

    initialize();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadRecipients() {
      if (!supabase || !institutionId) {
        setRecipients([]);
        return;
      }

      setError("");

      const { data, error: rpcError } = await supabase.rpc(
        "get_message_recipients",
        { p_institution_id: institutionId }
      );

      if (!active) return;

      if (rpcError) {
        setError(rpcError.message);
        setRecipients([]);
        return;
      }

      setRecipients((data ?? []) as Recipient[]);
    }

    loadRecipients();

    return () => {
      active = false;
    };
  }, [institutionId]);

  useEffect(() => {
    setSelectedUser("");
    setMessages([]);

    if (!institutionId || !userId) return;

    loadMessages();
  }, [institutionId, userId, loadMessages]);

  const recipientMap = useMemo(() => {
    const map = new Map<string, Recipient>();
    recipients.forEach((recipient) => {
      map.set(recipient.id, recipient);
    });
    return map;
  }, [recipients]);

  const filteredRecipients = useMemo(() => {
    const term = recipientSearch.trim().toLowerCase();

    return recipients.filter((person) => {
      const role = (person.role || "").toLowerCase();
      if (recipientRoleFilter !== "all" && role !== recipientRoleFilter) {
        return false;
      }
      if (!term) return true;
      const name = (person.full_name || "").toLowerCase();
      return name.includes(term) || role.includes(term);
    });
  }, [recipients, recipientSearch, recipientRoleFilter]);

  const getPersonName = useCallback(
    (id: string) => {
      if (id === userId) return profile?.full_name || "You";
      return recipientMap.get(id)?.full_name || "Unknown user";
    },
    [userId, profile?.full_name, recipientMap]
  );

  const inboxMessages = useMemo(
    () => messages.filter((item) => item.receiver_id === userId),
    [messages, userId]
  );

  const sentMessages = useMemo(
    () => messages.filter((item) => item.sender_id === userId),
    [messages, userId]
  );

  const unreadCount = inboxMessages.filter((item) => !item.is_read).length;

  const visibleMessages = useMemo(() => {
    const source = tab === "inbox" ? inboxMessages : sentMessages;
    const term = search.trim().toLowerCase();

    if (!term) return source;

    return source.filter((item) => {
      const otherId = tab === "inbox" ? item.sender_id : item.receiver_id;

      return (
        getPersonName(otherId).toLowerCase().includes(term) ||
        item.subject.toLowerCase().includes(term) ||
        item.message.toLowerCase().includes(term)
      );
    });
  }, [tab, inboxMessages, sentMessages, search, getPersonName]);

  const conversationMessages = useMemo(() => {
    if (!selectedUser) return [];

    return messages
      .filter(
        (item) =>
          (item.sender_id === selectedUser && item.receiver_id === userId) ||
          (item.sender_id === userId && item.receiver_id === selectedUser)
      )
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
  }, [messages, selectedUser, userId]);

  // Auto-scroll to newest message when conversation changes
  useEffect(() => {
    if (selectedUser && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [selectedUser, conversationMessages.length]);

  async function markAllAsRead() {
    if (!supabase || !userId || !institutionId || unreadCount === 0) return;

    const unreadIds = inboxMessages
      .filter((item) => !item.is_read)
      .map((item) => item.id);

    const { error: updateError } = await supabase
      .from("messages")
      .update({ is_read: true })
      .in("id", unreadIds)
      .eq("institution_id", institutionId)
      .eq("receiver_id", userId);

    if (updateError) {
      setError("Could not mark all as read: " + updateError.message);
      return;
    }

    setMessages((previous) =>
      previous.map((item) =>
        unreadIds.includes(item.id) ? { ...item, is_read: true } : item
      )
    );
    setSuccess("All messages marked as read.");
  }

  async function openConversation(otherUserId: string) {
    setSelectedUser(otherUserId);
    setShowCompose(false);
    setError("");
    setSuccess("");
    setReplyText("");

    if (!supabase || !userId || !institutionId) return;

    const unreadIds = messages
      .filter(
        (item) =>
          item.sender_id === otherUserId &&
          item.receiver_id === userId &&
          !item.is_read
      )
      .map((item) => item.id);

    if (unreadIds.length === 0) return;

    const { error: updateError } = await supabase
      .from("messages")
      .update({ is_read: true })
      .in("id", unreadIds)
      .eq("institution_id", institutionId)
      .eq("receiver_id", userId);

    if (updateError) {
      setError("Could not update read status: " + updateError.message);
      return;
    }

    setMessages((previous) =>
      previous.map((item) =>
        unreadIds.includes(item.id) ? { ...item, is_read: true } : item
      )
    );
  }

  function openCompose() {
    setShowCompose(true);
    setSelectedUser("");
    setRecipientSearch("");
    setRecipientRoleFilter("all");
    setError("");
    setSuccess("");
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !userId || !institutionId) return;

    if (!recipientId || !messageText.trim()) {
      setError("Please select a recipient and enter a message.");
      return;
    }

    if (recipientId === userId) {
      setError("You cannot send a message to yourself.");
      return;
    }

    if (!recipientMap.has(recipientId)) {
      setError("Selected recipient does not belong to this institution.");
      return;
    }

    setSending(true);
    setError("");
    setSuccess("");

    const { error: insertError } = await supabase.from("messages").insert({
      institution_id: institutionId,
      sender_id: userId,
      receiver_id: recipientId,
      subject: subject.trim() || "No subject",
      message: messageText.trim(),
    });

    if (insertError) {
      setError(insertError.message);
      setSending(false);
      return;
    }

    const sentToId = recipientId;
    setSuccess("Message sent successfully.");
    setRecipientId("");
    setRecipientSearch("");
    setSubject("");
    setMessageText("");
    setShowCompose(false);
    setTab("sent");
    setSelectedUser(sentToId);

    await loadMessages();
    setSending(false);
  }

  async function submitReply() {
    if (!supabase || !userId || !institutionId || !selectedUser) return;
    if (!replyText.trim() || sending) return;

    if (!recipientMap.has(selectedUser)) {
      setError("Recipient does not belong to this institution.");
      return;
    }

    const lastMessage = conversationMessages[conversationMessages.length - 1];
    const baseSubject = lastMessage?.subject?.trim() || "Conversation";
    const replySubject = baseSubject.toLowerCase().startsWith("re:")
      ? baseSubject
      : `Re: ${baseSubject}`;

    setSending(true);
    setError("");
    setSuccess("");

    const { error: insertError } = await supabase.from("messages").insert({
      institution_id: institutionId,
      sender_id: userId,
      receiver_id: selectedUser,
      subject: replySubject,
      message: replyText.trim(),
    });

    if (insertError) {
      setError(insertError.message);
      setSending(false);
      return;
    }

    setReplyText("");
    await loadMessages();
    setSending(false);
  }

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitReply();
  }

  function handleReplyKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      void submitReply();
    }
  }

  function formatDate(value: string) {
    return new Date(value).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  if (loading) {
    return (
      <main className="zamora-messages-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_MESSAGES_CSS }} />
        <section className="zm-hero">
          <div>
            <div className="zm-badge">
              <span className="zm-badge-dot" />
              {institutionName} Management
            </div>
            <h1 className="zm-title">Messages</h1>
            <p className="zm-subtitle">Loading your institution mailbox...</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="zamora-messages-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_MESSAGES_CSS }} />

      {/* HERO BANNER */}
      <header className="zm-hero">
        <div>
          <div className="zm-badge">
            <span className="zm-badge-dot" />
            {institutionName} Management
          </div>
          <h1 className="zm-title">Messages</h1>
          <p className="zm-subtitle">
            Communicate privately with teachers, students, and staff across
            your institution.
          </p>
        </div>

        <button
          type="button"
          onClick={openCompose}
          disabled={!institutionId || recipients.length === 0}
          className="zm-btn-gold"
        >
          + Compose Message
        </button>
      </header>

      {/* NOTICE BANNERS */}
      {error && (
        <div role="alert" className="zm-notice error">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="zm-notice-close"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div role="status" className="zm-notice success">
          <span>{success}</span>
          <button
            type="button"
            onClick={() => setSuccess("")}
            className="zm-notice-close"
            aria-label="Dismiss notice"
          >
            ×
          </button>
        </div>
      )}

      {/* KPI SUMMARY STRIP */}
      <section className="zm-stats-grid">
        <div className="zm-stat-card gold">
          <div>
            <p className="zm-stat-label">Inbox</p>
            <p className="zm-stat-value">{inboxMessages.length}</p>
          </div>
          <div className="zm-stat-icon gold">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
              <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
            </svg>
          </div>
        </div>

        <div className="zm-stat-card green">
          <div>
            <p className="zm-stat-label">Unread</p>
            <p className="zm-stat-value">{unreadCount}</p>
          </div>
          <div className="zm-stat-icon green">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
              <polyline points="22,6 12,13 2,6" />
            </svg>
          </div>
        </div>

        <div className="zm-stat-card indigo span-mobile">
          <div>
            <p className="zm-stat-label">Sent</p>
            <p className="zm-stat-value">{sentMessages.length}</p>
          </div>
          <div className="zm-stat-icon indigo">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </div>
        </div>
      </section>

      {/* PLATFORM OWNER INSTITUTION SELECTOR */}
      {isPlatformOwner && (
        <section className="zm-inst-panel">
          <label className="zm-label">Select Institution</label>
          <select
            value={institutionId}
            onChange={(event) => {
              const nextId = event.target.value;
              setInstitutionId(nextId);
              const chosen = institutions.find((i) => i.id === nextId);
              setInstitutionName(chosen?.name || "ZAMORA");
              setShowCompose(false);
              setRecipientId("");
              setRecipientSearch("");
              setRecipientRoleFilter("all");
            }}
            className="zm-control"
          >
            {institutions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </section>
      )}

      {/* SPLIT-PANE MAILBOX WORKSPACE */}
      <div className="zm-workspace">
        {/* LEFT: MAILBOX SIDEBAR */}
        <section className="zm-panel">
          <div className="zm-mailbox-head">
            <div>
              <h2 className="zm-panel-title">Mailbox</h2>
              <p className="zm-panel-subtitle">
                {unreadCount} unread message{unreadCount === 1 ? "" : "s"}
              </p>
            </div>

            <div className="zm-mailbox-actions">
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={refreshing || !institutionId}
                className="zm-btn-icon"
                title="Refresh messages"
                aria-label="Refresh messages"
              >
                {refreshing ? "..." : "↻"}
              </button>

              <button
                type="button"
                onClick={openCompose}
                disabled={!institutionId || recipients.length === 0}
                className="zm-btn-gold"
              >
                + Compose
              </button>
            </div>
          </div>

          {unreadCount > 0 && tab === "inbox" && (
            <div className="zm-mark-read-bar">
              <span>{unreadCount} unread in Inbox</span>
              <button
                type="button"
                onClick={() => void markAllAsRead()}
                className="zm-link-btn"
              >
                Mark all read
              </button>
            </div>
          )}

          <div className="zm-tabs">
            <button
              type="button"
              onClick={() => {
                setTab("inbox");
                setSelectedUser("");
                setShowCompose(false);
              }}
              className={`zm-tab-btn ${tab === "inbox" ? "active" : ""}`}
            >
              Inbox {unreadCount > 0 ? `(${unreadCount})` : ""}
            </button>

            <button
              type="button"
              onClick={() => {
                setTab("sent");
                setSelectedUser("");
                setShowCompose(false);
              }}
              className={`zm-tab-btn ${tab === "sent" ? "active" : ""}`}
            >
              Sent
            </button>
          </div>

          <div className="zm-search-box">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search messages..."
              className="zm-control"
            />
          </div>

          <div className="zm-thread-list">
            {visibleMessages.length === 0 ? (
              <div className="zm-list-empty">No messages found.</div>
            ) : (
              visibleMessages.map((item) => {
                const otherId =
                  tab === "inbox" ? item.sender_id : item.receiver_id;
                const isSelected = selectedUser === otherId;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void openConversation(otherId)}
                    className={`zm-thread-item ${
                      isSelected ? "selected" : ""
                    }`}
                  >
                    <div className="zm-thread-top">
                      <span className="zm-thread-sender">
                        {getPersonName(otherId)}
                      </span>

                      {!item.is_read && tab === "inbox" && (
                        <span className="zm-unread-pill">New</span>
                      )}
                    </div>

                    <p className="zm-thread-subject">
                      {item.subject || "No subject"}
                    </p>

                    <p className="zm-thread-preview">{item.message}</p>

                    <p className="zm-thread-date">
                      {formatDate(item.created_at)}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* RIGHT: COMPOSER / CONVERSATION / EMPTY STATE */}
        <section className="zm-panel zm-detail-panel">
          {showCompose ? (
            <div className="zm-compose-body">
              <h2 className="zm-panel-title">Compose New Message</h2>
              <p className="zm-panel-subtitle">
                Search for a student, teacher, or staff member and send a
                private message.
              </p>

              <form onSubmit={sendMessage} className="zm-form-stack">
                <div>
                  <label className="zm-label">Search Student / Recipient</label>
                  <div className="zm-recipient-search-wrap">
                    <input
                      type="search"
                      value={recipientSearch}
                      onChange={(event) =>
                        setRecipientSearch(event.target.value)
                      }
                      placeholder="Type student or teacher name..."
                      className="zm-control"
                    />

                    <div className="zm-role-chips">
                      {(
                        [
                          { id: "all", label: "All" },
                          { id: "student", label: "Students" },
                          { id: "teacher", label: "Teachers" },
                        ] as { id: RecipientRoleFilter; label: string }[]
                      ).map((chip) => (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => setRecipientRoleFilter(chip.id)}
                          className={`zm-role-chip ${
                            recipientRoleFilter === chip.id ? "active" : ""
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="zm-label">Recipient *</label>
                  <select
                    value={recipientId}
                    onChange={(event) => setRecipientId(event.target.value)}
                    required
                    className="zm-control"
                  >
                    <option value="">
                      {filteredRecipients.length === 0
                        ? "No matching recipients found"
                        : "Select a recipient"}
                    </option>
                    {filteredRecipients.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.full_name || "Unnamed user"} —{" "}
                        {person.role || "Member"}
                      </option>
                    ))}
                  </select>
                  <p className="zm-recipient-count">
                    Showing {filteredRecipients.length} of {recipients.length}{" "}
                    recipients
                  </p>
                </div>

                <div>
                  <label className="zm-label">Subject</label>
                  <input
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                    maxLength={200}
                    placeholder="Message subject"
                    className="zm-control"
                  />
                </div>

                <div>
                  <label className="zm-label">Message *</label>
                  <textarea
                    value={messageText}
                    onChange={(event) => setMessageText(event.target.value)}
                    required
                    maxLength={10000}
                    rows={7}
                    placeholder="Write your message..."
                    className="zm-textarea"
                  />
                </div>

                <div className="zm-form-actions">
                  <button
                    type="submit"
                    disabled={sending || !recipientId || !messageText.trim()}
                    className="zm-btn-gold"
                  >
                    {sending ? "Sending..." : "Send Message"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCompose(false)}
                    className="zm-btn-pearl"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          ) : selectedUser ? (
            <>
              <div className="zm-conv-head">
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedUser("")}
                    className="zm-back-btn"
                  >
                    ← Back to mailbox
                  </button>
                  <h2 className="zm-panel-title">
                    {getPersonName(selectedUser)}
                  </h2>
                  <p className="zm-panel-subtitle">Direct Conversation</p>
                </div>
              </div>

              <div className="zm-chat-stream">
                {conversationMessages.length === 0 ? (
                  <p className="zm-list-empty">
                    No conversation messages yet.
                  </p>
                ) : (
                  conversationMessages.map((item) => {
                    const mine = item.sender_id === userId;

                    return (
                      <div
                        key={item.id}
                        className={`zm-bubble-row ${
                          mine ? "mine" : "theirs"
                        }`}
                      >
                        <div
                          className={`zm-bubble ${mine ? "mine" : "theirs"}`}
                        >
                          <p className="zm-bubble-meta">
                            {mine ? "You" : getPersonName(item.sender_id)} ·{" "}
                            {formatDate(item.created_at)}
                          </p>

                          {item.subject && (
                            <p className="zm-bubble-subject">
                              {item.subject}
                            </p>
                          )}

                          <p className="zm-bubble-text">{item.message}</p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={sendReply} className="zm-reply-bar">
                <textarea
                  value={replyText}
                  onChange={(event) => setReplyText(event.target.value)}
                  onKeyDown={handleReplyKeyDown}
                  rows={2}
                  maxLength={10000}
                  placeholder="Write a reply... (Ctrl+Enter to send)"
                  className="zm-textarea"
                />

                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="zm-btn-gold"
                >
                  {sending ? "Sending..." : "Reply"}
                </button>
              </form>
            </>
          ) : (
            <div className="zm-empty-state">
              <div className="zm-empty-icon">
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  aria-hidden="true"
                >
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              </div>

              <h2 className="zm-empty-title">Your Messages</h2>

              <p className="zm-empty-desc">
                Select a message from your mailbox or compose a new message to
                start a conversation.
              </p>

              <button
                type="button"
                onClick={openCompose}
                disabled={!institutionId || recipients.length === 0}
                className="zm-btn-gold"
              >
                Compose Message
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
