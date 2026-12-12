import {
  AiraActionCard,
  AiraCreation,
  AiraProfile,
  AiraReminder,
  ClientTimeContext,
} from "../types";

export const SILENCE_KEYWORDS = [
  "chup",
  "chup ho jao",
  "chup raho",
  "khamosh",
  "be quiet",
  "shut up",
  "stop talking",
  "mute voice",
  "awaz band",
];

export const RESUME_KEYWORDS = [
  "ab bolo",
  "bolo",
  "speak now",
  "unmute voice",
  "talk now",
  "awaz on",
  "wake up",
];

export const WAKE_AIRA_KEYWORDS = [
  "aira",
  "hey aira",
  "ok aira",
  "hello aira",
  "hi aira",
  "suno aira",
  "sunno aira",
];

export function getClientTimeContext(): ClientTimeContext {
  const now = new Date();
  const hour24 = now.getHours();
  let dayPeriod = "Raat / Night";
  if (hour24 >= 5 && hour24 < 12) dayPeriod = "Subah / Morning";
  else if (hour24 >= 12 && hour24 < 17) dayPeriod = "Dopehar / Afternoon";
  else if (hour24 >= 17 && hour24 < 21) dayPeriod = "Shaam / Evening";

  const timeZone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "Local";
  const localString = now.toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  return {
    localString,
    timeZone,
    dayPeriod,
    hour24,
  };
}

export function isSilenceCommand(input: string): boolean {
  const lower = input.trim().toLowerCase();
  if (!lower) return false;
  return SILENCE_KEYWORDS.some((kw) => lower === kw || lower.includes(kw));
}

export function isResumeOrWakeCommand(input: string): boolean {
  const lower = input.trim().toLowerCase();
  if (!lower) return false;
  return (
    RESUME_KEYWORDS.some((kw) => lower === kw || lower.includes(kw)) ||
    WAKE_AIRA_KEYWORDS.some((kw) => lower === kw || lower.includes(kw))
  );
}

const WEB_APP_TARGETS: Array<{
  keywords: string[];
  label: string;
  url: string;
}> = [
  { keywords: ["youtube", "yt"], label: "YouTube", url: "https://www.youtube.com" },
  { keywords: ["whatsapp", "wa"], label: "WhatsApp Web", url: "https://web.whatsapp.com" },
  { keywords: ["gmail", "email", "mail"], label: "Gmail", url: "https://mail.google.com" },
  { keywords: ["instagram", "insta"], label: "Instagram", url: "https://www.instagram.com" },
  { keywords: ["maps", "google maps"], label: "Google Maps", url: "https://maps.google.com" },
  { keywords: ["spotify", "music"], label: "Spotify", url: "https://open.spotify.com" },
];

export function parseAiraCommand(
  rawText: string,
  profile: AiraProfile
): AiraActionCard | undefined {
  const lower = rawText.trim().toLowerCase();
  if (!lower) return undefined;

  if (
    lower.includes("close friend") ||
    lower.includes("prime contact") ||
    (profile.primeName &&
      lower.includes("call") &&
      lower.includes(profile.primeName.toLowerCase()))
  ) {
    const cleanNum = profile.primePhone.replace(/[^+\d]/g, "");
    return {
      type: "call_prime",
      label: profile.primeName
        ? `Call ${profile.primeName}`
        : "Prime Contact Call",
      detail: profile.primePhone
        ? `Ready to dial ${profile.primePhone}`
        : "Set a Prime Contact number in Settings to dial directly",
      href: cleanNum ? `tel:${cleanNum}` : undefined,
    };
  }

  if (
    lower.includes("kholo") ||
    lower.startsWith("open ") ||
    lower.includes("launch ") ||
    WEB_APP_TARGETS.some((app) => app.keywords.some((kw) => lower === kw))
  ) {
    for (const app of WEB_APP_TARGETS) {
      if (app.keywords.some((kw) => lower.includes(kw))) {
        return {
          type: "open_app",
          label: `Open ${app.label}`,
          detail: "Web shortcut matched via Aira CommandParser",
          href: app.url,
        };
      }
    }
  }

  if (
    lower.includes("volume") ||
    lower.includes("torch") ||
    lower.includes("flashlight") ||
    lower.includes("wifi") ||
    lower.includes("bluetooth")
  ) {
    return {
      type: "device_control",
      label: "Android Device Action",
      detail:
        "Hardware controls (Volume, Torch, Wi-Fi, Auto-Answer) run natively in the Aira Android APK.",
    };
  }

  return undefined;
}

export function extractAiraNotesFromText(raw: string): {
  cleanText: string;
  notes: AiraCreation[];
  reminders: AiraReminder[];
} {
  const notes: AiraCreation[] = [];
  const reminders: AiraReminder[] = [];
  const noteRegex =
    /<AIRA_NOTE\s+title="([^"]*)"(?:\s+category="([^"]*)")?\s*>([\s\S]*?)<\/AIRA_NOTE>/gi;
  const remRegex =
    /<AIRA_REMINDER(?:\s+minutes="([^"]*)")?\s*>([\s\S]*?)<\/AIRA_REMINDER>/gi;

  let cleanText = raw.replace(
    noteRegex,
    (_match, title: string, category: string, content: string) => {
      const cleanContent = (content || "").trim();
      if (cleanContent) {
        notes.push({
          id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: (title || "Aira Creation").trim(),
          category: (category || "note").trim(),
          content: cleanContent,
          createdAt: Date.now(),
        });
      }
      return "";
    }
  );

  cleanText = cleanText.replace(
    remRegex,
    (_match, minutesStr: string, title: string) => {
      const mins = Math.max(0.25, Number(minutesStr) || 5);
      const cleanTitle = (title || "Aira Reminder").trim();
      if (cleanTitle) {
        reminders.push({
          id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: cleanTitle,
          triggerAt: Date.now() + Math.round(mins * 60 * 1000),
          done: false,
        });
      }
      return "";
    }
  );

  return { cleanText: cleanText.trim(), notes, reminders };
}

