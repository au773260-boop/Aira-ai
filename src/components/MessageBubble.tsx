import { Fragment, useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  Square,
  Volume2,
  AlertCircle,
  ExternalLink,
  Phone,
  Smartphone,
  Globe,
} from "lucide-react";
import { AiraLocation, ChatMessage } from "../types";
import { EMBLEM_SRC } from "./Sidebar";
import { MosqueMapCard } from "./MosqueMapCard";

interface MessageBubbleProps {
  message: ChatMessage;
  location?: AiraLocation | null;
  isStreaming?: boolean;
  isSpeaking?: boolean;
  isLoadingAudio?: boolean;
  onToggleSpeak?: (message: ChatMessage) => void;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push(
        <code
          key={match.index}
          className="rounded bg-slate-200/75 px-1.5 py-0.5 font-mono text-[13px] text-slate-900 dark:bg-slate-800 dark:text-slate-100"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push(
        <strong
          key={match.index}
          className="font-semibold text-slate-900 dark:text-white"
        >
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push(
        <em key={match.index} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 text-slate-100 dark:border-slate-800">
      <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2 text-xs text-slate-400">
        <span className="font-mono">{lang || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function FormattedMarkdown({ text }: { text: string }) {
  const cleanedText = text
    .replace(/<AIRA_NOTE[\s\S]*?<\/AIRA_NOTE>/gi, "")
    .replace(/<AIRA_REMINDER[\s\S]*?<\/AIRA_REMINDER>/gi, "")
    .trim();
  const segments = cleanedText.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-[15px] leading-[1.65] text-slate-800 dark:text-slate-200">
      {segments.map((segment, idx) => {
        if (segment.startsWith("```") && segment.endsWith("```")) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf("\n");
          const lang =
            firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : "";
          const code =
            firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
          return <CodeBlock key={idx} code={code} lang={lang} />;
        }

        const lines = segment.split("\n");
        return (
          <Fragment key={idx}>
            {lines.map((line, lineIdx) => {
              const trimmed = line.trim();
              if (!trimmed) {
                return <div key={lineIdx} className="h-1" />;
              }
              if (trimmed.startsWith("### ")) {
                return (
                  <h4
                    key={lineIdx}
                    className="pt-1 font-display text-base font-semibold text-slate-900 dark:text-white"
                  >
                    {renderInlineFormatting(trimmed.slice(4))}
                  </h4>
                );
              }
              if (trimmed.startsWith("## ")) {
                return (
                  <h3
                    key={lineIdx}
                    className="pt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-white"
                  >
                    {renderInlineFormatting(trimmed.slice(3))}
                  </h3>
                );
              }
              if (trimmed.startsWith("# ")) {
                return (
                  <h2
                    key={lineIdx}
                    className="pt-2 font-display text-xl font-bold text-slate-900 dark:text-white"
                  >
                    {renderInlineFormatting(trimmed.slice(2))}
                  </h2>
                );
              }
              if (/^[-*•]\s+/.test(trimmed)) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2.5 pl-1">
                    <span
                      aria-hidden="true"
                      className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500"
                    />
                    <span className="flex-1">
                      {renderInlineFormatting(trimmed.replace(/^[-*•]\s+/, ""))}
                    </span>
                  </div>
                );
              }
              const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
              if (numMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2.5 pl-1">
                    <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                      {numMatch[1]}.
                    </span>
                    <span className="flex-1">
                      {renderInlineFormatting(numMatch[2])}
                    </span>
                  </div>
                );
              }
              return <p key={lineIdx}>{renderInlineFormatting(line)}</p>;
            })}
          </Fragment>
        );
      })}
    </div>
  );
}

export function MessageBubble({
  message,
  location,
  isStreaming,
  isSpeaking,
  isLoadingAudio,
  onToggleSpeak,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%] sm:max-w-[70%] space-y-2">
          {message.media?.previewUrl && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-black dark:border-slate-800">
              {message.media.kind === "video" ? (
                <video
                  src={message.media.previewUrl}
                  controls
                  className="max-h-72 w-full"
                />
              ) : (
                <img
                  src={message.media.previewUrl}
                  alt="Uploaded screenshot"
                  referrerPolicy="no-referrer"
                  className="max-h-64 w-auto object-cover"
                />
              )}
            </div>
          )}
          {message.text && (
            <div className="rounded-2xl rounded-br-sm bg-slate-900 px-4 py-3 text-[15px] leading-relaxed text-white dark:bg-[#FF1744]">
              <p className="whitespace-pre-wrap">{message.text}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3.5">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-rose-900/60 dark:bg-[#141824]">
        {!avatarFailed ? (
          <img
            src={EMBLEM_SRC}
            alt="Aira"
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="font-display text-xs font-bold text-[#FF1744]">
            A
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-display font-semibold text-slate-900 dark:text-white">
            Aira
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {new Date(message.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>

        {message.isError ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/80 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{message.text}</span>
          </div>
        ) : message.text ? (
          <FormattedMarkdown text={message.text} />
        ) : (
          <div className="flex items-center gap-2 py-1 text-sm text-slate-500 dark:text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#FF1744]" />
            <span>Aira is thinking...</span>
          </div>
        )}

        {message.sources && message.sources.length > 0 && !isStreaming && (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-[#10131C]/80">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <Globe className="h-3.5 w-3.5 text-[#FF1744]" />
              <span>Live Web Sources</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {message.sources.map((src) => (
                <a
                  key={src.uri}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-[260px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-[#FF1744] hover:text-[#FF1744] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}

        {(message.namazSchedule ||
          (message.mosques && message.mosques.length > 0)) &&
          !isStreaming && (
            <MosqueMapCard
              location={location}
              namazSchedule={message.namazSchedule}
              mosques={message.mosques}
            />
          )}

        {message.action && !isStreaming && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-[#10131C]">
            <div className="flex min-w-0 items-center gap-2.5">
              {message.action.type === "call_prime" ? (
                <Phone className="h-4 w-4 shrink-0 text-[#FF1744]" />
              ) : (
                <Smartphone className="h-4 w-4 shrink-0 text-[#FF1744]" />
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {message.action.label}
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {message.action.detail}
                </div>
              </div>
            </div>

            {message.action.href && (
              <a
                href={message.action.href}
                target={message.action.href.startsWith("http") ? "_blank" : undefined}
                rel={
                  message.action.href.startsWith("http")
                    ? "noopener noreferrer"
                    : undefined
                }
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#FF1744] px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-600"
              >
                <span>Run</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}

        {!isStreaming && !message.isError && message.text && (
          <div className="flex items-center gap-2 pt-0.5">
            {onToggleSpeak && (
              <button
                type="button"
                onClick={() => onToggleSpeak(message)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  isSpeaking
                    ? "bg-[#FF1744] text-white hover:bg-rose-600"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                }`}
              >
                {isLoadingAudio ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Preparing voice...</span>
                  </>
                ) : isSpeaking ? (
                  <>
                    <Square className="h-3 w-3 fill-current" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Listen</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyMessage}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
