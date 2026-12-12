export type AiraMode =
  | "everyday"
  | "focus"
  | "creative"
  | "tech"
  | "professional";

export type VoiceOption = "Zephyr" | "Kore" | "Puck" | "Charon" | "Fenrir";

export interface MediaAttachment {
  kind: "image" | "video";
  data: string; // base64 without data: prefix
  mimeType: string;
  previewUrl: string;
  name?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface AiraActionCard {
  type: "open_app" | "call_prime" | "device_control" | "incoming_call";
  label: string;
  detail: string;
  href?: string;
}

export interface AiraCreation {
  id: string;
  title: string;
  category: string;
  content: string;
  createdAt: number;
}

export interface AiraReminder {
  id: string;
  title: string;
  triggerAt: number;
  done: boolean;
}

export interface AiraTaskEvent {
  id: string;
  title: string;
  status: "running" | "done" | "error";
  updatedAt: number;
}

export interface AiraLocation {
  latitude: number;
  longitude: number;
  label?: string;
  updatedAt: number;
}

export interface ClientTimeContext {
  localString: string;
  timeZone: string;
  dayPeriod: string;
  hour24: number;
}

export interface NamazPrayerSlot {
  name: "Fajr" | "Dhuhr" | "Asr" | "Maghrib" | "Isha";
  urduName: string;
  time24: string;
  time12: string;
}

export interface NamazSchedule {
  dateReadable: string;
  hijriDate?: string;
  timeZone: string;
  methodName: string;
  prayers: NamazPrayerSlot[];
  nextPrayer: {
    name: string;
    urduName: string;
    time24: string;
    time12: string;
    minutesRemaining: number;
  };
}

export interface NearbyMosque {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distanceMeters?: number;
  distanceText?: string;
  walkDurationSeconds?: number;
  walkDurationText?: string;
  walkPolyline?: string;
  driveDurationSeconds?: number;
  driveDurationText?: string;
  driveDistanceMeters?: number;
  drivePolyline?: string;
  googleMapsUri?: string;
  directionsUri?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: number;
  media?: {
    kind: "image" | "video";
    data: string;
    mimeType: string;
    previewUrl: string;
    name?: string;
  };
  action?: AiraActionCard;
  sources?: GroundingSource[];
  namazSchedule?: NamazSchedule;
  mosques?: NearbyMosque[];
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  mode: AiraMode;
  messages: ChatMessage[];
  updatedAt: number;
}

export interface AiraProfile {
  userName: string;
  primeName: string;
  primePhone: string;
  namazAutoWake?: boolean;
}

export interface LiveTranscriptItem {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: number;
}

export const MODE_OPTIONS: Array<{
  id: AiraMode;
  label: string;
  description: string;
}> = [
  {
    id: "everyday",
    label: "Companion",
    description: "Warm female Jarvis/Friday friend in Roman Urdu & English",
  },
  {
    id: "focus",
    label: "Executive",
    description: "Crisp decisions, briefings & daily planning",
  },
  {
    id: "professional",
    label: "Strategist",
    description: "Formal, articulate English clarity",
  },
  {
    id: "tech",
    label: "Tech & Auto",
    description: "Code, debugging & Android device automation",
  },
];

export const VOICE_OPTIONS: Array<{
  id: VoiceOption;
  label: string;
  tone: string;
}> = [
  { id: "Zephyr", label: "Zephyr", tone: "Warm Human Female" },
  { id: "Kore", label: "Kore", tone: "Expressive Female" },
  { id: "Puck", label: "Puck", tone: "Bright & Lively" },
  { id: "Charon", label: "Charon", tone: "Calm & Grounded" },
  { id: "Fenrir", label: "Fenrir", tone: "Deep & Steady" },
];
