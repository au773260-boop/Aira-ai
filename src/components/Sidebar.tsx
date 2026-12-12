import { useState } from "react";
import {
  MessageSquarePlus,
  Search,
  Trash2,
  X,
  Volume2,
  SlidersHorizontal,
  Settings,
  FileText,
  Copy,
  Check,
  BellRing,
} from "lucide-react";
import {
  AiraCreation,
  AiraMode,
  AiraReminder,
  Conversation,
  MODE_OPTIONS,
  VOICE_OPTIONS,
  VoiceOption,
} from "../types";

interface SidebarProps {
  conversations: Conversation[];
  creations: AiraCreation[];
  reminders: AiraReminder[];
  activeId: string;
  mode: AiraMode;
  voice: VoiceOption;
  isOpen: boolean;
  onClose: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  onDeleteCreation: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onChangeMode: (mode: AiraMode) => void;
  onChangeVoice: (voice: VoiceOption) => void;
  onOpenSettings: () => void;
}

export const EMBLEM_SRC =
  "/src/assets/images/aira_studio_emblem_1797091926039.jpg";

export function Sidebar({
  conversations,
  creations,
  reminders,
  activeId,
  mode,
  voice,
  isOpen,
  onClose,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onDeleteCreation,
  onDeleteReminder,
  onChangeMode,
  onChangeVoice,
  onOpenSettings,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [tab, setTab] = useState<"chats" | "creations">("chats");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const filtered = conversations.filter((conv) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      conv.title.toLowerCase().includes(q) ||
      conv.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  });

  const filteredCreations = creations.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.content.toLowerCase().includes(q)
    );
  });

  const formatRelativeTime = (ts: number) => {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(ts).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  };

  const handleCopyCreation = async (item: AiraCreation) => {
    try {
      await navigator.clipboard.writeText(`${item.title}\n\n${item.content}`);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore
    }
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[2px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[272px] shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out dark:border-rose-950/40 dark:bg-[#0D1018] lg:static lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Conversations, creations and preferences"
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-4 dark:border-rose-950/40">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="flex items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF1744]"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-rose-900/60 dark:bg-[#141824]">
              {!imgFailed ? (
                <img
                  src={EMBLEM_SRC}
                  alt="Aira emblem"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-display text-sm font-bold text-[#FF1744]">
                  A
                </span>
              )}
            </div>
            <span className="shrink-0 whitespace-nowrap font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Aira
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* New Chat + Tab Switcher + Search */}
        <div className="space-y-2.5 p-3">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#FF1744] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF1744] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0D1018]"
          >
            <MessageSquarePlus className="h-4 w-4 shrink-0" />
            <span>New session</span>
          </button>

          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#141824]">
            <button
              type="button"
              onClick={() => setTab("chats")}
              className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                tab === "chats"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-rose-950/60 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Chats ({conversations.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("creations")}
              className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                tab === "creations"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-rose-950/60 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Vault ({creations.length + reminders.length})
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                tab === "chats" ? "Search chats..." : "Search notes & drafts..."
              }
              aria-label="Search sidebar"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#FF1744] focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#141824] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#FF1744]"
            />
          </div>
        </div>

        {/* Chats or Creations + Reminders List */}
        <div className="flex-1 overflow-y-auto px-2 pb-3">
          {tab === "chats" ? (
            <>
              <div className="px-2 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Recent conversations
              </div>

              {filtered.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {searchQuery
                    ? "No matching conversations."
                    : "Your conversations with Aira will appear here."}
                </div>
              ) : (
                <ul className="space-y-0.5">
                  {filtered.map((conv) => {
                    const isActive = conv.id === activeId;
                    return (
                      <li key={conv.id} className="group relative">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onClose();
                          }}
                          className={`flex w-full flex-col rounded-lg px-2.5 py-2 pr-8 text-left transition-colors ${
                            isActive
                              ? "bg-slate-100 text-slate-900 dark:bg-rose-950/35 dark:text-white"
                              : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/40"
                          }`}
                        >
                          <span className="truncate text-[13px] font-medium leading-snug">
                            {conv.title || "New conversation"}
                          </span>
                          <span className="mt-0.5 flex items-center gap-1.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            <span className="capitalize">{conv.mode}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatRelativeTime(conv.updatedAt)}</span>
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteConversation(conv.id);
                          }}
                          aria-label={`Delete ${conv.title}`}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 opacity-0 transition-opacity hover:bg-slate-200/70 hover:text-red-600 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-slate-700 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : (
            <div className="space-y-3">
              {reminders.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Scheduled reminders
                  </div>
                  <ul className="space-y-1.5 px-1">
                    {reminders.map((rem) => (
                      <li
                        key={rem.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-rose-200/70 bg-rose-50/40 px-2.5 py-2 dark:border-rose-950/60 dark:bg-[#141824]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <BellRing className="h-3 w-3 shrink-0 text-[#FF1744]" />
                            <span
                              className={`truncate text-xs font-medium ${
                                rem.done
                                  ? "line-through text-slate-400"
                                  : "text-slate-900 dark:text-white"
                              }`}
                            >
                              {rem.title}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                            {rem.done
                              ? "Triggered"
                              : new Date(rem.triggerAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteReminder(rem.id)}
                          aria-label={`Delete reminder ${rem.title}`}
                          className="rounded p-1 text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <div className="px-2 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Aira autonomous notes &amp; drafts
                </div>

                {filteredCreations.length === 0 ? (
                  <div className="px-3 py-5 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Ask Aira to create a daily plan, note, or message draft — she saves her creations here automatically.
                  </div>
                ) : (
                  <ul className="space-y-2 px-1">
                    {filteredCreations.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-[#141824]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <FileText className="h-3.5 w-3.5 shrink-0 text-[#FF1744]" />
                            <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {item.title}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopyCreation(item)}
                              aria-label={`Copy ${item.title}`}
                              className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                            >
                              {copiedId === item.id ? (
                                <Check className="h-3 w-3 text-emerald-500" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCreation(item.id)}
                              aria-label={`Delete ${item.title}`}
                              className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-red-600 dark:hover:bg-slate-800 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                          {item.content}
                        </p>
                        <div className="mt-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                          {item.category} · {formatRelativeTime(item.createdAt)}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Mode, Voice & Settings */}
        <div className="space-y-3 border-t border-slate-200/80 p-3 dark:border-rose-950/40">
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Aira personality</span>
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#141824]">
              {MODE_OPTIONS.map((opt) => {
                const selected = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeMode(opt.id)}
                    title={opt.description}
                    className={`truncate whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "bg-white text-slate-900 shadow-xs dark:bg-rose-950/60 dark:text-white"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="aira-voice-select"
              className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Voice profile</span>
            </label>
            <select
              id="aira-voice-select"
              value={voice}
              onChange={(e) => onChangeVoice(e.target.value as VoiceOption)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#FF1744] focus:outline-none dark:border-slate-800 dark:bg-[#141824] dark:text-slate-100"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.tone}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-[#141824] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Settings &amp; Android APK</span>
          </button>
        </div>
      </aside>
    </>
  );
}

