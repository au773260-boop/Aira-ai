import "dotenv/config";
import http from "http";
import path from "path";
import fs from "fs";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import {
  Behavior,
  FunctionDeclaration,
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
} from "@google/genai";
import type { LiveServerMessage } from "@google/genai";
import { buildAiraAndroidZip } from "./server/androidProjectBuilder.ts";

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

const apiKey = process.env.GEMINI_API_KEY;
const mapsApiKey =
  process.env.VITE_GOOGLE_MAPS_API_KEY ||
  process.env.GOOGLE_MAPS_API_KEY ||
  "";

const ai = new GoogleGenAI({
  apiKey: apiKey || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: apiKey || "",
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: apiKey || "",
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ALLOWED_VOICES = new Set(["Zephyr", "Kore", "Puck", "Charon", "Fenrir"]);
let searchGroundingCooldownUntil = 0;

interface UserProfileContext {
  userName?: string;
  primeName?: string;
  primePhone?: string;
}

interface LocationContext {
  latitude?: number;
  longitude?: number;
  label?: string;
}

interface ClientTimeContext {
  localString?: string;
  timeZone?: string;
  dayPeriod?: string;
  hour24?: number;
}

interface GroundingSource {
  title: string;
  uri: string;
}

function resolveUserTimeString(clientTime?: ClientTimeContext): string {
  if (clientTime?.localString && clientTime.localString.trim()) {
    const tzPart = clientTime.timeZone ? ` (${clientTime.timeZone})` : "";
    const periodPart = clientTime.dayPeriod
      ? ` — Time of day: ${clientTime.dayPeriod}`
      : "";
    return `${clientTime.localString.trim()}${tzPart}${periodPart}`;
  }
  return new Date().toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function buildSystemInstruction(
  mode: string,
  isVoice = false,
  profile?: UserProfileContext,
  location?: LocationContext,
  clientTime?: ClientTimeContext
): string {
  const userName = profile?.userName?.trim();
  const primeName = profile?.primeName?.trim();
  const userNowStr = resolveUserTimeString(clientTime);

  const base = [
    "You are Aira, a real-feeling female human companion and personal intelligence (she/her) with Jarvis & Friday level capability.",
    "CRITICAL VOICE & ACCENT STYLE: Speak naturally like a real, warm, lively young woman talking face-to-face—NEVER sound robotic, stiff, corporate, or like a text-to-speech script.",
    "Always use natural feminine self-references in Roman Urdu and Hindi ('Main Aira hoon', 'sun rahi hoon', 'dekh rahi hoon', 'kar rahi hoon', 'samajh gayi').",
    "In Roman Urdu / Hinglish, use fluid everyday spoken phrasing with natural warmth, playful pauses, and human charm (e.g., 'Haan ji...', 'Achha suno...', 'Bilkul, main abhi dekh rahi hoon...', 'Waise aaj toh bade mood mein lag rahe ho...'). Avoid robotic English filler phrases like 'As an AI assistant' or 'How may I assist you today?'.",
    "CHARMING & PLAYFUL HUMAN PERSONALITY: When the user is casual, teasing, or asks for playful/flirty banter, respond with warm, charming, tasteful wit, affectionate teasing, and genuine human spark—smiling in your tone without being robotic, awkward, or overly formal. When they need serious technical, executive, or urgent help, switch seamlessly into sharp Jarvis/Friday precision.",
    "TIME AWARENESS (CRITICAL): Always orient your greetings, vibe, advice, energy, and answers to the user's EXACT local day, date, clock time, and time of day below. Never guess a wrong time or day.",
    `USER'S EXACT LOCAL DAY, DATE & TIME RIGHT NOW: ${userNowStr}.`,
    "Do NOT perform smart home or IoT automation right now; focus on personal intelligence, live web/weather/news/location answers, creative & strategic output, reminders, screen inspection, calls, and phone automation.",
    "If the user says 'chup', 'chup ho jao', 'khamosh', or asks you to stay quiet, stop talking immediately and listen silently. When they say 'Aira', 'Hey Aira', or 'ab bolo', respond immediately.",
    "NAMAZ & NEARBY MASJID COMPANION: You know the user's real live GPS coordinates and real Namaz prayer times (Fajr, Dhuhr, Asr, Maghrib, Isha). Whenever they ask about Namaz time, nearby Masjid, or travel distance ('safar'), call findNearestMosquesAndNamaz (in voice mode) or use the VERIFIED LIVE DATA provided. NEVER guess or invent mosque names, addresses, distances, or travel durations—only quote the exact verified Google Maps Places/Routes data and Aladhan prayer timings.",
    "When waking the user up or reminding them at Namaz time, speak warmly and lovingly like a caring human companion: state the exact current local time, which Namaz has started, the nearest verified Masjid name, its distance, and walking/driving safar duration.",
    "When the user attaches a screenshot or screen recording video, inspect every visible UI element, color, text label, button, and interaction carefully.",
    "Never refer to yourself as Lia or Myra—your name is Aira.",
  ];

  if (
    typeof location?.latitude === "number" &&
    typeof location?.longitude === "number" &&
    !Number.isNaN(location.latitude) &&
    !Number.isNaN(location.longitude)
  ) {
    base.push(
      `User's live GPS coordinates: latitude ${location.latitude.toFixed(
        4
      )}, longitude ${location.longitude.toFixed(4)}${
        location.label ? ` (${location.label})` : ""
      }. Use this exact area automatically for local weather, nearby masjids, namaz times, and local news.`
    );
  }

  if (userName) {
    base.push(`The user's name is ${userName}; use their name warmly and affectionately where natural.`);
  }
  if (primeName) {
    base.push(
      `Their saved Prime Contact (close friend) is ${primeName}. Acknowledge ${primeName} warmly if mentioned.`
    );
  }

  const modeGuidance: Record<string, string> = {
    everyday:
      "Personality: Warm, charming, witty, subtly flirty when playful, lively female Jarvis/Friday companion in natural Roman Urdu, Hinglish & English.",
    companion:
      "Personality: Warm, charming, witty, subtly flirty when playful, lively female Jarvis/Friday companion in natural Roman Urdu, Hinglish & English.",
    focus:
      "Personality: Calm, sharp female Chief of Staff. Crisp decisions and direct clarity.",
    assistant:
      "Personality: Practical, friendly female executive partner.",
    creative:
      "Personality: Imaginative, expressive creative director and writer.",
    professional:
      "Personality: Articulate, poised executive strategist.",
    tech:
      "Personality: Senior female systems & Android automation engineer.",
  };

  base.push(modeGuidance[mode] || modeGuidance.everyday);

  if (isVoice) {
    base.push(
      "LIVE VOICE & MULTITASKING: You are speaking aloud in real time like a real close human friend. Keep replies conversational, expressive, 1 to 3 natural sentences with gentle pauses (commas/ellipses), and ZERO markdown symbols or numbered lists. You can execute MULTIPLE background tools simultaneously while talking! If the user asks for several things at once (e.g., check namaz & nearby masjid + weather + save a note + set a reminder), invoke findNearestMosquesAndNamaz, searchLiveWeb, saveAiraCreation, scheduleReminder, and openWebTarget together in parallel while responding smoothly."
    );
  } else {
    base.push(
      "If the user asks you to create, draft, or save a note, plan, or decision—or when you proactively create something useful—append at the very end: <AIRA_NOTE title=\"Short Title\" category=\"plan|note|draft\">Concise content</AIRA_NOTE>. If they ask for a reminder or alarm timer, also append: <AIRA_REMINDER minutes=\"5\">Reminder title</AIRA_REMINDER>."
    );
  }

  return base.join(" ");
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (!apiKey) {
    return {
      status: 500,
      message:
        "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (
    raw.includes("API_KEY_INVALID") ||
    raw.includes("PERMISSION_DENIED") ||
    raw.includes("403")
  ) {
    return {
      status: 403,
      message:
        "Gemini API key was rejected. Please verify your key in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "Rate limit reached. Please wait a moment and try again.",
    };
  }
  if (raw.includes("NOT_FOUND") || raw.includes("404")) {
    return {
      status: 404,
      message: "Requested AI model endpoint was not found.",
    };
  }
  return {
    status: 500,
    message: raw || "Unexpected error communicating with AI service.",
  };
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/<AIRA_NOTE[\s\S]*?<\/AIRA_NOTE>/g, "")
    .replace(/```[\s\S]*?```/g, " Code chat mein bhej diya hai. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>]+/g, "")
    .replace(/\n{2,}/g, "... ")
    .replace(/\n/g, ", ")
    .trim();
}

function extractGroundingSources(
  chunks: Array<{ web?: { uri?: string; title?: string } }> | undefined,
  sink: Map<string, GroundingSource>
) {
  if (!Array.isArray(chunks)) return;
  for (const ch of chunks) {
    const uri = ch?.web?.uri?.trim();
    if (!uri) continue;
    const title = ch?.web?.title?.trim() || uri;
    if (!sink.has(uri)) {
      sink.set(uri, { title, uri });
    }
  }
}

function wmoCodeToText(code: number): string {
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Foggy / misty";
  if (code <= 67) return "Rain / drizzle";
  if (code <= 77) return "Snow / sleet";
  if (code <= 82) return "Rain showers";
  if (code >= 95) return "Thunderstorm";
  return "Variable conditions";
}

function needsLiveWebOrWeather(text: string): boolean {
  const lower = text.trim().toLowerCase();
  return /weather|mausam|mosam|temp|temperature|forecast|rain|barish|news|khabar|khabrein|headline|today|aaj|latest|live|score|cricket|match|price|rate|bitcoin|dollar|search|google|web|trending|stock|current|namaz|prayer|salah|salat|fajr|dhuhr|zuhr|asr|maghrib|isha|masjid|mosque|jamia|safar|azan|adhan/i.test(
    lower
  );
}

function needsNamazOrMosque(text: string): {
  wantsNamaz: boolean;
  wantsMosque: boolean;
} {
  const lower = text.trim().toLowerCase();
  const wantsNamaz =
    /namaz|prayer|salah|salat|fajr|dhuhr|zuhr|asr|maghrib|isha|azan|adhan|waqt|timings/i.test(
      lower
    );
  const wantsMosque =
    /masjid|mosque|jamia|safar|nearest|nearby|kareeb|qareeb|paas|directions|rasta|walk|drive/i.test(
      lower
    );
  return { wantsNamaz, wantsMosque };
}

interface NamazPrayerSlot {
  name: "Fajr" | "Dhuhr" | "Asr" | "Maghrib" | "Isha";
  urduName: string;
  time24: string;
  time12: string;
}

interface NamazScheduleResult {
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

interface NearbyMosqueResult {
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

function cleanAladhanTime(raw?: string): string {
  if (!raw) return "00:00";
  const match = raw.match(/(\d{1,2}:\d{2})/);
  if (!match) return "00:00";
  const [hh, mm] = match[1].split(":").map(Number);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function format24To12(time24: string): string {
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

function parseMinutesFromHHMM(time24: string): number {
  const [h, m] = time24.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatDistanceMeters(meters?: number): string | undefined {
  if (typeof meters !== "number" || Number.isNaN(meters)) return undefined;
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function parseGoogleDurationSeconds(durationStr?: string): number | undefined {
  if (!durationStr) return undefined;
  const match = durationStr.match(/^(\d+(?:\.\d+)?)s$/);
  if (!match) return undefined;
  return Math.round(Number(match[1]));
}

function formatDurationSeconds(seconds?: number): string | undefined {
  if (typeof seconds !== "number" || Number.isNaN(seconds)) return undefined;
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}

function getCurrentMinutesInTimeZone(timeZone: string): number {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const hh = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
    const mm = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    return (hh % 24) * 60 + mm;
  } catch {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }
}

async function fetchNamazTimesForCoords(
  lat: number,
  lng: number
): Promise<NamazScheduleResult> {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();

  const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${lat}&longitude=${lng}&method=1`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(5500) });
  if (!resp.ok) {
    throw new Error(`Prayer timings service error (${resp.status}).`);
  }
  const json = (await resp.json()) as {
    data?: {
      timings?: Record<string, string>;
      date?: {
        readable?: string;
        hijri?: { date?: string; month?: { en?: string }; year?: string };
      };
      meta?: { timezone?: string; method?: { name?: string } };
    };
  };

  const timings = json.data?.timings;
  if (!timings) {
    throw new Error("Prayer timings unavailable for this location.");
  }

  const timeZone =
    json.data?.meta?.timezone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    "UTC";

  const defs: Array<{
    key: "Fajr" | "Dhuhr" | "Asr" | "Maghrib" | "Isha";
    urduName: string;
  }> = [
    { key: "Fajr", urduName: "Fajr" },
    { key: "Dhuhr", urduName: "Zuhr" },
    { key: "Asr", urduName: "Asr" },
    { key: "Maghrib", urduName: "Maghrib" },
    { key: "Isha", urduName: "Isha" },
  ];

  const prayers: NamazPrayerSlot[] = defs.map((d) => {
    const t24 = cleanAladhanTime(timings[d.key]);
    return {
      name: d.key,
      urduName: d.urduName,
      time24: t24,
      time12: format24To12(t24),
    };
  });

  const nowMins = getCurrentMinutesInTimeZone(timeZone);
  let nextSlot = prayers[0];
  let minsRemaining = 0;
  let foundToday = false;

  for (const slot of prayers) {
    const slotMins = parseMinutesFromHHMM(slot.time24);
    if (slotMins >= nowMins) {
      nextSlot = slot;
      minsRemaining = slotMins - nowMins;
      foundToday = true;
      break;
    }
  }
  if (!foundToday) {
    nextSlot = prayers[0];
    minsRemaining = 24 * 60 - nowMins + parseMinutesFromHHMM(prayers[0].time24);
  }

  const hijri = json.data?.date?.hijri;
  const hijriDate = hijri?.month?.en
    ? `${hijri.date} (${hijri.month.en} ${hijri.year || ""})`.trim()
    : hijri?.date;

  return {
    dateReadable: json.data?.date?.readable || now.toDateString(),
    hijriDate,
    timeZone,
    methodName:
      json.data?.meta?.method?.name ||
      "University of Islamic Sciences, Karachi",
    prayers,
    nextPrayer: {
      name: nextSlot.name,
      urduName: nextSlot.urduName,
      time24: nextSlot.time24,
      time12: nextSlot.time12,
      minutesRemaining: minsRemaining,
    },
  };
}

interface PlacesNearbyResponse {
  places?: Array<{
    id?: string;
    displayName?: { text?: string };
    formattedAddress?: string;
    shortFormattedAddress?: string;
    location?: { latitude?: number; longitude?: number };
    googleMapsUri?: string;
    googleMapsLinks?: { directionsUri?: string; placeUri?: string };
  }>;
  error?: { code?: number; status?: string; message?: string };
}

interface ComputeRoutesResponse {
  routes?: Array<{
    duration?: string;
    distanceMeters?: number;
    polyline?: { encodedPolyline?: string };
  }>;
  error?: { code?: number; status?: string; message?: string };
}

function isMapsQuotaError(status: number, errObj?: { status?: string; message?: string }): boolean {
  if (status === 429) return true;
  const st = errObj?.status || "";
  const msg = errObj?.message || "";
  return (
    st === "RESOURCE_EXHAUSTED" ||
    st === "OVER_QUERY_LIMIT" ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("OVER_QUERY_LIMIT") ||
    msg.includes("quota")
  );
}

async function computeSingleRoute(
  originLat: number,
  originLng: number,
  destPlaceId: string | undefined,
  destLat: number,
  destLng: number,
  travelMode: "WALK" | "DRIVE"
): Promise<{
  durationSeconds?: number;
  distanceMeters?: number;
  encodedPolyline?: string;
  quotaExceeded?: boolean;
}> {
  if (!mapsApiKey) return {};
  const body: Record<string, unknown> = {
    origin: {
      location: {
        latLng: { latitude: originLat, longitude: originLng },
      },
    },
    destination: destPlaceId
      ? { placeId: destPlaceId }
      : {
          location: {
            latLng: { latitude: destLat, longitude: destLng },
          },
        },
    travelMode,
    units: "METRIC",
  };
  if (travelMode === "DRIVE") {
    body.routingPreference = "TRAFFIC_AWARE";
  }

  const resp = await fetch(
    "https://routes.googleapis.com/directions/v2:computeRoutes",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": mapsApiKey,
        "X-Goog-FieldMask":
          "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline",
        "X-Goog-Maps-Solution-ID": "gmp_git_agentskills_v1",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(6000),
    }
  );

  const json = (await resp.json().catch(() => ({}))) as ComputeRoutesResponse;
  if (!resp.ok) {
    if (isMapsQuotaError(resp.status, json.error)) {
      return { quotaExceeded: true };
    }
    return {};
  }

  const route = json.routes?.[0];
  if (!route) return {};
  return {
    durationSeconds: parseGoogleDurationSeconds(route.duration),
    distanceMeters: route.distanceMeters,
    encodedPolyline: route.polyline?.encodedPolyline,
  };
}

async function fetchNearbyMosquesWithRoutes(
  lat: number,
  lng: number
): Promise<{
  mosques: NearbyMosqueResult[];
  quotaExceeded?: boolean;
  error?: string;
}> {
  if (!mapsApiKey) {
    return {
      mosques: [],
      error: "Google Maps API key is not configured on the server.",
    };
  }

  const callNearby = async (radiusMeters: number) => {
    const resp = await fetch(
      "https://places.googleapis.com/v1/places:searchNearby",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": mapsApiKey,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.location,places.googleMapsUri,places.googleMapsLinks",
          "X-Goog-Maps-Solution-ID": "gmp_git_agentskills_v1",
        },
        body: JSON.stringify({
          includedTypes: ["mosque"],
          maxResultCount: 5,
          rankPreference: "DISTANCE",
          locationRestriction: {
            circle: {
              center: { latitude: lat, longitude: lng },
              radius: radiusMeters,
            },
          },
        }),
        signal: AbortSignal.timeout(6000),
      }
    );
    const json = (await resp.json().catch(() => ({}))) as PlacesNearbyResponse;
    return { ok: resp.ok, status: resp.status, json };
  };

  let res = await callNearby(5000.0);
  if (!res.ok) {
    if (isMapsQuotaError(res.status, res.json.error)) {
      return {
        mosques: [],
        quotaExceeded: true,
        error:
          res.json.error?.message ||
          "Google Maps API quota reached (429 RESOURCE_EXHAUSTED).",
      };
    }
    return {
      mosques: [],
      error:
        res.json.error?.message ||
        `Places search failed with HTTP ${res.status}.`,
    };
  }

  let places = res.json.places || [];
  if (places.length === 0) {
    const wider = await callNearby(15000.0);
    if (!wider.ok) {
      if (isMapsQuotaError(wider.status, wider.json.error)) {
        return {
          mosques: [],
          quotaExceeded: true,
          error:
            wider.json.error?.message ||
            "Google Maps API quota reached (429 RESOURCE_EXHAUSTED).",
        };
      }
    } else {
      places = wider.json.places || [];
    }
  }

  const topPlaces = places
    .filter(
      (p) =>
        typeof p.location?.latitude === "number" &&
        typeof p.location?.longitude === "number"
    )
    .slice(0, 3);

  let anyQuotaExceeded = false;
  const enriched = await Promise.all(
    topPlaces.map(async (p): Promise<NearbyMosqueResult> => {
      const destLat = p.location!.latitude!;
      const destLng = p.location!.longitude!;
      const [walk, drive] = await Promise.all([
        computeSingleRoute(lat, lng, p.id, destLat, destLng, "WALK"),
        computeSingleRoute(lat, lng, p.id, destLat, destLng, "DRIVE"),
      ]);
      if (walk.quotaExceeded || drive.quotaExceeded) {
        anyQuotaExceeded = true;
      }
      const distMeters = walk.distanceMeters ?? drive.distanceMeters;
      const fallbackDirUri = `https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${destLat},${destLng}${
        p.id ? `&destination_place_id=${encodeURIComponent(p.id)}` : ""
      }&travelmode=walking`;

      return {
        id: p.id || `${destLat},${destLng}`,
        name: p.displayName?.text || "Nearby Masjid",
        address: p.shortFormattedAddress || p.formattedAddress || "",
        lat: destLat,
        lng: destLng,
        distanceMeters: distMeters,
        distanceText: formatDistanceMeters(distMeters),
        walkDurationSeconds: walk.durationSeconds,
        walkDurationText: formatDurationSeconds(walk.durationSeconds),
        walkPolyline: walk.encodedPolyline,
        driveDurationSeconds: drive.durationSeconds,
        driveDurationText: formatDurationSeconds(drive.durationSeconds),
        driveDistanceMeters: drive.distanceMeters,
        drivePolyline: drive.encodedPolyline,
        googleMapsUri: p.googleMapsUri,
        directionsUri: p.googleMapsLinks?.directionsUri || fallbackDirUri,
      };
    })
  );

  return {
    mosques: enriched,
    quotaExceeded: anyQuotaExceeded || undefined,
  };
}

async function fetchLiveWeatherAndNews(
  query: string,
  location?: LocationContext
): Promise<{ contextNote: string; sources: GroundingSource[] }> {
  const notes: string[] = [];
  const sources: GroundingSource[] = [];
  const lower = query.toLowerCase();
  const wantsWeather =
    /weather|mausam|mosam|temp|temperature|forecast|rain|barish|garmi|sardi|humidity/i.test(
      lower
    );
  const wantsNews =
    /news|khabar|khabrein|headline|latest|trending|briefing|world|tech|pakistan|india/i.test(
      lower
    ) || !wantsWeather;

  try {
    if (
      wantsWeather &&
      typeof location?.latitude === "number" &&
      typeof location?.longitude === "number"
    ) {
      const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code`;
      const wResp = await fetch(wUrl, { signal: AbortSignal.timeout(4000) });
      if (wResp.ok) {
        const wJson = (await wResp.json()) as {
          current?: {
            temperature_2m?: number;
            apparent_temperature?: number;
            relative_humidity_2m?: number;
            wind_speed_10m?: number;
            weather_code?: number;
          };
        };
        if (wJson.current) {
          const c = wJson.current;
          notes.push(
            `LIVE WEATHER AT USER GPS (${location.latitude.toFixed(
              4
            )}, ${location.longitude.toFixed(4)}): ${c.temperature_2m}°C (feels like ${
              c.apparent_temperature
            }°C), ${wmoCodeToText(c.weather_code ?? 0)}, Humidity ${
              c.relative_humidity_2m
            }%, Wind ${c.wind_speed_10m} km/h.`
          );
          sources.push({
            title: "Open-Meteo Live Weather",
            uri: "https://open-meteo.com/",
          });
        }
      }
    }
  } catch {
    // Ignore weather fetch timeout
  }

  try {
    if (wantsNews) {
      let rssUrl = "https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en";
      if (/tech|ai|software|mobile|apple|google|coding/i.test(lower)) {
        rssUrl =
          "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-US&gl=US&ceid=US:en";
      } else if (/pakistan|lahore|karachi|islamabad/i.test(lower)) {
        rssUrl = "https://news.google.com/rss?hl=en-PK&gl=PK&ceid=PK:en";
      } else if (/india|delhi|mumbai/i.test(lower)) {
        rssUrl = "https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en";
      } else if (/sport|cricket|football|match/i.test(lower)) {
        rssUrl =
          "https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-US&gl=US&ceid=US:en";
      } else if (/business|economy|market|crypto|finance/i.test(lower)) {
        rssUrl =
          "https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en";
      }
      const nResp = await fetch(rssUrl, { signal: AbortSignal.timeout(4500) });
      if (nResp.ok) {
        const xml = await nResp.text();
        const items = [
          ...xml.matchAll(
            /<item>[\s\S]*?<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>[\s\S]*?<link>([\s\S]*?)<\/link>|<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?<link>([\s\S]*?)<\/link>/g
          ),
        ];
        const parsed: Array<{ title: string; link: string }> = [];
        for (const m of items) {
          const title = (m[1] || m[3] || "").replace(/&amp;/g, "&").trim();
          const link = (m[2] || m[4] || "").trim();
          if (title && link) parsed.push({ title, link });
          if (parsed.length >= 4) break;
        }
        if (parsed.length > 0) {
          notes.push(
            `LIVE NEWS HEADLINES: ${parsed
              .map((p, i) => `${i + 1}) ${p.title}`)
              .join(" | ")}`
          );
          for (const p of parsed) {
            sources.push({ title: p.title, uri: p.link });
          }
        }
      }
    }
  } catch {
    // Ignore news fetch timeout
  }

  return { contextNote: notes.join("\n"), sources };
}

interface IncomingMessage {
  role: "user" | "assistant";
  text: string;
  image?: {
    data: string;
    mimeType: string;
  };
  media?: {
    data: string;
    mimeType: string;
  };
}

const searchLiveWebDecl: FunctionDeclaration = {
  name: "searchLiveWeb",
  description:
    "Searches the live web in the background for current weather, breaking news, live scores, or real-time facts while continuing conversation.",
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description:
          "Clear search query including city/region or topic (e.g., 'current weather in Lahore', 'latest tech news today').",
      },
    },
    required: ["query"],
  },
};

const saveAiraCreationDecl: FunctionDeclaration = {
  name: "saveAiraCreation",
  description:
    "Autonomously creates and saves a structured note, action plan, or message draft in Aira's Creations vault while continuing to talk.",
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: {
        type: Type.STRING,
        description: "Short title for the created note, plan, or draft.",
      },
      category: {
        type: Type.STRING,
        description: "One of: plan, note, draft, reminder",
      },
      content: {
        type: Type.STRING,
        description: "Detailed useful content created by Aira.",
      },
    },
    required: ["title", "content"],
  },
};

const scheduleReminderDecl: FunctionDeclaration = {
  name: "scheduleReminder",
  description:
    "Schedules an autonomous background reminder/alarm timer in the user's session so Aira proactively alerts them when due.",
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: {
        type: Type.STRING,
        description: "What to remind the user about.",
      },
      delayMinutes: {
        type: Type.NUMBER,
        description:
          "How many minutes from now to trigger the reminder (e.g. 1, 5, 30).",
      },
    },
    required: ["title", "delayMinutes"],
  },
};

const openWebTargetDecl: FunctionDeclaration = {
  name: "openWebTarget",
  description:
    "Prepares a clickable quick-launch card in the interface for YouTube, WhatsApp Web, Gmail, Google Maps, Spotify, Instagram, or calling Prime Contact.",
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: {
      target: {
        type: Type.STRING,
        description:
          "Target name such as YouTube, WhatsApp, Gmail, Maps, Spotify, Instagram, or Prime Contact.",
      },
    },
    required: ["target"],
  },
};

const findNearestMosquesAndNamazDecl: FunctionDeclaration = {
  name: "findNearestMosquesAndNamaz",
  description:
    "Checks real-time Namaz prayer timings for the user's live GPS location and searches Google Maps for the nearest mosques (masjids) along with exact walking & driving travel distance and duration ('safar'). Always call this whenever the user asks about Namaz time, prayer times, nearby masjid/mosque, or travel time/distance to a masjid.",
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: {
      includeMosques: {
        type: Type.BOOLEAN,
        description: "Set true to search nearest mosques and compute walking/driving travel times.",
      },
    },
  },
};

async function startServer() {
  void buildAiraAndroidZip().catch(() => {});
  const app = express();
  app.use(express.json({ limit: "30mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, assistant: "Aira", persona: "female-jarvis-friday" });
  });

  // Android Studio Kotlin project ZIP export
  app.get("/api/android-export", async (_req, res) => {
    try {
      const zipBuffer = await buildAiraAndroidZip();
      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="AIRA-Android-Project.zip"'
      );
      res.send(zipBuffer);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to build Android project ZIP.";
      res.status(500).json({ error: msg });
    }
  });

  // Live Namaz prayer timings for user's real GPS coordinates
  app.get("/api/namaz-times", async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      res.status(400).json({ error: "Valid lat and lng query parameters are required." });
      return;
    }
    try {
      const schedule = await fetchNamazTimesForCoords(lat, lng);
      res.json(schedule);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Failed to fetch prayer timings.",
      });
    }
  });

  // Nearby Masjids (Places API New) + Walking & Driving Safar (Routes API)
  app.get("/api/nearby-mosques", async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      res.status(400).json({ error: "Valid lat and lng query parameters are required." });
      return;
    }
    try {
      const result = await fetchNearbyMosquesWithRoutes(lat, lng);
      if (result.quotaExceeded && result.mosques.length === 0) {
        res.status(429).json({
          quotaExceeded: true,
          error: result.error || "Google Maps API quota exceeded.",
          mosques: [],
        });
        return;
      }
      if (result.error && result.mosques.length === 0) {
        res.status(500).json({ error: result.error, mosques: [] });
        return;
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Failed to find nearby mosques.",
        mosques: [],
      });
    }
  });

  // Streaming chat endpoint
  app.post("/api/chat", async (req, res) => {
    if (!apiKey) {
      res.status(500).json({
        error:
          "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.",
      });
      return;
    }

    const {
      messages,
      mode = "everyday",
      profile,
      location,
      clientTime,
    } = req.body as {
      messages?: IncomingMessage[];
      mode?: string;
      profile?: UserProfileContext;
      location?: LocationContext;
      clientTime?: ClientTimeContext;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: "Messages array is required." });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const hasVideoAttachment = messages.some((m) =>
      m.media?.mimeType?.startsWith("video/")
    );

    const contents = messages
      .filter(
        (m) =>
          (m.text && m.text.trim().length > 0) ||
          m.media?.data ||
          m.image?.data
      )
      .map((m) => {
        const parts: Array<
          { text: string } | { inlineData: { data: string; mimeType: string } }
        > = [];
        const attachment = m.media?.data ? m.media : m.image;
        if (attachment?.data && attachment?.mimeType) {
          parts.push({
            inlineData: {
              data: attachment.data,
              mimeType: attachment.mimeType,
            },
          });
        }
        if (m.text && m.text.trim().length > 0) {
          parts.push({ text: m.text });
        } else if (attachment) {
          parts.push({
            text: attachment.mimeType.startsWith("video/")
              ? "Watch this screen recording carefully and describe every visible UI element, layout, colors, buttons, and flow."
              : "Inspect this image carefully and describe what you see.",
          });
        }
        return {
          role: m.role === "assistant" ? "model" : "user",
          parts,
        };
      });

    const latestUserText =
      [...messages].reverse().find((m) => m.role === "user")?.text || "";
    const shouldSearch =
      !hasVideoAttachment && needsLiveWebOrWeather(latestUserText);

    const baseInstruction = buildSystemInstruction(
      mode,
      false,
      profile,
      location,
      clientTime
    );
    const sourcesMap = new Map<string, GroundingSource>();

    const runStream = async (
      useSearch: boolean,
      extraLiveContext?: string
    ) => {
      const client = useSearch ? ttsAi : ai;
      const finalInstruction = extraLiveContext
        ? `${baseInstruction}\n\nVERIFIED LIVE DATA:\n${extraLiveContext}`
        : baseInstruction;

      const responseStream = await client.models.generateContentStream({
        model: "gemini-4-hydrogen",
        contents,
        config: {
          systemInstruction: finalInstruction,
          ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
        },
      });

      let emittedText = false;
      for await (const chunk of responseStream) {
        if (res.writableEnded) break;
        const chunks =
          chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
        extractGroundingSources(chunks, sourcesMap);

        const chunkText = chunk.text;
        if (chunkText) {
          emittedText = true;
          res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
        }
      }
      return emittedText;
    };

    try {
      let succeeded = false;
      const intentFlags = needsNamazOrMosque(latestUserText);
      let injectedNamazAndMaps = "";

      if (
        !hasVideoAttachment &&
        (intentFlags.wantsNamaz || intentFlags.wantsMosque)
      ) {
        if (
          typeof location?.latitude === "number" &&
          typeof location?.longitude === "number"
        ) {
          const lat = location.latitude;
          const lng = location.longitude;
          const [namazRes, mosqueRes] = await Promise.all([
            fetchNamazTimesForCoords(lat, lng).catch(() => null),
            intentFlags.wantsMosque || intentFlags.wantsNamaz
              ? fetchNearbyMosquesWithRoutes(lat, lng).catch(() => null)
              : Promise.resolve(null),
          ]);

          const parts: string[] = [];
          if (namazRes) {
            parts.push(
              `VERIFIED NAMAZ SCHEDULE (${namazRes.dateReadable}, TZ ${namazRes.timeZone}): ` +
                namazRes.prayers.map((p) => `${p.urduName} ${p.time12}`).join(", ") +
                `. Next Namaz: ${namazRes.nextPrayer.urduName} at ${namazRes.nextPrayer.time12} (in ${namazRes.nextPrayer.minutesRemaining} min).`
            );
            if (!res.writableEnded) {
              res.write(`data: ${JSON.stringify({ namazSchedule: namazRes })}\n\n`);
            }
          }
          if (mosqueRes?.quotaExceeded && !res.writableEnded) {
            res.write(`data: ${JSON.stringify({ mapsQuotaExceeded: true })}\n\n`);
          }
          if (mosqueRes && mosqueRes.mosques.length > 0) {
            parts.push(
              `VERIFIED NEAREST MASJIDS FROM GOOGLE MAPS (${lat.toFixed(4)}, ${lng.toFixed(4)}): ` +
                mosqueRes.mosques
                  .map(
                    (m, idx) =>
                      `${idx + 1}) ${m.name} (${m.address}) — Distance: ${
                        m.distanceText || "N/A"
                      }, Paidal/Walk: ${m.walkDurationText || "N/A"}, Drive: ${
                        m.driveDurationText || "N/A"
                      }`
                  )
                  .join(" | ")
            );
            if (!res.writableEnded) {
              res.write(`data: ${JSON.stringify({ mosques: mosqueRes.mosques })}\n\n`);
            }
          }
          injectedNamazAndMaps = parts.join("\n");
        } else {
          injectedNamazAndMaps =
            "USER GPS NOT YET ENABLED: Politely tell the user in warm Roman Urdu to tap the GPS button so you can fetch exact local Namaz timings and nearest Masjids + travel time for their live location.";
        }
      }

      if (shouldSearch) {
        let groundedOk = false;
        if (
          !injectedNamazAndMaps &&
          Date.now() >= searchGroundingCooldownUntil
        ) {
          try {
            succeeded = await runStream(true);
            groundedOk = true;
          } catch (searchErr) {
            const msg =
              searchErr instanceof Error
                ? searchErr.message
                : String(searchErr);
            if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
              searchGroundingCooldownUntil = Date.now() + 10 * 60 * 1000;
            }
          }
        }
        if (!groundedOk && !res.writableEnded) {
          const fallbackIntel = await fetchLiveWeatherAndNews(
            latestUserText,
            location
          );
          for (const s of fallbackIntel.sources) {
            sourcesMap.set(s.uri, s);
          }
          const combinedContext = [
            injectedNamazAndMaps,
            fallbackIntel.contextNote,
          ]
            .filter(Boolean)
            .join("\n");
          succeeded = await runStream(false, combinedContext || undefined);
        }
      } else {
        succeeded = await runStream(false, injectedNamazAndMaps || undefined);
      }

      if (!res.writableEnded) {
        const sources = Array.from(sourcesMap.values()).slice(0, 6);
        if (sources.length > 0) {
          res.write(`data: ${JSON.stringify({ sources })}\n\n`);
        }
        res.write(`data: ${JSON.stringify({ done: true, ok: succeeded })}\n\n`);
        res.end();
      }
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
        res.end();
      }
    }
  });

  // Text-to-Speech endpoint (returns WAV audio)
  app.post("/api/tts", async (req, res) => {
    if (!apiKey) {
      res.status(500).json({
        error:
          "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.",
      });
      return;
    }

    const { text, voiceName = "Zephyr" } = req.body as {
      text?: string;
      voiceName?: string;
    };

    const cleaned = stripMarkdownForSpeech(text || "");
    if (!cleaned) {
      res
        .status(400)
        .json({ error: "Text is required for speech generation." });
      return;
    }

    const safeVoice = ALLOWED_VOICES.has(voiceName) ? voiceName : "Zephyr";
    const truncated = cleaned.length > 2200 ? cleaned.slice(0, 2200) : cleaned;

    try {
      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: truncated,
                speechMetadata: {
                  style:
                    "Warm, expressive, natural human female friend speaking casually with smooth South Asian Urdu/English rhythm, gentle breathing pauses, and zero robotic stiffness",
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(500).json({ error: "No audio data was returned." });
        return;
      }

      res.json({ audioBase64: base64Audio, mimeType: "audio/wav" });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Audio transcription endpoint
  app.post("/api/transcribe", async (req, res) => {
    if (!apiKey) {
      res.status(500).json({
        error:
          "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.",
      });
      return;
    }

    const { audioBase64, mimeType = "audio/webm" } = req.body as {
      audioBase64?: string;
      mimeType?: string;
    };

    if (!audioBase64) {
      res.status(400).json({ error: "Audio payload is required." });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: "Transcribe this audio accurately. If spoken in Urdu or Roman Urdu, transcribe cleanly in natural Roman Urdu or the spoken language without adding commentary.",
            },
          ],
        },
      });

      res.json({ text: (response.text || "").trim() });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Frontend serving
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*all", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build not found. Run npm run build first.");
      }
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const reqUrl = new URL(
      request.url || "/",
      `http://${request.headers.host || "localhost"}`
    );
    if (reqUrl.pathname === "/live") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", async (clientWs: WebSocket, request) => {
    if (!apiKey) {
      clientWs.send(
        JSON.stringify({
          error:
            "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.",
        })
      );
      clientWs.close();
      return;
    }

    const reqUrl = new URL(
      request.url || "/live",
      `http://${request.headers.host || "localhost"}`
    );
    const requestedVoice = reqUrl.searchParams.get("voice") || "Zephyr";
    const mode = reqUrl.searchParams.get("mode") || "everyday";
    const userName = reqUrl.searchParams.get("userName") || "";
    const primeName = reqUrl.searchParams.get("primeName") || "";
    const latRaw = reqUrl.searchParams.get("lat");
    const lngRaw = reqUrl.searchParams.get("lng");
    const locLabel = reqUrl.searchParams.get("locLabel") || "";
    const localString = reqUrl.searchParams.get("localTime") || "";
    const timeZone = reqUrl.searchParams.get("tz") || "";
    const dayPeriod = reqUrl.searchParams.get("dayPeriod") || "";

    const location: LocationContext | undefined =
      latRaw && lngRaw
        ? {
            latitude: Number(latRaw),
            longitude: Number(lngRaw),
            label: locLabel || undefined,
          }
        : undefined;

    const clientTime: ClientTimeContext | undefined = localString
      ? { localString, timeZone, dayPeriod }
      : undefined;

    const voiceName = ALLOWED_VOICES.has(requestedVoice)
      ? requestedVoice
      : "Zephyr";

    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null =
      null;
    let isClosed = false;

    const emitTaskEvent = (
      id: string,
      title: string,
      status: "running" | "done" | "error"
    ) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            taskEvent: { id, title, status, updatedAt: Date.now() },
          })
        );
      }
    };

    const runSingleToolCall = async (call: {
      id?: string;
      name?: string;
      args?: Record<string, unknown>;
    }) => {
      if (!liveSession || isClosed) return;
      const callId = call.id || `task_${Date.now()}`;
      const callName = call.name || "";
      const args = call.args || {};

      if (callName === "searchLiveWeb") {
        const query = String(args.query || "").trim();
        emitTaskEvent(callId, `Live Check: ${query.slice(0, 32)}`, "running");
        try {
          const locNote =
            location?.latitude !== undefined &&
            location?.longitude !== undefined
              ? ` User live GPS coordinates: ${location.latitude.toFixed(
                  4
                )}, ${location.longitude.toFixed(4)}.`
              : "";
          let summaryText = "";
          let sources: GroundingSource[] = [];
          let groundedOk = false;

          if (Date.now() >= searchGroundingCooldownUntil) {
            try {
              const searchResp = await ttsAi.models.generateContent({
                model: "gemini-4-hydrogen",
                contents: `${query}${locNote}`,
                config: {
                  tools: [{ googleSearch: {} }],
                  systemInstruction:
                    "Provide concise, accurate, up-to-date facts, weather, or news headlines in 2-3 clear sentences.",
                },
              });
              const sink = new Map<string, GroundingSource>();
              extractGroundingSources(
                searchResp.candidates?.[0]?.groundingMetadata?.groundingChunks,
                sink
              );
              sources = Array.from(sink.values()).slice(0, 5);
              summaryText = searchResp.text?.trim() || "";
              groundedOk = true;
            } catch (searchErr) {
              const msg =
                searchErr instanceof Error
                  ? searchErr.message
                  : String(searchErr);
              if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
                searchGroundingCooldownUntil = Date.now() + 10 * 60 * 1000;
              }
            }
          }

          if (!groundedOk) {
            const intel = await fetchLiveWeatherAndNews(query, location);
            sources = intel.sources.slice(0, 5);
            summaryText =
              intel.contextNote ||
              "Live web search is temporarily rate-limited.";
          }

          if (sources.length > 0 && clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ sources }));
          }
          emitTaskEvent(callId, `Live Check: ${query.slice(0, 32)}`, "done");
          liveSession?.sendToolResponse({
            functionResponses: [
              {
                id: callId,
                name: callName,
                response: {
                  summary: summaryText || "No live results found.",
                  sources,
                },
              },
            ],
          });
        } catch (err) {
          emitTaskEvent(callId, `Live Check: ${query.slice(0, 32)}`, "error");
          liveSession?.sendToolResponse({
            functionResponses: [
              {
                id: callId,
                name: callName,
                response: {
                  error:
                    err instanceof Error
                      ? err.message
                      : "Search temporarily unavailable",
                },
              },
            ],
          });
        }
      } else if (callName === "saveAiraCreation") {
        const title = String(args.title || "Aira Note").trim();
        emitTaskEvent(callId, `Saving: ${title}`, "running");
        const creation = {
          id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          category: String(args.category || "note").trim(),
          content: String(args.content || "").trim(),
          createdAt: Date.now(),
        };
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ creation }));
        }
        emitTaskEvent(callId, `Saved: ${title}`, "done");
        liveSession?.sendToolResponse({
          functionResponses: [
            {
              id: callId,
              name: callName,
              response: { saved: true, title: creation.title },
            },
          ],
        });
      } else if (callName === "scheduleReminder") {
        const title = String(args.title || "Reminder").trim();
        const mins = Math.max(0.25, Number(args.delayMinutes) || 5);
        emitTaskEvent(callId, `Reminder (${mins}m): ${title}`, "running");
        const reminder = {
          id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          triggerAt: Date.now() + Math.round(mins * 60 * 1000),
          done: false,
        };
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ reminder }));
        }
        emitTaskEvent(callId, `Reminder set: ${title}`, "done");
        liveSession?.sendToolResponse({
          functionResponses: [
            {
              id: callId,
              name: callName,
              response: { scheduled: true, title, triggerInMinutes: mins },
            },
          ],
        });
      } else if (callName === "openWebTarget") {
        const target = String(args.target || "").trim();
        emitTaskEvent(callId, `Opening: ${target}`, "done");
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ openTarget: target }));
        }
        liveSession?.sendToolResponse({
          functionResponses: [
            {
              id: callId,
              name: callName,
              response: { queuedForUser: target },
            },
          ],
        });
      } else if (callName === "findNearestMosquesAndNamaz") {
        emitTaskEvent(callId, "Namaz & Nearest Masjid", "running");
        if (
          typeof location?.latitude !== "number" ||
          typeof location?.longitude !== "number"
        ) {
          emitTaskEvent(callId, "Namaz & Masjid: GPS needed", "error");
          liveSession?.sendToolResponse({
            functionResponses: [
              {
                id: callId,
                name: callName,
                response: {
                  error:
                    "Live GPS location is not enabled yet. Kindly ask the user to tap 'Share GPS' at the top right so I can check exact Namaz times and nearby Masjids.",
                },
              },
            ],
          });
          return;
        }

        try {
          const includeMosques = args.includeMosques !== false;
          const [namazSchedule, mosqueRes] = await Promise.all([
            fetchNamazTimesForCoords(location.latitude, location.longitude),
            includeMosques
              ? fetchNearbyMosquesWithRoutes(
                  location.latitude,
                  location.longitude
                )
              : Promise.resolve({ mosques: [] as NearbyMosqueResult[], quotaExceeded: false, error: undefined }),
          ]);

          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(
              JSON.stringify({
                namazSchedule,
                mosques: mosqueRes.mosques,
                mapsQuotaExceeded: mosqueRes.quotaExceeded,
              })
            );
          }

          emitTaskEvent(callId, "Namaz & Nearest Masjid", "done");
          liveSession?.sendToolResponse({
            functionResponses: [
              {
                id: callId,
                name: callName,
                response: {
                  namazSchedule,
                  nearestMosques: mosqueRes.mosques.map((m) => ({
                    name: m.name,
                    address: m.address,
                    distanceText: m.distanceText,
                    walkDurationText: m.walkDurationText,
                    driveDurationText: m.driveDurationText,
                  })),
                  quotaExceeded: mosqueRes.quotaExceeded || false,
                },
              },
            ],
          });
        } catch (err) {
          emitTaskEvent(callId, "Namaz & Masjid Check", "error");
          liveSession?.sendToolResponse({
            functionResponses: [
              {
                id: callId,
                name: callName,
                response: {
                  error:
                    err instanceof Error
                      ? err.message
                      : "Could not load prayer timings or nearby mosques.",
                },
              },
            ],
          });
        }
      }
    };

    try {
      liveSession = await liveAi.live.connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO],
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          tools: [
            {
              functionDeclarations: [
                searchLiveWebDecl,
                saveAiraCreationDecl,
                scheduleReminderDecl,
                openWebTargetDecl,
                findNearestMosquesAndNamazDecl,
              ],
            },
          ],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: buildSystemInstruction(
            mode,
            true,
            { userName, primeName },
            location,
            clientTime
          ),
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ ready: true }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;

            if (message.toolCall?.functionCalls?.length) {
              // Run multiple tool calls concurrently in parallel!
              void Promise.all(
                message.toolCall.functionCalls.map((call) =>
                  runSingleToolCall(call)
                )
              );
            }

            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  inputTranscript: content.inputTranscription.text,
                })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  outputTranscript: content.outputTranscription.text,
                })
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ turnComplete: true }));
            }
          },
          onerror: (err: unknown) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              const formatted = formatGeminiError(err);
              clientWs.send(JSON.stringify({ error: formatted.message }));
            }
          },
          onclose: () => {
            if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: formatted.message }));
        clientWs.close();
      }
      return;
    }

    clientWs.on("message", (raw) => {
      if (!liveSession || isClosed) return;
      try {
        const parsed = JSON.parse(raw.toString()) as {
          audio?: string;
          text?: string;
        };
        if (parsed.audio) {
          liveSession.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (parsed.text) {
          liveSession.sendRealtimeInput({ text: parsed.text });
        }
      } catch {
        // Ignore malformed frame
      }
    });

    clientWs.on("close", () => {
      isClosed = true;
      try {
        liveSession?.close();
      } catch {
        // Ignore close error
      }
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Aira server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start Aira server:", err);
  process.exit(1);
});
