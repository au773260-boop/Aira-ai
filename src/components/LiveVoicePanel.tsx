import { useCallback, useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  PhoneOff,
  Loader2,
  AlertCircle,
  Volume2,
  VolumeX,
  MapPin,
  Globe,
  ExternalLink,
  Sparkles,
  MessageSquare,
  BellRing,
  CheckCircle2,
  Clock,
  Heart,
  Compass,
} from "lucide-react";
import {
  AiraActionCard,
  AiraCreation,
  AiraLocation,
  AiraMode,
  AiraProfile,
  AiraReminder,
  AiraTaskEvent,
  GroundingSource,
  LiveTranscriptItem,
  NamazSchedule,
  NearbyMosque,
  VOICE_OPTIONS,
  VoiceOption,
} from "../types";
import {
  getClientTimeContext,
  isResumeOrWakeCommand,
  isSilenceCommand,
  parseAiraCommand,
} from "../utils/commandParser";
import { EMBLEM_SRC } from "./Sidebar";
import { MosqueMapCard } from "./MosqueMapCard";

interface LiveVoicePanelProps {
  mode: AiraMode;
  voice: VoiceOption;
  profile: AiraProfile;
  location: AiraLocation | null;
  namazSchedule: NamazSchedule | null;
  nearbyMosques: NearbyMosque[];
  wakeupEvent: { id: string; speechPrompt: string; displayText: string } | null;
  onRefreshLocation: () => void;
  onChangeVoice: (voice: VoiceOption) => void;
  onCreationAdded: (creation: AiraCreation) => void;
  onReminderAdded: (reminder: AiraReminder) => void;
  onNamazScheduleUpdated: (schedule: NamazSchedule) => void;
  onMosquesUpdated: (mosques: NearbyMosque[]) => void;
  onTestNamazWakeup: () => void;
  onEndCall: (transcripts: LiveTranscriptItem[]) => void;
  onSwitchToChat: (transcripts: LiveTranscriptItem[]) => void;
}

type ConnectionState = "idle" | "connecting" | "live" | "error" | "ended";

const WAVEFORM_BARS = 28;

function float32ToPcmBase64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function pcm24kBase64ToAudioBuffer(
  ctx: AudioContext,
  base64: string
): { buffer: AudioBuffer; peak: number } {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.length / 2);
  const audioBuffer = ctx.createBuffer(1, sampleCount, 24000);
  const channel = audioBuffer.getChannelData(0);
  const view = new DataView(bytes.buffer);
  let peak = 0;
  for (let i = 0; i < sampleCount; i++) {
    const val = view.getInt16(i * 2, true) / 32768;
    channel[i] = val;
    const abs = Math.abs(val);
    if (abs > peak) peak = abs;
  }
  return { buffer: audioBuffer, peak };
}

export function LiveVoicePanel({
  mode,
  voice,
  profile,
  location,
  namazSchedule,
  nearbyMosques,
  wakeupEvent,
  onRefreshLocation,
  onChangeVoice,
  onCreationAdded,
  onReminderAdded,
  onNamazScheduleUpdated,
  onMosquesUpdated,
  onTestNamazWakeup,
  onEndCall,
  onSwitchToChat,
}: LiveVoicePanelProps) {
  const [status, setStatus] = useState<ConnectionState>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isSilentOutput, setIsSilentOutput] = useState(false);
  const [transcripts, setTranscripts] = useState<LiveTranscriptItem[]>([]);
  const [liveSources, setLiveSources] = useState<GroundingSource[]>([]);
  const [pendingAction, setPendingAction] = useState<AiraActionCard | null>(
    null
  );
  const [recentCreation, setRecentCreation] = useState<AiraCreation | null>(
    null
  );
  const [recentReminder, setRecentReminder] = useState<AiraReminder | null>(
    null
  );
  const [activeTasks, setActiveTasks] = useState<AiraTaskEvent[]>([]);
  const [emblemFailed, setEmblemFailed] = useState(false);
  const [nowClock, setNowClock] = useState(() => getClientTimeContext());
  const [waveBars, setWaveBars] = useState<number[]>(() =>
    Array.from({ length: WAVEFORM_BARS }, () => 0.14)
  );
  const lastHandledWakeupIdRef = useRef<string | null>(null);

  const isMutedRef = useRef(false);
  const isSilentOutputRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const transcriptsRef = useRef<LiveTranscriptItem[]>([]);
  const levelRef = useRef<number>(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const sessionIdRef = useRef(0);
  const statusRef = useRef<ConnectionState>("idle");

  // Update real local device clock every 15s
  useEffect(() => {
    const id = setInterval(() => {
      setNowClock(getClientTimeContext());
    }, 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const stopQueuedOutput = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Already stopped
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    }
  }, []);

  useEffect(() => {
    isSilentOutputRef.current = isSilentOutput;
    if (isSilentOutput) {
      stopQueuedOutput();
    }
  }, [isSilentOutput, stopQueuedOutput]);

  useEffect(() => {
    transcriptsRef.current = transcripts;
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcripts]);

  // Crimson-Rose acoustic Orb ring animation + synced 28-bar live Waveform
  useEffect(() => {
    let rafId = 0;
    let phase = 0;
    let frameTick = 0;

    const render = () => {
      const canvas = canvasRef.current;
      levelRef.current *= 0.88;
      const amp = Math.min(1, levelRef.current);
      phase += 0.045 + amp * 0.085;
      frameTick += 1;

      if (frameTick % 2 === 0) {
        const nextBars: number[] = [];
        for (let i = 0; i < WAVEFORM_BARS; i++) {
          const centerDist = Math.abs(i - (WAVEFORM_BARS - 1) / 2) / (WAVEFORM_BARS / 2);
          const envelope = 1 - centerDist * 0.55;
          const wave =
            0.5 +
            0.5 * Math.sin(phase * 1.9 + i * 0.48) * Math.cos(phase * 0.8 - i * 0.25);
          const idleBase = statusRef.current === "live" ? 0.18 : 0.1;
          const h = Math.min(1, idleBase + (amp * 0.82 + 0.14) * wave * envelope);
          nextBars.push(h);
        }
        setWaveBars(nextBars);
      }

      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          const size = 240;
          if (canvas.width !== size * dpr) {
            canvas.width = size * dpr;
            canvas.height = size * dpr;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, size, size);

          const cx = size / 2;
          const cy = size / 2;

          // Subtle crimson radial aura behind orb
          const grad = ctx.createRadialGradient(cx, cy, 32, cx, cy, 114);
          if (isSilentOutputRef.current) {
            grad.addColorStop(0, "rgba(100, 116, 139, 0.20)");
            grad.addColorStop(1, "rgba(100, 116, 139, 0)");
          } else {
            grad.addColorStop(0, `rgba(255, 23, 68, ${0.26 + amp * 0.25})`);
            grad.addColorStop(0.6, `rgba(244, 63, 94, ${0.1 + amp * 0.12})`);
            grad.addColorStop(1, "rgba(255, 23, 68, 0)");
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, 114, 0, Math.PI * 2);
          ctx.fill();

          for (let ring = 0; ring < 3; ring++) {
            const baseRadius = 66 + ring * 14;
            const ringAmp = (4 + amp * 17) * (1 - ring * 0.22);
            ctx.beginPath();
            for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.12) {
              const offset =
                Math.sin(a * 4 + phase + ring * 1.4) *
                Math.cos(a * 2 - phase * 0.7) *
                ringAmp;
              const r = baseRadius + offset;
              const x = cx + Math.cos(a) * r;
              const y = cy + Math.sin(a) * r;
              if (a === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.strokeStyle = isSilentOutputRef.current
              ? ring === 0
                ? "rgba(148, 163, 184, 0.45)"
                : "rgba(148, 163, 184, 0.2)"
              : ring === 0
              ? "rgba(255, 23, 68, 0.85)"
              : ring === 1
              ? "rgba(251, 113, 133, 0.42)"
              : "rgba(255, 23, 68, 0.18)";
            ctx.lineWidth = ring === 0 ? 2.2 : 1.5;
            ctx.stroke();
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const cleanup = useCallback(() => {
    stopQueuedOutput();
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    inputCtxRef.current?.close().catch(() => {});
    inputCtxRef.current = null;
    outputCtxRef.current?.close().catch(() => {});
    outputCtxRef.current = null;
    if (wsRef.current && wsRef.current.readyState <= WebSocket.OPEN) {
      wsRef.current.close();
    }
    wsRef.current = null;
  }, [stopQueuedOutput]);

  const appendTranscript = useCallback(
    (role: "user" | "assistant", text: string) => {
      const clean = text.trim();
      if (!clean) return;
      setTranscripts((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === role && Date.now() - last.timestamp < 5000) {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...last,
            text: `${last.text} ${clean}`.replace(/\s+/g, " "),
            timestamp: Date.now(),
          };
          return updated;
        }
        return [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            role,
            text: clean,
            timestamp: Date.now(),
          },
        ];
      });
    },
    []
  );

  const startSession = useCallback(
    async (initialPromptText?: string) => {
      const mySession = ++sessionIdRef.current;
      cleanup();
      setStatus("connecting");
      setErrorMsg(null);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (mySession !== sessionIdRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const inputCtx = new AudioContext({ sampleRate: 16000 });
        const outputCtx = new AudioContext({ sampleRate: 24000 });
        inputCtxRef.current = inputCtx;
        outputCtxRef.current = outputCtx;
        nextStartTimeRef.current = outputCtx.currentTime;

        const timeCtx = getClientTimeContext();
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const params = new URLSearchParams({
          voice,
          mode,
          userName: profile.userName || "",
          primeName: profile.primeName || "",
          localTime: timeCtx.localString,
          tz: timeCtx.timeZone,
          dayPeriod: timeCtx.dayPeriod,
        });
        if (location) {
          params.set("lat", String(location.latitude));
          params.set("lng", String(location.longitude));
          if (location.label) params.set("locLabel", location.label);
        }

        const ws = new WebSocket(
          `${protocol}//${window.location.host}/live?${params.toString()}`
        );
        wsRef.current = ws;

        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (e) => {
          if (
            isMutedRef.current ||
            ws.readyState !== WebSocket.OPEN ||
            mySession !== sessionIdRef.current
          ) {
            return;
          }
          const samples = e.inputBuffer.getChannelData(0);
          let sum = 0;
          for (let i = 0; i < samples.length; i += 8) {
            sum += Math.abs(samples[i]);
          }
          const avg = sum / (samples.length / 8);
          levelRef.current = Math.max(levelRef.current, avg * 3.8);
          const base64 = float32ToPcmBase64(samples);
          ws.send(JSON.stringify({ audio: base64 }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);

        ws.onmessage = (event) => {
          if (mySession !== sessionIdRef.current) return;
          try {
            const msg = JSON.parse(event.data as string) as {
              ready?: boolean;
              audio?: string;
              inputTranscript?: string;
              outputTranscript?: string;
              interrupted?: boolean;
              sources?: GroundingSource[];
              creation?: AiraCreation;
              reminder?: AiraReminder;
              taskEvent?: AiraTaskEvent;
              openTarget?: string;
              namazSchedule?: NamazSchedule;
              mosques?: NearbyMosque[];
              mapsQuotaExceeded?: boolean;
              error?: string;
            };

            if (msg.ready) {
              setStatus("live");
              if (initialPromptText) {
                appendTranscript("user", initialPromptText);
                ws.send(JSON.stringify({ text: initialPromptText }));
              }
            }
            if (msg.error) {
              setErrorMsg(msg.error);
              setStatus("error");
            }
            if (msg.interrupted) {
              stopQueuedOutput();
            }
            if (msg.mapsQuotaExceeded) {
              window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
            }
            if (msg.namazSchedule) {
              onNamazScheduleUpdated(msg.namazSchedule);
            }
            if (msg.mosques && msg.mosques.length > 0) {
              onMosquesUpdated(msg.mosques);
            }
            if (msg.sources && msg.sources.length > 0) {
              setLiveSources(msg.sources);
            }
            if (msg.creation) {
              setRecentCreation(msg.creation);
              onCreationAdded(msg.creation);
            }
            if (msg.reminder) {
              setRecentReminder(msg.reminder);
              onReminderAdded(msg.reminder);
            }
            if (msg.taskEvent) {
              setActiveTasks((prev) => {
                const others = prev.filter((t) => t.id !== msg.taskEvent!.id);
                return [msg.taskEvent!, ...others].slice(0, 4);
              });
            }
            if (msg.openTarget) {
              const matched = parseAiraCommand(
                `open ${msg.openTarget}`,
                profile
              );
              if (matched) setPendingAction(matched);
            }
            if (msg.inputTranscript) {
              appendTranscript("user", msg.inputTranscript);
              if (isSilenceCommand(msg.inputTranscript)) {
                isSilentOutputRef.current = true;
                setIsSilentOutput(true);
                stopQueuedOutput();
              } else if (
                isSilentOutputRef.current &&
                isResumeOrWakeCommand(msg.inputTranscript)
              ) {
                isSilentOutputRef.current = false;
                setIsSilentOutput(false);
              }
            }
            if (msg.outputTranscript) {
              appendTranscript("assistant", msg.outputTranscript);
            }
            if (
              msg.audio &&
              outputCtxRef.current &&
              !isSilentOutputRef.current
            ) {
              const ctx = outputCtxRef.current;
              const { buffer, peak } = pcm24kBase64ToAudioBuffer(
                ctx,
                msg.audio
              );
              levelRef.current = Math.max(levelRef.current, peak * 1.45);

              const src = ctx.createBufferSource();
              src.buffer = buffer;
              src.connect(ctx.destination);

              const startAt = Math.max(
                ctx.currentTime,
                nextStartTimeRef.current
              );
              src.start(startAt);
              nextStartTimeRef.current = startAt + buffer.duration;
              activeSourcesRef.current.add(src);
              src.onended = () => {
                activeSourcesRef.current.delete(src);
              };
            }
          } catch {
            // Ignore malformed socket message
          }
        };

        ws.onerror = () => {
          if (mySession === sessionIdRef.current) {
            setErrorMsg("Live voice connection encountered an error.");
            setStatus("error");
          }
        };

        ws.onclose = () => {
          if (mySession === sessionIdRef.current) {
            setStatus((prev) =>
              prev === "error" || prev === "idle" ? prev : "ended"
            );
          }
        };
      } catch (err) {
        if (mySession === sessionIdRef.current) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Could not access microphone for live voice."
          );
          setStatus("error");
        }
      }
    },
    [
      appendTranscript,
      cleanup,
      location,
      mode,
      onCreationAdded,
      onMosquesUpdated,
      onNamazScheduleUpdated,
      onReminderAdded,
      profile,
      stopQueuedOutput,
      voice,
    ]
  );

  // Auto-connect immediately if microphone permission is already granted (Voice-First!)
  useEffect(() => {
    let active = true;
    const checkMicPermission = async () => {
      try {
        if (navigator.permissions?.query) {
          const perm = await navigator.permissions.query({
            name: "microphone" as PermissionName,
          });
          if (active && perm.state === "granted") {
            void startSession();
          }
        }
      } catch {
        // Browsers without permissions.query keep clean idle tap-to-start orb
      }
    };
    void checkMicPermission();
    return () => {
      active = false;
      sessionIdRef.current += 1;
      cleanup();
    };
  }, [cleanup, startSession]);

  // Auto-wakeup Aira out of silent mode & announce Namaz + Masjid when triggered
  useEffect(() => {
    if (!wakeupEvent) return;
    if (lastHandledWakeupIdRef.current === wakeupEvent.id) return;
    lastHandledWakeupIdRef.current = wakeupEvent.id;

    isSilentOutputRef.current = false;
    setIsSilentOutput(false);
    appendTranscript("assistant", wakeupEvent.displayText);

    if (
      statusRef.current === "live" &&
      wsRef.current?.readyState === WebSocket.OPEN
    ) {
      wsRef.current.send(JSON.stringify({ text: wakeupEvent.speechPrompt }));
    }
  }, [appendTranscript, wakeupEvent]);

  const sendQuickVoicePrompt = (promptText: string) => {
    if (
      statusRef.current === "live" &&
      wsRef.current?.readyState === WebSocket.OPEN
    ) {
      appendTranscript("user", promptText);
      wsRef.current.send(JSON.stringify({ text: promptText }));
    } else {
      void startSession(promptText);
    }
  };

  const handleFinish = () => {
    sessionIdRef.current += 1;
    cleanup();
    onEndCall(transcriptsRef.current);
  };

  const isActiveAura = status === "live" && !isMuted && !isSilentOutput;

  return (
    <div
      className={`flex flex-1 flex-col items-center justify-between px-4 py-5 overflow-y-auto transition-shadow duration-500 ${
        isActiveAura
          ? "shadow-[inset_0_0_64px_rgba(255,23,68,0.18)]"
          : ""
      }`}
    >
      {/* Top Voice Controls & Real Local Clock */}
      <div className="flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3.5 dark:border-rose-950/50">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {profile.userName ? `Aira · ${profile.userName}` : "Aira Live"}
            </h2>
            {profile.primeName && (
              <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                <Heart className="h-3 w-3 fill-current" />
                <span>Prime: {profile.primeName}</span>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
              <Clock className="h-3 w-3 text-[#FF1744]" />
              <span>{nowClock.localString}</span>
            </span>
            {namazSchedule && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-rose-600 dark:text-rose-300">
                  Next: {namazSchedule.nextPrayer.urduName} {namazSchedule.nextPrayer.time12}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              {status === "idle" && "Tap orb to talk hands-free"}
              {status === "connecting" && "Connecting voice stream..."}
              {status === "live" &&
                (isMuted
                  ? "Mic muted — tap mic to resume"
                  : isSilentOutput
                  ? "Chup mode — say 'Aira' or 'ab bolo' to wake"
                  : "Listening — say 'chup' to silence me")}
              {status === "error" && "Connection interrupted — tap orb to retry"}
              {status === "ended" && "Voice paused — tap orb to reconnect"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefreshLocation}
            title="Share live GPS for local weather & news"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              location
                ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#10131C] dark:text-slate-200"
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>{location ? "GPS Live" : "Share GPS"}</span>
          </button>

          <select
            aria-label="Voice profile"
            value={voice}
            onChange={(e) => onChangeVoice(e.target.value as VoiceOption)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#FF1744] focus:outline-none dark:border-slate-800 dark:bg-[#10131C] dark:text-slate-100"
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} ({v.tone})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Center Crimson Acoustic Orb & Live 28-Bar Waveform */}
      <div className="my-3 flex flex-col items-center">
        <button
          type="button"
          onClick={() => {
            if (
              status === "idle" ||
              status === "error" ||
              status === "ended"
            ) {
              void startSession();
            } else if (isSilentOutput) {
              setIsSilentOutput(false);
            }
          }}
          aria-label={
            status === "live"
              ? "Aira voice orb active"
              : "Start live voice with Aira"
          }
          className="relative flex h-[220px] w-[220px] items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF1744]"
        >
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 h-[220px] w-[220px]"
          />
          <div className="relative z-10 flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-2 border-[#FF1744]/70 bg-[#10131C] shadow-[0_0_28px_rgba(255,23,68,0.45)] transition-transform hover:scale-[1.03]">
            {!emblemFailed ? (
              <img
                src={EMBLEM_SRC}
                alt="Aira live voice"
                referrerPolicy="no-referrer"
                onError={() => setEmblemFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="font-display text-3xl font-bold text-[#FF1744]">
                Aira
              </span>
            )}
          </div>
        </button>

        {/* Live 28-bar Crimson Waveform */}
        <div
          aria-hidden="true"
          className="mt-1 flex h-9 items-center justify-center gap-1 px-4"
        >
          {waveBars.map((val, idx) => (
            <span
              key={idx}
              style={{ height: `${Math.max(4, Math.round(val * 32))}px` }}
              className={`w-1 rounded-full transition-[height] duration-75 ${
                isSilentOutput
                  ? "bg-slate-500/40"
                  : "bg-gradient-to-t from-[#FF1744] to-rose-300"
              }`}
            />
          ))}
        </div>

        {status === "idle" && (
          <button
            type="button"
            onClick={() => void startSession()}
            className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#FF1744] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_4px_20px_rgba(255,23,68,0.35)] transition-colors hover:bg-rose-600"
          >
            <Mic className="h-4 w-4" />
            <span>Start Hands-Free Voice</span>
          </button>
        )}

        {status === "connecting" && (
          <div className="mt-2 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF1744]" />
            <span>Starting live audio...</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-3 flex max-w-md items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Quick Voice & Parallel Multitask Prompts */}
        <div className="mt-3.5 flex max-w-xl flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (
                statusRef.current === "live" &&
                wsRef.current?.readyState === WebSocket.OPEN
              ) {
                sendQuickVoicePrompt(
                  "Aira abhi ka time, agli Namaz aur meri live location ke qareeb sabse nazdeek Masjid aur paidal/drive safar batao."
                );
              } else {
                onTestNamazWakeup();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:border-[#FF1744] hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <Compass className="h-3.5 w-3.5 text-[#FF1744]" />
            <span>Namaz &amp; Nearest Masjid</span>
          </button>
          <button
            type="button"
            onClick={() =>
              sendQuickVoicePrompt(
                "Aira aaj ka live mausam, taza news aur mere liye ek chota action plan ek saath banao."
              )
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#FF1744] hover:text-[#FF1744] dark:border-slate-800 dark:bg-[#10131C] dark:text-slate-200"
          >
            Parallel Weather + News + Plan
          </button>
          <button
            type="button"
            onClick={() => onSwitchToChat(transcriptsRef.current)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#FF1744] hover:text-[#FF1744] dark:border-slate-800 dark:bg-[#10131C] dark:text-slate-200"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Text &amp; Screen Upload</span>
          </button>
        </div>
      </div>

      {/* Parallel Background Tasks + Creations + Reminders + Masjid Map + Grounded Web Links + Transcript */}
      <div className="w-full max-w-2xl space-y-2.5">
        {(nearbyMosques.length > 0 || namazSchedule) && (
          <MosqueMapCard
            location={location}
            namazSchedule={namazSchedule}
            mosques={nearbyMosques}
          />
        )}

        {activeTasks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200/70 bg-rose-50/50 px-3 py-2 text-[11px] dark:border-rose-950/60 dark:bg-[#10131C]">
            <span className="font-semibold text-[#FF1744]">Background Tasks:</span>
            {activeTasks.map((t) => (
              <span
                key={t.id}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                {t.status === "running" ? (
                  <Loader2 className="h-3 w-3 animate-spin text-[#FF1744]" />
                ) : (
                  <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                )}
                <span>{t.title}</span>
              </span>
            ))}
          </div>
        )}

        {recentReminder && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2 text-xs dark:border-rose-900/60 dark:bg-rose-950/30">
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 shrink-0 text-[#FF1744]" />
              <span className="font-medium text-slate-900 dark:text-white">
                Reminder scheduled: {recentReminder.title} (
                {new Date(recentReminder.triggerAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                )
              </span>
            </div>
          </div>
        )}

        {recentCreation && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs dark:border-rose-900/60 dark:bg-rose-950/30">
            <div className="flex items-start gap-2">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#FF1744]" />
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  Saved to Creations: {recentCreation.title}
                </div>
                <div className="mt-0.5 line-clamp-2 text-slate-600 dark:text-slate-300">
                  {recentCreation.content}
                </div>
              </div>
            </div>
          </div>
        )}

        {pendingAction?.href && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs dark:border-slate-800 dark:bg-[#10131C]">
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {pendingAction.label}
            </span>
            <a
              href={pendingAction.href}
              target={
                pendingAction.href.startsWith("http") ? "_blank" : undefined
              }
              rel={
                pendingAction.href.startsWith("http")
                  ? "noopener noreferrer"
                  : undefined
              }
              className="inline-flex items-center gap-1 rounded-lg bg-[#FF1744] px-3 py-1 font-semibold text-white hover:bg-rose-600"
            >
              <span>Open</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}

        {liveSources.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/80 px-3 py-2 dark:border-slate-800 dark:bg-[#10131C]/80">
            <Globe className="mr-1 h-3.5 w-3.5 text-[#FF1744]" />
            {liveSources.map((src) => (
              <a
                key={src.uri}
                href={src.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-[200px] items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-[#FF1744] hover:text-[#FF1744] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <span className="truncate">{src.title}</span>
                <ExternalLink className="h-2.5 w-2.5 shrink-0" />
              </a>
            ))}
          </div>
        )}

        <div
          ref={scrollRef}
          className="max-h-40 w-full space-y-2 overflow-y-auto rounded-xl border border-slate-200/80 bg-white/80 p-4 dark:border-slate-800 dark:bg-[#10131C]/90"
        >
          {transcripts.length === 0 ? (
            <p className="py-2 text-center text-xs text-slate-500 dark:text-slate-400">
              Say &ldquo;Hey Aira&rdquo;, ask multiple tasks at once, or just chat playfully. Say &ldquo;chup&rdquo; anytime to silence me.
            </p>
          ) : (
            transcripts.map((item) => (
              <div key={item.id} className="text-sm leading-relaxed">
                <span
                  className={`mr-2 font-display font-semibold ${
                    item.role === "assistant"
                      ? "text-[#FF1744]"
                      : "text-slate-900 dark:text-white"
                  }`}
                >
                  {item.role === "user" ? "You:" : "Aira:"}
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  {item.text}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Call Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setIsMuted((m) => !m)}
          className={`flex h-11 items-center gap-2 whitespace-nowrap rounded-xl border px-4 text-xs font-semibold transition-colors ${
            isMuted
              ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
              : "border-slate-200 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#10131C] dark:text-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          {isMuted ? (
            <>
              <MicOff className="h-4 w-4" />
              <span>Unmute Mic</span>
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" />
              <span>Mute Mic</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsSilentOutput((s) => !s)}
          className={`flex h-11 items-center gap-2 whitespace-nowrap rounded-xl border px-4 text-xs font-semibold transition-colors ${
            isSilentOutput
              ? "border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
              : "border-slate-200 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#10131C] dark:text-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          {isSilentOutput ? (
            <>
              <VolumeX className="h-4 w-4" />
              <span>Chup Mode On</span>
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4" />
              <span>Voice On</span>
            </>
          )}
        </button>

        {status === "live" || status === "connecting" ? (
          <button
            type="button"
            onClick={handleFinish}
            className="flex h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-[#FF1744] px-5 text-xs font-semibold text-white transition-colors hover:bg-rose-600"
          >
            <PhoneOff className="h-4 w-4" />
            <span>Save &amp; Switch to Chat</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSwitchToChat(transcriptsRef.current)}
            className="flex h-11 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-[#10131C] dark:text-slate-100"
          >
            <MessageSquare className="h-4 w-4" />
            <span>Switch to Chat</span>
          </button>
        )}
      </div>
    </div>
  );
}
