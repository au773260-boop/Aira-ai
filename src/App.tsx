import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Menu,
  Moon,
  Sun,
  ArrowRight,
  MessageSquare,
  Download,
  MapPin,
  AlertTriangle,
  X,
} from "lucide-react";
import {
  AiraCreation,
  AiraLocation,
  AiraMode,
  AiraProfile,
  AiraReminder,
  ChatMessage,
  Conversation,
  GroundingSource,
  LiveTranscriptItem,
  MODE_OPTIONS,
  MediaAttachment,
  NamazSchedule,
  NearbyMosque,
  VoiceOption,
} from "./types";
import { EMBLEM_SRC, Sidebar } from "./components/Sidebar";
import { MessageBubble } from "./components/MessageBubble";
import { Composer } from "./components/Composer";
import { LiveVoicePanel } from "./components/LiveVoicePanel";
import { SettingsModal } from "./components/SettingsModal";
import {
  extractAiraNotesFromText,
  getClientTimeContext,
  isResumeOrWakeCommand,
  isSilenceCommand,
  parseAiraCommand,
} from "./utils/commandParser";

const STORAGE_CONVS_KEY = "aira_conversations_v1";
const STORAGE_CREATIONS_KEY = "aira_creations_v1";
const STORAGE_REMINDERS_KEY = "aira_reminders_v1";
const STORAGE_THEME_KEY = "aira_theme_v1";
const STORAGE_VOICE_KEY = "aira_voice_v1";
const STORAGE_PROFILE_KEY = "aira_profile_v1";

const STARTER_PROMPTS: Array<{
  title: string;
  subtitle: string;
  prompt: string;
  mode: AiraMode;
}> = [
  {
    title: "Namaz Time & Nearest Masjid",
    subtitle: "Prayer timings + live GPS mosque & safar duration",
    prompt:
      "Aira abhi ka time, agli Namaz aur meri live location ke qareeb sabse nazdeek Masjid aur paidal/drive safar batao.",
    mode: "everyday",
  },
  {
    title: "Live Weather & News Briefing",
    subtitle: "Real-time GPS weather + latest headlines",
    prompt:
      "Aira mere area ka live mausam aur aaj ki top breaking news check karke natural andaaz mein briefing do.",
    mode: "everyday",
  },
  {
    title: "Parallel Plan, Reminder & Talk",
    subtitle: "Run multiple background tasks simultaneously",
    prompt:
      "Aira mere liye aaj ke kaam ka ek smart action plan banao aur 5 minute baad paani peene ka reminder bhi set karo.",
    mode: "focus",
  },
  {
    title: "Playful Human Companion",
    subtitle: "Warm, charming, expressive Roman Urdu conversation",
    prompt:
      "Aira abhi kya time hua hai aur aaj kis tarah ka mood hai tumhara? Thodi si pyari aur masti bhari baat karo.",
    mode: "everyday",
  },
];

function createEmptyConversation(mode: AiraMode = "everyday"): Conversation {
  return {
    id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: "New conversation",
    mode,
    messages: [],
    updatedAt: Date.now(),
  };
}

function loadInitialConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_CONVS_KEY);
    if (!raw) return [createEmptyConversation()];
    const parsed = JSON.parse(raw) as Conversation[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Ignore storage parse failure
  }
  return [createEmptyConversation()];
}

function loadInitialCreations(): AiraCreation[] {
  try {
    const raw = localStorage.getItem(STORAGE_CREATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AiraCreation[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialReminders(): AiraReminder[] {
  try {
    const raw = localStorage.getItem(STORAGE_REMINDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AiraReminder[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialProfile(): AiraProfile {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiraProfile>;
      return {
        userName: parsed.userName || "",
        primeName: parsed.primeName || "",
        primePhone: parsed.primePhone || "",
        namazAutoWake: parsed.namazAutoWake !== false,
      };
    }
  } catch {
    // Ignore
  }
  return { userName: "", primeName: "", primePhone: "", namazAutoWake: true };
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(
    loadInitialConversations
  );
  const [creations, setCreations] = useState<AiraCreation[]>(
    loadInitialCreations
  );
  const [reminders, setReminders] = useState<AiraReminder[]>(
    loadInitialReminders
  );
  const [activeId, setActiveId] = useState<string>(() => {
    const initial = loadInitialConversations();
    return initial[0].id;
  });
  const [voice, setVoice] = useState<VoiceOption>(() => {
    const saved = localStorage.getItem(STORAGE_VOICE_KEY) as VoiceOption | null;
    return saved || "Zephyr";
  });
  const [profile, setProfile] = useState<AiraProfile>(loadInitialProfile);
  const [location, setLocation] = useState<AiraLocation | null>(null);
  const [namazSchedule, setNamazSchedule] = useState<NamazSchedule | null>(
    null
  );
  const [nearbyMosques, setNearbyMosques] = useState<NearbyMosque[]>([]);
  const [wakeupEvent, setWakeupEvent] = useState<{
    id: string;
    speechPrompt: string;
    displayText: string;
  } | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  // Default to Deep Obsidian Dark theme matching Lia/Aira Crimson aesthetic
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    return saved ? saved === "dark" : true;
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Voice-First default experience
  const [isVoiceMode, setIsVoiceMode] = useState(true);
  const [isChatVoiceMuted, setIsChatVoiceMuted] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(
    null
  );
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const remindersRef = useRef<AiraReminder[]>(reminders);
  const activeConvIdRef = useRef<string>(activeId);
  const isChatVoiceMutedRef = useRef<boolean>(isChatVoiceMuted);
  const voiceRef = useRef<VoiceOption>(voice);
  const profileRef = useRef<AiraProfile>(profile);
  const locationRef = useRef<AiraLocation | null>(location);
  const namazScheduleRef = useRef<NamazSchedule | null>(namazSchedule);
  const isVoiceModeRef = useRef<boolean>(isVoiceMode);
  const failedMapsKeyRef = useRef<string | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeId) || conversations[0];

  useEffect(() => {
    remindersRef.current = reminders;
    try {
      localStorage.setItem(STORAGE_REMINDERS_KEY, JSON.stringify(reminders));
    } catch {
      // Ignore
    }
  }, [reminders]);

  useEffect(() => {
    activeConvIdRef.current = activeConversation.id;
  }, [activeConversation.id]);

  useEffect(() => {
    isChatVoiceMutedRef.current = isChatVoiceMuted;
  }, [isChatVoiceMuted]);

  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  useEffect(() => {
    namazScheduleRef.current = namazSchedule;
  }, [namazSchedule]);

  useEffect(() => {
    isVoiceModeRef.current = isVoiceMode;
  }, [isVoiceMode]);

  // Top-level Google Maps Quota Exceeded listener
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener("gmp-quota-exceeded", onQuota);
    return () => window.removeEventListener("gmp-quota-exceeded", onQuota);
  }, []);

  const requestLiveLocation = useCallback(() => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          updatedAt: Date.now(),
        });
      },
      () => {
        // Ignore user denial / unavailable cleanly
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }, []);

  // Silently fetch live GPS if already permitted
  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((res) => {
          if (res.state === "granted") {
            requestLiveLocation();
          }
        })
        .catch(() => {});
    }
  }, [requestLiveLocation]);

  // Fetch today's Namaz prayer timings automatically when live GPS is available
  useEffect(() => {
    if (!location) return;
    let cancelled = false;
    const lat = location.latitude;
    const lng = location.longitude;

    fetch(`/api/namaz-times?lat=${lat}&lng=${lng}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: NamazSchedule | null) => {
        if (!cancelled && data?.prayers?.length) {
          setNamazSchedule(data);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [location]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
      localStorage.setItem(STORAGE_THEME_KEY, "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem(STORAGE_THEME_KEY, "light");
    }
  }, [isDark]);

  useEffect(() => {
    localStorage.setItem(STORAGE_VOICE_KEY, voice);
  }, [voice]);

  useEffect(() => {
    localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CREATIONS_KEY, JSON.stringify(creations));
    } catch {
      // Ignore
    }
  }, [creations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(conversations));
    } catch {
      try {
        const compact = conversations.map((c) => ({
          ...c,
          messages: c.messages.map((m) => ({ ...m, media: undefined })),
        }));
        localStorage.setItem(STORAGE_CONVS_KEY, JSON.stringify(compact));
      } catch {
        // Ignore
      }
    }
  }, [conversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages.length, isStreaming]);

  const stopAudioPlayback = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.src = "";
      activeAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
    setLoadingAudioId(null);
  }, []);

  useEffect(() => {
    return () => {
      stopAudioPlayback();
      abortControllerRef.current?.abort();
    };
  }, [stopAudioPlayback]);

  const handleDownloadAndroidProject = useCallback(async () => {
    try {
      const res = await fetch("/api/android-export");
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "AIRA-Android-Project.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      alert("Could not download Android project ZIP. Please try again.");
    }
  }, []);

  const handleToggleSpeak = useCallback(
    async (message: ChatMessage) => {
      if (speakingMessageId === message.id || loadingAudioId === message.id) {
        stopAudioPlayback();
        return;
      }
      if (isChatVoiceMuted) {
        setIsChatVoiceMuted(false);
      }

      stopAudioPlayback();
      setLoadingAudioId(message.id);

      try {
        const response = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: message.text,
            voiceName: voiceRef.current,
          }),
        });
        const data = (await response.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };
        if (!response.ok || !data.audioBase64) {
          throw new Error(data.error || "Failed to generate voice audio.");
        }

        const audio = new Audio(
          `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`
        );
        activeAudioRef.current = audio;
        setLoadingAudioId(null);
        setSpeakingMessageId(message.id);

        audio.onended = () => {
          if (activeAudioRef.current === audio) {
            stopAudioPlayback();
          }
        };
        audio.onerror = () => {
          stopAudioPlayback();
        };

        await audio.play();
      } catch {
        // Fallback to browser female SpeechSynthesis if Gemini TTS quota hits 429
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          const cleanSpeech = message.text
            .replace(/<AIRA_NOTE[\s\S]*?<\/AIRA_NOTE>/gi, "")
            .replace(/<AIRA_REMINDER[\s\S]*?<\/AIRA_REMINDER>/gi, "")
            .replace(/[*_`#>~]/g, "")
            .trim();
          if (cleanSpeech) {
            const utter = new SpeechSynthesisUtterance(cleanSpeech);
            const voices = window.speechSynthesis.getVoices();
            const female = voices.find((v) =>
              /female|samantha|zira|victoria|google.*uk|heera|neerja|aria/i.test(
                v.name
              )
            );
            if (female) utter.voice = female;
            utter.pitch = 1.08;
            utter.rate = 0.98;
            utter.onend = () => stopAudioPlayback();
            utter.onerror = () => stopAudioPlayback();
            setLoadingAudioId(null);
            setSpeakingMessageId(message.id);
            window.speechSynthesis.speak(utter);
            return;
          }
        }
        stopAudioPlayback();
      }
    },
    [isChatVoiceMuted, loadingAudioId, speakingMessageId, stopAudioPlayback]
  );

  const fetchNearbyMosquesOnce = useCallback(
    async (lat: number, lng: number): Promise<NearbyMosque[]> => {
      const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
      if (failedMapsKeyRef.current === key) return [];

      try {
        const resp = await fetch(`/api/nearby-mosques?lat=${lat}&lng=${lng}`);
        const json = (await resp.json().catch(() => ({}))) as {
          mosques?: NearbyMosque[];
          quotaExceeded?: boolean;
          error?: string;
        };
        if (resp.status === 429 || json.quotaExceeded) {
          failedMapsKeyRef.current = key;
          window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
          return [];
        }
        if (!resp.ok) {
          failedMapsKeyRef.current = key;
          return [];
        }
        const list = Array.isArray(json.mosques) ? json.mosques : [];
        if (list.length > 0) setNearbyMosques(list);
        return list;
      } catch {
        return [];
      }
    },
    []
  );

  const triggerNamazWakeup = useCallback(
    async (prayerLabel?: string, prayerTime12?: string, isManualTest = false) => {
      const userLabel = profileRef.current.userName?.trim() || "yaar";
      const timeCtx = getClientTimeContext();
      const nowTimeOnly = new Date().toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });

      let activeLoc = locationRef.current;
      if (!activeLoc && "geolocation" in navigator) {
        activeLoc = await new Promise<AiraLocation | null>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const found = {
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                updatedAt: Date.now(),
              };
              setLocation(found);
              resolve(found);
            },
            () => resolve(null),
            { enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 }
          );
        });
      }

      let schedule = namazScheduleRef.current;
      let mosques: NearbyMosque[] = [];

      if (activeLoc) {
        const [freshSchedule, foundMosques] = await Promise.all([
          !schedule
            ? fetch(
                `/api/namaz-times?lat=${activeLoc.latitude}&lng=${activeLoc.longitude}`
              )
                .then((r) => (r.ok ? (r.json() as Promise<NamazSchedule>) : null))
                .catch(() => null)
            : Promise.resolve(schedule),
          fetchNearbyMosquesOnce(activeLoc.latitude, activeLoc.longitude),
        ]);
        if (freshSchedule) {
          schedule = freshSchedule;
          setNamazSchedule(freshSchedule);
        }
        mosques = foundMosques;
      }

      const activePrayer =
        prayerLabel || schedule?.nextPrayer.urduName || "Namaz";
      const activePrayerTime =
        prayerTime12 || schedule?.nextPrayer.time12 || nowTimeOnly;
      const topMosque = mosques[0];

      let wakeText = "";
      if (!activeLoc) {
        wakeText = `Uth jao ${userLabel}... abhi ${nowTimeOnly} ho rahe hain aur ${activePrayer} (${activePrayerTime}) ka waqt hai. Apna GPS on kar do taake main aapke bilkul qareeb Masjid aur paidal/drive safar bhi check kar sakoon.`;
      } else if (topMosque) {
        const distPart = topMosque.distanceText
          ? `${topMosque.distanceText} door `
          : "";
        const safarPart = topMosque.walkDurationText
          ? `paidal sirf ${topMosque.walkDurationText}`
          : topMosque.driveDurationText
          ? `drive par ${topMosque.driveDurationText}`
          : "qareeb";
        const driveExtra =
          topMosque.walkDurationText && topMosque.driveDurationText
            ? ` (aur drive se ${topMosque.driveDurationText})`
            : "";
        wakeText = isManualTest
          ? `Suno ${userLabel}, abhi ${timeCtx.dayPeriod} ke ${nowTimeOnly} ho rahe hain... agli Namaz **${activePrayer}** hai (${activePrayerTime} par). Aapki live location se sabse qareeb **${topMosque.name}** hai — takreeban ${distPart}${safarPart} ka safar hai${driveExtra}. Chalein wuzu ki tayari kar lein?`
          : `Uth jao ${userLabel}, abhi ${nowTimeOnly} ho rahe hain aur **${activePrayer}** ki Namaz ka waqt ho gaya hai (${activePrayerTime})! Aapki live location se sabse qareeb **${topMosque.name}** hai — ${distPart}${safarPart} ka safar hai${driveExtra}. Main ne rasta aur map neeche laga diya hai.`;
      } else {
        wakeText = `Uth jao ${userLabel}, abhi ${nowTimeOnly} ho rahe hain aur **${activePrayer}** (${activePrayerTime}) ki Namaz ka waqt ho gaya hai. Chalein Namaz ke liye uth jayein.`;
      }

      // Wake up Aira out of silent mode
      setIsChatVoiceMuted(false);

      const now = Date.now();
      const wakeMsg: ChatMessage = {
        id: `namaz_wake_${now}`,
        role: "assistant",
        text: wakeText,
        createdAt: now,
        namazSchedule: schedule || undefined,
        mosques: mosques.length > 0 ? mosques : undefined,
      };

      const targetConvId = activeConvIdRef.current;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? {
                ...c,
                updatedAt: now,
                messages: [...c.messages, wakeMsg],
              }
            : c
        )
      );

      setWakeupEvent({
        id: `wake_${now}`,
        displayText: wakeText.replace(/\*\*/g, ""),
        speechPrompt: `Namaz wake-up alert! Speak this warmly, affectionately, and naturally aloud in Roman Urdu as Aira right now (do not use markdown): ${wakeText.replace(
          /\*\*/g,
          ""
        )}`,
      });

      if (!isVoiceModeRef.current) {
        void handleToggleSpeak(wakeMsg);
      } else {
        // Also speak via TTS/SpeechSynthesis if LiveVoicePanel is idle (not connected yet)
        void handleToggleSpeak(wakeMsg);
      }
    },
    [fetchNearbyMosquesOnce, handleToggleSpeak]
  );

  // Proactive Autonomous Background Engine: checks due reminders + exact Namaz auto-wakeup every 15s
  useEffect(() => {
    const intervalId = setInterval(() => {
      const now = Date.now();
      const due = remindersRef.current.filter(
        (r) => !r.done && r.triggerAt <= now
      );
      if (due.length > 0) {
        const dueIds = new Set(due.map((r) => r.id));
        setReminders((prev) =>
          prev.map((r) => (dueIds.has(r.id) ? { ...r, done: true } : r))
        );

        const userLabel = profileRef.current.userName?.trim() || "yaar";
        for (const rem of due) {
          const remMsg: ChatMessage = {
            id: `proactive_${rem.id}_${now}`,
            role: "assistant",
            text: `Suno ${userLabel}, waqt ho gaya hai: **${rem.title}** — maine yaad dila diya taake miss na ho.`,
            createdAt: now,
          };
          const targetConvId = activeConvIdRef.current;
          setConversations((prev) =>
            prev.map((c) =>
              c.id === targetConvId
                ? {
                    ...c,
                    updatedAt: now,
                    messages: [...c.messages, remMsg],
                  }
                : c
            )
          );
          if (!isChatVoiceMutedRef.current) {
            void handleToggleSpeak(remMsg);
          }
        }
      }

      // Check automatic Namaz Wake-Up if enabled (default ON)
      const schedule = namazScheduleRef.current;
      if (
        schedule &&
        profileRef.current.namazAutoWake !== false &&
        locationRef.current
      ) {
        const nowDate = new Date();
        const hh = String(nowDate.getHours()).padStart(2, "0");
        const mm = String(nowDate.getMinutes()).padStart(2, "0");
        const currentHHMM = `${hh}:${mm}`;
        const dateKey = `${nowDate.getFullYear()}-${
          nowDate.getMonth() + 1
        }-${nowDate.getDate()}`;

        for (const slot of schedule.prayers) {
          if (slot.time24 === currentHHMM) {
            const firedKey = `aira_namaz_fired_${dateKey}_${slot.name}`;
            if (!localStorage.getItem(firedKey)) {
              localStorage.setItem(firedKey, "1");
              void triggerNamazWakeup(slot.urduName, slot.time12, false);
              break;
            }
          }
        }
      }
    }, 15000);

    return () => clearInterval(intervalId);
  }, [handleToggleSpeak, triggerNamazWakeup]);

  const handleCreationAdded = useCallback((creation: AiraCreation) => {
    setCreations((prev) => [creation, ...prev.slice(0, 49)]);
  }, []);

  const handleReminderAdded = useCallback((reminder: AiraReminder) => {
    setReminders((prev) => [reminder, ...prev.slice(0, 49)]);
  }, []);

  const handleDeleteCreation = (id: string) => {
    setCreations((prev) => prev.filter((c) => c.id !== id));
  };

  const handleDeleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const handleNewChat = () => {
    stopAudioPlayback();
    setIsVoiceMode(false);
    if (activeConversation && activeConversation.messages.length === 0) {
      return;
    }
    const fresh = createEmptyConversation(
      activeConversation?.mode || "everyday"
    );
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
  };

  const handleDeleteConversation = (id: string) => {
    if (id === activeId) {
      stopAudioPlayback();
    }
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptyConversation();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (id === activeId) {
        setActiveId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleChangeMode = (mode: AiraMode) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === activeConversation.id ? { ...c, mode } : c))
    );
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  };

  const handleSend = async (
    text: string,
    media?: MediaAttachment,
    overrideMode?: AiraMode
  ) => {
    if (isStreaming) return;
    stopAudioPlayback();

    if (isSilenceCommand(text)) {
      setIsChatVoiceMuted(true);
    } else if (isChatVoiceMuted && isResumeOrWakeCommand(text)) {
      setIsChatVoiceMuted(false);
    }

    const targetId = activeConversation.id;
    const activeMode = overrideMode || activeConversation.mode;
    const matchedAction = parseAiraCommand(text, profile);

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: "user",
      text,
      createdAt: Date.now(),
      media: media
        ? {
            kind: media.kind,
            data: media.data,
            mimeType: media.mimeType,
            previewUrl: media.previewUrl,
            name: media.name,
          }
        : undefined,
    };

    const assistantMsgId = `msg_${Date.now()}_a`;
    const placeholderAssistant: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      text: "",
      createdAt: Date.now(),
      action: matchedAction,
    };

    const historyForRequest = [...activeConversation.messages, userMsg].map(
      (m) => ({
        role: m.role,
        text: m.text,
        media: m.media
          ? { data: m.media.data, mimeType: m.media.mimeType }
          : undefined,
      })
    );

    const derivedTitle =
      activeConversation.messages.length === 0
        ? (
            text ||
            (media?.kind === "video" ? "Screen recording" : "Screenshot")
          ).slice(0, 44)
        : activeConversation.title;

    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetId
          ? {
              ...c,
              title: derivedTitle,
              mode: activeMode,
              updatedAt: Date.now(),
              messages: [...c.messages, userMsg, placeholderAssistant],
            }
          : c
      )
    );

    setIsStreaming(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: historyForRequest,
          mode: activeMode,
          profile,
          clientTime: getClientTimeContext(),
          location: location
            ? {
                latitude: location.latitude,
                longitude: location.longitude,
                label: location.label,
              }
            : undefined,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errText = "Unable to reach Aira right now.";
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson.error) errText = errJson.error;
        } catch {
          // ignore
        }
        throw new Error(errText);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("Streaming response is unavailable.");
      }

      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      let streamedSources: GroundingSource[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payloadStr = trimmed.slice(5).trim();
          if (!payloadStr) continue;
          try {
            const payload = JSON.parse(payloadStr) as {
              text?: string;
              sources?: GroundingSource[];
              namazSchedule?: NamazSchedule;
              mosques?: NearbyMosque[];
              mapsQuotaExceeded?: boolean;
              done?: boolean;
              error?: string;
            };
            if (payload.error) {
              throw new Error(payload.error);
            }
            if (payload.mapsQuotaExceeded) {
              window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
            }
            if (payload.namazSchedule) {
              setNamazSchedule(payload.namazSchedule);
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === targetId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, namazSchedule: payload.namazSchedule }
                            : m
                        ),
                      }
                    : c
                )
              );
            }
            if (payload.mosques && Array.isArray(payload.mosques)) {
              setNearbyMosques(payload.mosques);
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === targetId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, mosques: payload.mosques }
                            : m
                        ),
                      }
                    : c
                )
              );
            }
            if (payload.sources && Array.isArray(payload.sources)) {
              streamedSources = payload.sources;
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === targetId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, sources: streamedSources }
                            : m
                        ),
                      }
                    : c
                )
              );
            }
            if (payload.text) {
              accumulated += payload.text;
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === targetId
                    ? {
                        ...c,
                        updatedAt: Date.now(),
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, text: accumulated }
                            : m
                        ),
                      }
                    : c
                )
              );
            }
          } catch (parseErr) {
            if (
              parseErr instanceof Error &&
              parseErr.message !== "Unexpected end of JSON input"
            ) {
              throw parseErr;
            }
          }
        }
      }

      if (accumulated.trim()) {
        const { cleanText, notes, reminders: parsedReminders } =
          extractAiraNotesFromText(accumulated);
        if (notes.length > 0) {
          notes.forEach((n) => handleCreationAdded(n));
        }
        if (parsedReminders.length > 0) {
          parsedReminders.forEach((r) => handleReminderAdded(r));
        }
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          text: cleanText || accumulated,
                          ...(streamedSources.length > 0
                            ? { sources: streamedSources }
                            : {}),
                        }
                      : m
                  ),
                }
              : c
          )
        );
      } else {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          text: "I didn't receive a response. Please try asking again.",
                          isError: true,
                        }
                      : m
                  ),
                }
              : c
          )
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // User stopped streaming cleanly
      } else {
        const messageText =
          err instanceof Error ? err.message : "Something went wrong.";
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          text: m.text
                            ? `${m.text}\n\n${messageText}`
                            : messageText,
                          isError: !m.text,
                        }
                      : m
                  ),
                }
              : c
          )
        );
      }
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleTestIncomingCall = () => {
    setIsVoiceMode(false);
    const caller = profile.primeName || "Hamza";
    const honorific = profile.userName || "Sir";
    const callMessage: ChatMessage = {
      id: `call_${Date.now()}`,
      role: "assistant",
      text: `${honorific}, **${caller}** ka call aa raha hai... agar aap chahein toh main khud pick karke baat kar loon, aur agar aap khud pick karenge toh main foran chup ho jaungi.`,
      createdAt: Date.now(),
      action: profile.primePhone
        ? {
            type: "call_prime",
            label: `Incoming Call: ${caller}`,
            detail: profile.primePhone,
            href: `tel:${profile.primePhone.replace(/[^+\d]/g, "")}`,
          }
        : undefined,
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              updatedAt: Date.now(),
              messages: [...c.messages, callMessage],
            }
          : c
      )
    );
    if (!isChatVoiceMuted) {
      void handleToggleSpeak(callMessage);
    }
  };

  const handleEndVoiceCall = (transcripts: LiveTranscriptItem[]) => {
    setIsVoiceMode(false);
    if (transcripts.length === 0) return;

    const targetId = activeConversation.id;
    const mapped: ChatMessage[] = transcripts.map((t, idx) => ({
      id: `voice_${Date.now()}_${idx}`,
      role: t.role,
      text: t.text,
      createdAt: t.timestamp,
    }));

    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetId
          ? {
              ...c,
              title:
                c.messages.length === 0
                  ? transcripts[0].text.slice(0, 44) || "Voice conversation"
                  : c.title,
              updatedAt: Date.now(),
              messages: [...c.messages, ...mapped],
            }
          : c
      )
    );
  };

  const activeModeLabel =
    MODE_OPTIONS.find((m) => m.id === activeConversation?.mode)?.label ||
    "Companion";

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F7F8FA] text-slate-900 dark:bg-[#090B11] dark:text-slate-100">
      <Sidebar
        conversations={conversations}
        creations={creations}
        reminders={reminders}
        activeId={activeConversation.id}
        mode={activeConversation.mode}
        voice={voice}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onSelectConversation={(id) => {
          stopAudioPlayback();
          setIsVoiceMode(false);
          setActiveId(id);
        }}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        onDeleteCreation={handleDeleteCreation}
        onDeleteReminder={handleDeleteReminder}
        onChangeMode={handleChangeMode}
        onChangeVoice={setVoice}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-sm dark:border-rose-950/40 dark:bg-[#0D1018]/90 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="max-w-[160px] truncate font-display font-semibold text-slate-900 dark:text-white sm:max-w-[300px]">
                {isVoiceMode ? "Aira Voice-First" : activeConversation.title}
              </span>
              <span
                aria-hidden="true"
                className="text-slate-300 dark:text-slate-700"
              >
                /
              </span>
              <span className="whitespace-nowrap text-xs font-medium text-slate-500 dark:text-slate-400">
                {activeModeLabel}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!isVoiceMode && (
              <button
                type="button"
                onClick={requestLiveLocation}
                title="Update live GPS context"
                className={`hidden h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors sm:inline-flex ${
                  location
                    ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#10131C] dark:text-slate-300"
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>{location ? "GPS Live" : "GPS"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-[#10131C] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {isDark ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                stopAudioPlayback();
                setIsVoiceMode((v) => !v);
              }}
              className={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                isVoiceMode
                  ? "border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#10131C] dark:text-slate-100"
                  : "bg-[#FF1744] text-white hover:bg-rose-600"
              }`}
            >
              {isVoiceMode ? (
                <>
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Text Chat</span>
                </>
              ) : (
                <>
                  <AudioLines className="h-3.5 w-3.5" />
                  <span>Voice Mode</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Sticky Google Maps Demo Key Quota Warning Banner (Tier 1 & Tier 2) */}
        {mapsQuotaExceeded && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200 sm:px-6"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                Google Maps usage limit reached for the shared demo key. Please verify your project billing/quotas in Google Cloud Console before retrying map or nearby masjid requests.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMapsQuotaExceeded(false)}
              aria-label="Dismiss map quota notice"
              className="rounded p-1 hover:bg-amber-200/60 dark:hover:bg-amber-900/50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Main Viewport */}
        {isVoiceMode ? (
          <LiveVoicePanel
            mode={activeConversation.mode}
            voice={voice}
            profile={profile}
            location={location}
            namazSchedule={namazSchedule}
            nearbyMosques={nearbyMosques}
            wakeupEvent={wakeupEvent}
            onRefreshLocation={requestLiveLocation}
            onChangeVoice={setVoice}
            onCreationAdded={handleCreationAdded}
            onReminderAdded={handleReminderAdded}
            onNamazScheduleUpdated={setNamazSchedule}
            onMosquesUpdated={setNearbyMosques}
            onTestNamazWakeup={() => void triggerNamazWakeup(undefined, undefined, true)}
            onEndCall={handleEndVoiceCall}
            onSwitchToChat={handleEndVoiceCall}
          />
        ) : (
          <>
            <main className="flex-1 overflow-y-auto">
              {activeConversation.messages.length === 0 ? (
                <div className="mx-auto flex h-full max-w-3xl flex-col justify-center px-4 py-10">
                  <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-xs dark:border-rose-900/60 dark:bg-[#10131C]">
                      {!heroImgFailed ? (
                        <img
                          src={EMBLEM_SRC}
                          alt="Aira acoustic glass sculpture"
                          referrerPolicy="no-referrer"
                          onError={() => setHeroImgFailed(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="font-display text-2xl font-bold text-[#FF1744]">
                          Aira
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h1 className="text-balance font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                        {profile.userName
                          ? `Hey ${profile.userName}, main Aira hoon.`
                          : "Hey, main Aira hoon."}
                      </h1>
                      <p className="max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[15px]">
                        Your female Jarvis &amp; Friday companion — natural warm &amp; playful voice, live GPS weather &amp; news, parallel tasks &amp; reminders, screen-recording vision, and Android APK export.
                      </p>
                    </div>
                  </div>

                  <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {STARTER_PROMPTS.map((item) => (
                      <button
                        key={item.title}
                        type="button"
                        onClick={() =>
                          handleSend(item.prompt, undefined, item.mode)
                        }
                        className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 text-left transition-colors hover:border-[#FF1744] hover:bg-slate-50/70 dark:border-slate-800 dark:bg-[#10131C] dark:hover:border-[#FF1744]/70 dark:hover:bg-[#141824]"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                              {item.title}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#FF1744]" />
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                            {item.subtitle}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleDownloadAndroidProject()}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#FF1744] hover:text-[#FF1744] dark:border-slate-800 dark:bg-[#10131C] dark:text-slate-200 dark:hover:border-[#FF1744]/70"
                    >
                      <Download className="h-3.5 w-3.5 text-[#FF1744]" />
                      <span>Download Android Studio Project (.zip)</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6">
                  {activeConversation.messages.map((msg, idx) => {
                    const isLast =
                      idx === activeConversation.messages.length - 1;
                    return (
                      <MessageBubble
                        key={msg.id}
                        message={msg}
                        location={location}
                        isStreaming={isStreaming && isLast}
                        isSpeaking={speakingMessageId === msg.id}
                        isLoadingAudio={loadingAudioId === msg.id}
                        onToggleSpeak={handleToggleSpeak}
                      />
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </main>

            <Composer
              isStreaming={isStreaming}
              onSend={(text, media) => handleSend(text, media)}
              onStopStreaming={handleStopStreaming}
              onOpenVoiceCall={() => {
                stopAudioPlayback();
                setIsVoiceMode(true);
              }}
            />
          </>
        )}
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        profile={profile}
        location={location}
        onRefreshLocation={requestLiveLocation}
        onClose={() => setSettingsOpen(false)}
        onSaveProfile={setProfile}
        onTestIncomingCall={handleTestIncomingCall}
        onTestNamazWakeup={() => void triggerNamazWakeup(undefined, undefined, true)}
        onDownloadAndroid={() => void handleDownloadAndroidProject()}
      />
    </div>
  );
}
