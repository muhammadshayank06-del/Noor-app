
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import ManagementLayout from "../components/ManagementLayout";
import { supabase } from "../../lib/supabase";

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

export default function MessagesPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [institutionId, setInstitutionId] = useState("");
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  const [tab, setTab] = useState<Tab>("inbox");
  const [selectedUser, setSelectedUser] = useState("");
  const [showCompose, setShowCompose] = useState(false);

  const [recipientId, setRecipientId] = useState("");
  const [subject, setSubject] = useState("");
  const [messageText, setMessageText] = useState("");
  const [replyText, setReplyText] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
        } else {
          setError("No institutions are available yet.");
        }
      } else if (currentProfile.institution_id) {
        setInstitutionId(currentProfile.institution_id);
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

  const getPersonName = (id: string) => {
    if (id === userId) return profile?.full_name || "You";

    return recipientMap.get(id)?.full_name || "Unknown user";
  };

  const inboxMessages = useMemo(
    () => messages.filter((item) => item.receiver_id === userId),
    [messages, userId]
  );

  const sentMessages = useMemo(
    () => messages.filter((item) => item.sender_id === userId),
    [messages, userId]
  );

  const unreadCount = inboxMessages.filter(
    (item) => !item.is_read
  ).length;

  const visibleMessages = useMemo(() => {
    const source = tab === "inbox" ? inboxMessages : sentMessages;

    const term = search.trim().toLowerCase();

    if (!term) return source;

    return source.filter((item) => {
      const otherId =
        tab === "inbox" ? item.sender_id : item.receiver_id;

      return (
        getPersonName(otherId).toLowerCase().includes(term) ||
        item.subject.toLowerCase().includes(term) ||
        item.message.toLowerCase().includes(term)
      );
    });
  }, [tab, inboxMessages, sentMessages, search, recipientMap, userId]);

  const conversationMessages = useMemo(() => {
    if (!selectedUser) return [];

    return messages
      .filter(
        (item) =>
          (item.sender_id === selectedUser &&
            item.receiver_id === userId) ||
          (item.sender_id === userId &&
            item.receiver_id === selectedUser)
      )
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime()
      );
  }, [messages, selectedUser, userId]);

  async function openConversation(otherUserId: string) {
    setSelectedUser(otherUserId);
    setShowCompose(false);
    setError("");
    setSuccess("");
    setReplyText("");

    if (!supabase || !userId) return;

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
      .in("id", unreadIds);

    if (updateError) {
      setError("Could not update read status: " + updateError.message);
      return;
    }

    setMessages((previous) =>
      previous.map((item) =>
        unreadIds.includes(item.id)
          ? { ...item, is_read: true }
          : item
      )
    );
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

    setSending(true);
    setError("");
    setSuccess("");

    const { error: insertError } = await supabase
      .from("messages")
      .insert({
        institution_id: institutionId,
        sender_id: userId,
        receiver_id: recipientId,
        subject: subject.trim(),
        message: messageText.trim(),
      });

    if (insertError) {
      setError(insertError.message);
      setSending(false);
      return;
    }

    setSuccess("Message sent successfully.");
    setRecipientId("");
    setSubject("");
    setMessageText("");
    setShowCompose(false);
    setTab("sent");
    setSelectedUser(recipientId);

    await loadMessages();
    setSending(false);
  }

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !userId || !institutionId || !selectedUser) return;

    if (!replyText.trim()) return;

    setSending(true);
    setError("");
    setSuccess("");

    const { error: insertError } = await supabase
      .from("messages")
      .insert({
        institution_id: institutionId,
        sender_id: userId,
        receiver_id: selectedUser,
        subject: "Re: Conversation",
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

  function formatDate(value: string) {
    return new Date(value).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  if (loading) {
    return (
      <ManagementLayout
        title="Messages"
        description="ZAMORA Messaging Centre"
      >
        <div className="rounded-2xl border bg-white p-8 text-center">
          Loading Messages...
        </div>
      </ManagementLayout>
    );
  }

  return (
    <ManagementLayout
      title="Messages"
      description="Communicate with your institution"
    >
      <div className="space-y-5 pb-10">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            {success}
          </div>
        )}

        {isPlatformOwner && (
          <div className="rounded-2xl border border-gray-200 bg-white p-4">
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Select Institution
            </label>

            <select
              value={institutionId}
              onChange={(event) => setInstitutionId(event.target.value)}
              className="w-full rounded-xl border border-gray-300 bg-white p-3 text-sm"
            >
              {institutions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b p-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Mailbox
                </h2>
                <p className="text-xs text-gray-500">
                  {unreadCount} unread messages
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowCompose(true);
                  setSelectedUser("");
                  setError("");
                  setSuccess("");
                }}
                disabled={!institutionId || recipients.length === 0}
                className="rounded-xl bg-[#123c35] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                + Compose
              </button>
            </div>

            <div className="grid grid-cols-2 border-b">
              <button
                type="button"
                onClick={() => {
                  setTab("inbox");
                  setSelectedUser("");
                  setShowCompose(false);
                }}
                className={`p-3 text-sm font-semibold ${
                  tab === "inbox"
                    ? "border-b-2 border-[#123c35] text-[#123c35]"
                    : "text-gray-500"
                }`}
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
                className={`p-3 text-sm font-semibold ${
                  tab === "sent"
                    ? "border-b-2 border-[#123c35] text-[#123c35]"
                    : "text-gray-500"
                }`}
              >
                Sent
              </button>
            </div>

            <div className="p-3">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search messages..."
                className="w-full rounded-xl border border-gray-300 p-3 text-sm outline-none focus:border-[#123c35]"
              />
            </div>

            <div className="max-h-[540px] overflow-y-auto">
              {visibleMessages.length === 0 ? (
                <div className="p-8 text-center text-sm text-gray-500">
                  No messages found.
                </div>
              ) : (
                visibleMessages.map((item) => {
                  const otherId =
                    tab === "inbox"
                      ? item.sender_id
                      : item.receiver_id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openConversation(otherId)}
                      className="block w-full border-t p-4 text-left transition hover:bg-gray-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-gray-900">
                          {getPersonName(otherId)}
                        </span>

                        {!item.is_read && tab === "inbox" && (
                          <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-800">
                            New
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-sm font-medium text-gray-700">
                        {item.subject || "No subject"}
                      </p>

                      <p className="mt-1 line-clamp-2 text-xs text-gray-500">
                        {item.message}
                      </p>

                      <p className="mt-2 text-xs text-gray-400">
                        {formatDate(item.created_at)}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          <section className="min-h-[500px] rounded-2xl border border-gray-200 bg-white shadow-sm lg:col-span-2">
            {showCompose ? (
              <div className="p-5 sm:p-7">
                <h2 className="text-xl font-bold text-gray-900">
                  Compose New Message
                </h2>

                <p className="mb-6 mt-1 text-sm text-gray-500">
                  Send a private message to an institution member.
                </p>

                <form onSubmit={sendMessage} className="space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Recipient
                    </label>

                    <select
                      value={recipientId}
                      onChange={(event) =>
                        setRecipientId(event.target.value)
                      }
                      required
                      className="w-full rounded-xl border border-gray-300 bg-white p-3 text-sm"
                    >
                      <option value="">Select a recipient</option>

                      {recipients.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.full_name || "Unnamed user"} —{" "}
                          {person.role || "Member"}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Subject
                    </label>

                    <input
                      value={subject}
                      onChange={(event) => setSubject(event.target.value)}
                      maxLength={200}
                      placeholder="Message subject"
                      className="w-full rounded-xl border border-gray-300 p-3 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Message
                    </label>

                    <textarea
                      value={messageText}
                      onChange={(event) =>
                        setMessageText(event.target.value)
                      }
                      required
                      maxLength={10000}
                      rows={7}
                      placeholder="Write your message..."
                      className="w-full rounded-xl border border-gray-300 p-3 text-sm"
                    />
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="submit"
                      disabled={sending || !recipientId || !messageText.trim()}
                      className="rounded-xl bg-[#123c35] px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {sending ? "Sending..." : "Send Message"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowCompose(false)}
                      className="rounded-xl border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-700"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            ) : selectedUser ? (
              <div className="flex h-full min-h-[500px] flex-col">
                <div className="border-b p-5">
                  <button
                    type="button"
                    onClick={() => setSelectedUser("")}
                    className="mb-3 text-sm font-semibold text-[#123c35] lg:hidden"
                  >
                    ← Back to mailbox
                  </button>

                  <h2 className="text-lg font-bold text-gray-900">
                    {getPersonName(selectedUser)}
                  </h2>

                  <p className="text-xs text-gray-500">
                    Conversation
                  </p>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto bg-gray-50 p-4 sm:p-6">
                  {conversationMessages.length === 0 ? (
                    <p className="py-10 text-center text-sm text-gray-500">
                      No conversation messages yet.
                    </p>
                  ) : (
                    conversationMessages.map((item) => {
                      const mine = item.sender_id === userId;

                      return (
                        <div
                          key={item.id}
                          className={`flex ${
                            mine ? "justify-end" : "justify-start"
                          }`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl p-4 shadow-sm ${
                              mine
                                ? "bg-[#123c35] text-white"
                                : "border border-gray-200 bg-white text-gray-800"
                            }`}
                          >
                            <p className="mb-2 text-xs font-semibold opacity-75">
                              {mine ? "You" : getPersonName(item.sender_id)}
                              {" · "}
                              {formatDate(item.created_at)}
                            </p>

                            {item.subject && (
                              <p className="mb-2 text-sm font-bold">
                                {item.subject}
                              </p>
                            )}

                            <p className="whitespace-pre-wrap break-words text-sm">
                              {item.message}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form
                  onSubmit={sendReply}
                  className="flex gap-2 border-t p-4"
                >
                  <textarea
                    value={replyText}
                    onChange={(event) => setReplyText(event.target.value)}
                    rows={2}
                    maxLength={10000}
                    placeholder="Write a reply..."
                    className="min-w-0 flex-1 resize-none rounded-xl border border-gray-300 p-3 text-sm"
                  />

                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="self-end rounded-xl bg-[#123c35] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {sending ? "..." : "Reply"}
                  </button>
                </form>
              </div>
            ) : (
              <div className="flex min-h-[500px] flex-col items-center justify-center p-8 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-green-50 text-3xl">
                  ✉
                </div>

                <h2 className="text-lg font-bold text-gray-900">
                  Your Messages
                </h2>

                <p className="mt-2 max-w-sm text-sm text-gray-500">
                  Select a message from your mailbox or compose a new message
                  to start a conversation.
                </p>

                <button
                  type="button"
                  onClick={() => setShowCompose(true)}
                  disabled={!institutionId || recipients.length === 0}
                  className="mt-5 rounded-xl bg-[#123c35] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Compose Message
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </ManagementLayout>
  );
}
