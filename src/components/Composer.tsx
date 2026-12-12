import { useRef, useState } from "react";
import {
  ArrowUp,
  ImagePlus,
  Loader2,
  Mic,
  Square,
  X,
  AudioLines,
  Film,
} from "lucide-react";
import { MediaAttachment } from "../types";

interface ComposerProps {
  isStreaming: boolean;
  onSend: (text: string, media?: MediaAttachment) => void;
  onStopStreaming: () => void;
  onOpenVoiceCall: () => void;
}

const MAX_MEDIA_BYTES = 20 * 1024 * 1024; // 20 MB

export function Composer({
  isStreaming,
  onSend,
  onStopStreaming,
  onOpenVoiceCall,
}: ComposerProps) {
  const [text, setText] = useState("");
  const [attachment, setAttachment] = useState<MediaAttachment | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  const handleSubmit = () => {
    if (isStreaming) return;
    const trimmed = text.trim();
    if (!trimmed && !attachment) return;
    onSend(trimmed, attachment || undefined);
    setText("");
    setAttachment(null);
    setStatusError(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_MEDIA_BYTES) {
      setStatusError(
        "File is larger than 20 MB. Please upload a shorter screen recording or screenshot."
      );
      e.target.value = "";
      return;
    }

    const isVideo = file.type.startsWith("video/");
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      if (commaIdx !== -1) {
        const base64 = result.slice(commaIdx + 1);
        setAttachment({
          kind: isVideo ? "video" : "image",
          data: base64,
          mimeType: file.type || (isVideo ? "video/mp4" : "image/png"),
          previewUrl: result,
          name: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const toggleDictation = async () => {
    setStatusError(null);
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 200) return;

        setIsTranscribing(true);
        try {
          const reader = new FileReader();
          const base64 = await new Promise<string>((resolve, reject) => {
            reader.onload = () => {
              const res = typeof reader.result === "string" ? reader.result : "";
              const idx = res.indexOf(",");
              resolve(idx !== -1 ? res.slice(idx + 1) : "");
            };
            reader.onerror = () => reject(new Error("Failed to read audio."));
            reader.readAsDataURL(blob);
          });

          const response = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audioBase64: base64, mimeType }),
          });
          const data = (await response.json()) as {
            text?: string;
            error?: string;
          };
          if (!response.ok) {
            throw new Error(data.error || "Transcription failed.");
          }
          if (data.text) {
            setText((prev) =>
              prev ? `${prev.trimEnd()} ${data.text}` : data.text || ""
            );
            requestAnimationFrame(adjustHeight);
            textareaRef.current?.focus();
          }
        } catch (err) {
          setStatusError(
            err instanceof Error ? err.message : "Could not transcribe audio."
          );
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setStatusError("Microphone permission denied or unavailable.");
      setIsRecording(false);
    }
  };

  const canSend =
    (text.trim().length > 0 || Boolean(attachment)) && !isTranscribing;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-5 pt-2">
      {statusError && (
        <div className="mb-2 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <span>{statusError}</span>
          <button
            type="button"
            onClick={() => setStatusError(null)}
            aria-label="Dismiss error"
            className="ml-2 hover:opacity-80"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs transition-colors focus-within:border-[#FF1744] dark:border-slate-800 dark:bg-[#10131C] dark:focus-within:border-[#FF1744]">
        {attachment && (
          <div className="px-3.5 pt-3">
            <div className="relative inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5 pr-7 dark:border-slate-700 dark:bg-slate-900">
              {attachment.kind === "video" ? (
                <div className="flex items-center gap-2 px-1.5 py-1">
                  <Film className="h-5 w-5 text-[#FF1744]" />
                  <span className="max-w-[200px] truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                    {attachment.name || "Screen recording"}
                  </span>
                </div>
              ) : (
                <img
                  src={attachment.previewUrl}
                  alt="Attachment preview"
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-lg object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label="Remove attachment"
                className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white hover:bg-slate-700 dark:bg-slate-200 dark:text-slate-900"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            adjustHeight();
          }}
          onKeyDown={handleKeyDown}
          placeholder="Ask Aira anything, attach a screenshot or screen recording..."
          aria-label="Message Aira"
          className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
        />

        <div className="flex items-center justify-between px-3 pb-2.5 pt-1">
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/mp4,video/webm,video/quicktime"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach screenshot or screen recording"
              aria-label="Attach screenshot or screen recording"
              className="flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <ImagePlus className="h-[18px] w-[18px]" />
              <span className="hidden sm:inline">Screen / Media</span>
            </button>

            <button
              type="button"
              onClick={toggleDictation}
              disabled={isTranscribing}
              title={isRecording ? "Stop recording" : "Voice note to text"}
              aria-label={isRecording ? "Stop recording" : "Record voice note"}
              className={`flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors ${
                isRecording
                  ? "bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-950/50 dark:text-red-400"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              }`}
            >
              {isTranscribing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#FF1744]" />
                  <span className="hidden sm:inline">Transcribing...</span>
                </>
              ) : isRecording ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Stop</span>
                </>
              ) : (
                <Mic className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenVoiceCall}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <AudioLines className="h-3.5 w-3.5 text-[#FF1744]" />
              <span>Voice</span>
            </button>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                aria-label="Stop response"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white transition-colors hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSend}
                aria-label="Send message"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF1744] text-white transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
