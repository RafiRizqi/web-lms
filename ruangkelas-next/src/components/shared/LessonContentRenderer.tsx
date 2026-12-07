"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatSecondsMmSs } from "@/lib/format";
import type { ContentType } from "@/types/lms";

function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function isSafeHttpsOrRelativeUrl(raw: string): boolean {
  if (raw.startsWith("/")) return !raw.startsWith("//");
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let key = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push(
        <strong key={key++} className="font-bold text-[#1c3529]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded-[5px] bg-[#f3efe2] border border-[#dfd9c7] font-mono text-[12px] text-[#214a38]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("[")) {
      const closeBracket = token.indexOf("]");
      const label = token.slice(1, closeBracket);
      const href = token.slice(closeBracket + 2, -1).trim();
      if (isSafeHttpUrl(href)) {
        tokens.push(
          <a
            key={key++}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#214a38] font-semibold underline hover:text-[#1c3529]"
          >
            {label}
          </a>
        );
      } else {
        tokens.push(label);
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export function MarkdownContent({ source }: { source: string }) {
  const lines = String(source || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={key++}
          className="bg-[#1c3529] text-[#f4f2e8] rounded-[10px] p-3.5 overflow-x-auto text-[12px] font-mono leading-[1.6] border border-[#a37e50]/30"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
      continue;
    }

    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h4 key={key++} className="font-bold text-[15px] text-[#1e2c25] pt-1">
          {renderInlineMarkdown(trimmed.slice(4))}
        </h4>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h3 key={key++} className="font-bold text-[18px] text-[#1c3529] pt-1">
          {renderInlineMarkdown(trimmed.slice(3))}
        </h3>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("# ")) {
      blocks.push(
        <h2 key={key++} className="font-bold text-[20px] text-[#1c3529] pt-1">
          {renderInlineMarkdown(trimmed.slice(2))}
        </h2>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={key++}
          className="border-l-4 border-[#214a38] bg-[#f3efe2] px-4 py-3 rounded-r-[10px] text-[13px] leading-[1.6] text-[#1e2c25]"
        >
          {renderInlineMarkdown(quoteLines.join(" "))}
        </blockquote>
      );
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={key++} className="flex flex-col gap-1.5 pl-1">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-[14px] leading-[1.6] text-[#1e2c25]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#214a38] mt-2.5 shrink-0" />
              <span>{renderInlineMarkdown(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol key={key++} className="flex flex-col gap-1.5 list-decimal pl-5 text-[14px] leading-[1.6] text-[#1e2c25]">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    const paraLines: string[] = [trimmed];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith("> ") &&
      !lines[i].trim().startsWith("```") &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p key={key++} className="text-[14px] leading-[1.7] text-[#1e2c25]">
        {renderInlineMarkdown(paraLines.join(" "))}
      </p>
    );
  }

  return <div className="flex flex-col gap-3">{blocks}</div>;
}

type VideoTarget =
  | { kind: "youtube"; videoId: string; embedSrc: string }
  | { kind: "vimeo"; src: string }
  | { kind: "video"; src: string }
  | { kind: "link"; src: string };

function getVideoTarget(rawUrl: string): VideoTarget | null {
  const url = rawUrl.trim();
  if (!url || !isSafeHttpUrl(url)) return null;

  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();

    if (host.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) {
        return { kind: "youtube", videoId: v, embedSrc: `https://www.youtube.com/embed/${encodeURIComponent(v)}` };
      }
      if (u.pathname.startsWith("/embed/")) {
        const seg = u.pathname.split("/").filter(Boolean)[1];
        if (seg) return { kind: "youtube", videoId: seg, embedSrc: `https://www.youtube.com/embed/${encodeURIComponent(seg)}` };
      }
    }
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\//, "");
      if (id) return { kind: "youtube", videoId: id, embedSrc: `https://www.youtube.com/embed/${encodeURIComponent(id)}` };
    }
    if (host.includes("vimeo.com")) {
      const id = u.pathname.split("/").filter(Boolean).pop();
      if (id && /^\d+$/.test(id)) {
        return { kind: "vimeo", src: `https://player.vimeo.com/video/${id}` };
      }
    }
    if (/\.(mp4|webm|ogg)(\?|$)/i.test(u.pathname)) {
      return { kind: "video", src: url };
    }
  } catch {
    return null;
  }

  return { kind: "link", src: url };
}

interface YTPlayerInstance {
  getCurrentTime: () => number;
  getDuration: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement | string,
    opts: {
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: () => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
  };
}

let ytApiPromise: Promise<YTNamespace | null> | null = null;

function loadYouTubeApi(): Promise<YTNamespace | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const win = window as unknown as { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void };
  if (win.YT && typeof win.YT.Player === "function") {
    return Promise.resolve(win.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 5000);
    const prevReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      if (typeof prevReady === "function") prevReady();
      resolve(win.YT ?? null);
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function parseTimestampInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return Math.max(0, Number(trimmed));
  const parts = trimmed.split(":").map((p) => Number(p.trim()));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function getSafeHost(rawUrl: string): string {
  if (rawUrl.startsWith("/")) return "Server Lokal Ruangkelas";
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return "Tautan Eksternal";
  }
}

function VideoPlayerWithResume({
  lessonId,
  video,
  title,
  initialVideoSeconds,
  videoDurationSecs,
  syncState = "idle",
  onVideoProgress,
}: {
  lessonId?: string;
  video: VideoTarget;
  title: string;
  initialVideoSeconds: number;
  videoDurationSecs: number | null;
  syncState?: "idle" | "saving" | "saved";
  onVideoProgress?: (
    seconds: number,
    durationSecs: number | null,
    opts?: { completed?: boolean; immediate?: boolean }
  ) => void;
}) {
  const htmlVideoRef = useRef<HTMLVideoElement | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const latestPosRef = useRef<{ seconds: number; duration: number | null }>({
    seconds: initialVideoSeconds,
    duration: videoDurationSecs,
  });
  const lastSavedAtRef = useRef<number>(0);
  const autoCompletedRef = useRef<boolean>(false);
  const appliedInitialSeekRef = useRef<boolean>(false);

  const [ytFallback, setYtFallback] = useState(false);
  const [manualInput, setManualInput] = useState(() =>
    initialVideoSeconds > 0 ? formatSecondsMmSs(initialVideoSeconds) : ""
  );

  // Sync ref when saved position updates externally (without recreating YT player)
  useEffect(() => {
    latestPosRef.current = {
      seconds: initialVideoSeconds,
      duration: videoDurationSecs,
    };
    setManualInput(initialVideoSeconds > 0 ? formatSecondsMmSs(initialVideoSeconds) : "");
  }, [lessonId, initialVideoSeconds, videoDurationSecs]);

  // Reset per-lesson flags when lesson changes
  useEffect(() => {
    appliedInitialSeekRef.current = false;
    autoCompletedRef.current = false;
    lastSavedAtRef.current = 0;
    setYtFallback(false);
  }, [lessonId]);

  const onProgressRef = useRef(onVideoProgress);
  onProgressRef.current = onVideoProgress;

  const emitPosition = (seconds: number, durationSecs: number | null, opts?: { completed?: boolean; immediate?: boolean }) => {
    const cleanSec = Math.max(0, Math.floor(seconds));
    const cleanDur = durationSecs && durationSecs > 0 ? Math.floor(durationSecs) : null;
    latestPosRef.current = { seconds: cleanSec, duration: cleanDur };

    const isNearEnd = Boolean(cleanDur && cleanDur >= 10 && cleanSec / cleanDur >= 0.95);
    const shouldComplete = Boolean(opts?.completed || (isNearEnd && !autoCompletedRef.current));
    if (shouldComplete) {
      autoCompletedRef.current = true;
    }

    const now = Date.now();
    if (!opts?.immediate && !shouldComplete && now - lastSavedAtRef.current < 4500) {
      return;
    }
    lastSavedAtRef.current = now;
    onProgressRef.current?.(cleanSec, cleanDur, {
      completed: shouldComplete,
      immediate: opts?.immediate || shouldComplete,
    });
  };

  // YouTube IFrame Player API integration
  useEffect(() => {
    if (video.kind !== "youtube") return;
    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    const startAt = Math.max(0, Math.floor(latestPosRef.current.seconds));

    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      if (!YT || !ytContainerRef.current) {
        setYtFallback(true);
        return;
      }

      ytContainerRef.current.innerHTML = "";
      const hostEl = document.createElement("div");
      hostEl.className = "w-full h-full";
      ytContainerRef.current.appendChild(hostEl);

      try {
        const player = new YT.Player(hostEl, {
          videoId: video.videoId,
          playerVars: {
            start: startAt,
            rel: 0,
            modestbranding: 1,
          },
          events: {
            onStateChange: (ev) => {
              const cur = Number(player.getCurrentTime?.() ?? 0);
              const dur = Number(player.getDuration?.() ?? 0);
              const validDur = dur > 0 ? dur : latestPosRef.current.duration;

              // 1 = PLAYING, 2 = PAUSED, 0 = ENDED
              if (ev.data === 1) {
                if (pollTimer) clearInterval(pollTimer);
                pollTimer = setInterval(() => {
                  const t = Number(player.getCurrentTime?.() ?? 0);
                  const d = Number(player.getDuration?.() ?? 0);
                  if (t > 0) emitPosition(t, d > 0 ? d : validDur);
                }, 4000);
              } else {
                if (pollTimer) {
                  clearInterval(pollTimer);
                  pollTimer = null;
                }
                if (ev.data === 2) {
                  emitPosition(cur, validDur, { immediate: true });
                } else if (ev.data === 0) {
                  emitPosition(validDur ?? cur, validDur, { completed: true, immediate: true });
                }
              }
            },
            onError: () => {
              setYtFallback(true);
            },
          },
        });
        ytPlayerRef.current = player;
      } catch {
        setYtFallback(true);
      }
    });

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      const p = ytPlayerRef.current;
      if (p) {
        try {
          const t = Number(p.getCurrentTime?.() ?? latestPosRef.current.seconds);
          const d = Number(p.getDuration?.() ?? latestPosRef.current.duration ?? 0);
          if (t > 0) {
            onProgressRef.current?.(Math.floor(t), d > 0 ? Math.floor(d) : latestPosRef.current.duration, {
              immediate: true,
            });
          }
          p.destroy();
        } catch {
          // Ignore teardown errors
        }
        ytPlayerRef.current = null;
      }
    };
  }, [lessonId, video.kind, video.kind === "youtube" ? video.videoId : ""]);

  // Flush playback position on tab hide / page unload for cross-device resume
  useEffect(() => {
    const flush = () => {
      let sec = latestPosRef.current.seconds;
      let dur = latestPosRef.current.duration;

      if (htmlVideoRef.current) {
        sec = htmlVideoRef.current.currentTime || sec;
        if (Number.isFinite(htmlVideoRef.current.duration) && htmlVideoRef.current.duration > 0) {
          dur = htmlVideoRef.current.duration;
        }
      } else if (ytPlayerRef.current) {
        try {
          const t = ytPlayerRef.current.getCurrentTime?.();
          const d = ytPlayerRef.current.getDuration?.();
          if (typeof t === "number" && t > 0) sec = t;
          if (typeof d === "number" && d > 0) dur = d;
        } catch {
          // Ignore YT read errors during unload
        }
      }

      if (sec > 0) {
        onProgressRef.current?.(Math.floor(sec), dur ? Math.floor(dur) : null, { immediate: true });
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [lessonId]);

  function handleResetToZero() {
    if (htmlVideoRef.current) {
      htmlVideoRef.current.currentTime = 0;
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.seekTo(0, true);
      } catch {
        // Ignore seek errors
      }
    }
    setManualInput("00:00");
    onProgressRef.current?.(0, latestPosRef.current.duration, { immediate: true });
  }

  function handleManualSave() {
    const secs = parseTimestampInput(manualInput);
    if (secs === null) return;
    onProgressRef.current?.(secs, latestPosRef.current.duration, { immediate: true });
  }

  const startParam = initialVideoSeconds > 0 ? `?start=${Math.floor(initialVideoSeconds)}&rel=0` : "?rel=0";

  return (
    <div className="flex flex-col gap-3">
      {video.kind === "youtube" ? (
        <div className="w-full aspect-video rounded-[12px] overflow-hidden border border-[#dfd9c7] bg-[#1c3529]">
          {ytFallback ? (
            <iframe
              src={`${video.embedSrc}${startParam}`}
              title={title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div ref={ytContainerRef} className="w-full h-full" />
          )}
        </div>
      ) : video.kind === "vimeo" ? (
        <div className="w-full aspect-video rounded-[12px] overflow-hidden border border-[#dfd9c7] bg-[#1c3529]">
          <iframe
            src={initialVideoSeconds > 0 ? `${video.src}#t=${Math.floor(initialVideoSeconds)}s` : video.src}
            title={title}
            className="w-full h-full"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : video.kind === "video" ? (
        <div className="w-full aspect-video rounded-[12px] overflow-hidden border border-[#dfd9c7] bg-black">
          <video
            ref={htmlVideoRef}
            src={video.src}
            controls
            onLoadedMetadata={(e) => {
              const el = e.currentTarget;
              const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null;
              if (!appliedInitialSeekRef.current && initialVideoSeconds > 0) {
                appliedInitialSeekRef.current = true;
                if (!dur || initialVideoSeconds < dur - 2) {
                  el.currentTime = initialVideoSeconds;
                }
              }
            }}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              emitPosition(el.currentTime, Number.isFinite(el.duration) ? el.duration : null);
            }}
            onPause={(e) => {
              const el = e.currentTarget;
              emitPosition(el.currentTime, Number.isFinite(el.duration) ? el.duration : null, { immediate: true });
            }}
            onSeeked={(e) => {
              const el = e.currentTarget;
              emitPosition(el.currentTime, Number.isFinite(el.duration) ? el.duration : null, { immediate: true });
            }}
            onEnded={(e) => {
              const el = e.currentTarget;
              const dur = Number.isFinite(el.duration) ? el.duration : el.currentTime;
              emitPosition(dur, dur, { completed: true, immediate: true });
            }}
            className="w-full h-full"
          >
            Browser Anda tidak mendukung pemutar video HTML5.
          </video>
        </div>
      ) : (
        <div className="p-4 rounded-[12px] border border-[#dfd9c7] bg-[#f3efe2] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-bold text-[13px] text-[#1e2c25]">Tautan Video Pembelajaran</p>
            <p className="text-[12px] text-[#56635b] truncate">{video.src}</p>
          </div>
          <a
            href={video.src}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-[9px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[12px] shrink-0"
          >
            Buka Video
          </a>
        </div>
      )}

      {/* Bar Status Auto-Resume Lintas Perangkat */}
      {onVideoProgress && (
        <div className="px-3.5 py-2.5 rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-[6px] bg-[#1c3529] text-[#f7e49c] font-bold text-[11px]">
              Auto-Resume
            </span>
            <span className="font-semibold text-[#1e2c25]">
              {initialVideoSeconds > 0
                ? `Posisi tersimpan: ${formatSecondsMmSs(initialVideoSeconds)}${
                    videoDurationSecs ? ` / ${formatSecondsMmSs(videoDurationSecs)}` : ""
                  }`
                : "Belum ada posisi tersimpan (mulai dari 00:00)"}
            </span>
            <span className="text-[11px] text-[#56635b]">
              {syncState === "saving"
                ? "· Menyimpan ke database..."
                : syncState === "saved"
                ? "· Tersimpan di database"
                : "· Sinkron lintas perangkat"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {(video.kind === "vimeo" || video.kind === "link") && (
              <>
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="mm:ss"
                  aria-label="Catat posisi video terakhir"
                  className="w-[74px] px-2 py-1 rounded-[7px] border border-[#dfd9c7] bg-[#fffdf8] text-[11px] font-mono text-[#1e2c25]"
                />
                <button
                  type="button"
                  onClick={handleManualSave}
                  className="px-2.5 py-1 rounded-[7px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[11px] cursor-pointer"
                >
                  Simpan Posisi
                </button>
              </>
            )}
            {initialVideoSeconds > 0 && (
              <button
                type="button"
                onClick={handleResetToZero}
                className="px-2.5 py-1 rounded-[7px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#e5efe7] text-[#214a38] font-bold text-[11px] cursor-pointer"
              >
                Ulang dari 00:00
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function LessonContentRenderer({
  lessonId,
  contentType,
  contentBody,
  mediaUrl,
  title,
  initialVideoSeconds = 0,
  videoDurationSecs = null,
  syncState = "idle",
  onVideoProgress,
}: {
  lessonId?: string;
  contentType: ContentType;
  contentBody: string;
  mediaUrl: string | null;
  title: string;
  initialVideoSeconds?: number;
  videoDurationSecs?: number | null;
  syncState?: "idle" | "saving" | "saved";
  onVideoProgress?: (
    seconds: number,
    durationSecs: number | null,
    opts?: { completed?: boolean; immediate?: boolean }
  ) => void;
}) {
  const safeMedia = mediaUrl ? mediaUrl.trim() : "";

  if (contentType === "video") {
    const video = safeMedia ? getVideoTarget(safeMedia) : null;
    return (
      <div className="flex flex-col gap-5">
        {video && (
          <VideoPlayerWithResume
            lessonId={lessonId}
            video={video}
            title={title}
            initialVideoSeconds={initialVideoSeconds}
            videoDurationSecs={videoDurationSecs}
            syncState={syncState}
            onVideoProgress={onVideoProgress}
          />
        )}

        {contentBody.trim() && <MarkdownContent source={contentBody} />}
      </div>
    );
  }

  if (contentType === "pdf") {
    const validPdf = safeMedia && isSafeHttpsOrRelativeUrl(safeMedia);
    return (
      <div className="flex flex-col gap-4">
        {validPdf ? (
          <div className="rounded-[12px] border border-[#dfd9c7] overflow-hidden bg-[#fffdf8]">
            <div className="px-4 py-2.5 bg-[#f3efe2] border-b border-[#dfd9c7] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[#1e2c25] truncate">
                Dokumen PDF · {getSafeHost(safeMedia)}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={safeMedia}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-[8px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#e5efe7] text-[11px] font-bold text-[#214a38]"
                >
                  Buka PDF
                </a>
                <a
                  href={safeMedia}
                  download
                  className="px-3 py-1.5 rounded-[8px] bg-[#214a38] hover:bg-[#1c3529] text-[11px] font-bold text-white"
                >
                  Unduh
                </a>
              </div>
            </div>
            <iframe
              src={safeMedia}
              title={`PDF: ${title}`}
              className="w-full h-[460px] md:h-[540px] bg-white"
            />
          </div>
        ) : (
          <div className="p-4 rounded-[12px] border border-[#dfd9c7] bg-[#f3efe2] text-[13px] text-[#56635b]">
            Tautan dokumen PDF belum tersedia atau tidak valid.
          </div>
        )}

        {contentBody.trim() && <MarkdownContent source={contentBody} />}
      </div>
    );
  }

  if (contentType === "embed") {
    const validEmbed = safeMedia && isSafeHttpUrl(safeMedia) && safeMedia.startsWith("https://");
    return (
      <div className="flex flex-col gap-4">
        {validEmbed ? (
          <div className="rounded-[12px] border border-[#dfd9c7] overflow-hidden bg-[#fffdf8]">
            <div className="px-4 py-2.5 bg-[#f3efe2] border-b border-[#dfd9c7] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[#1e2c25] truncate">
                Embed Eksternal · {getSafeHost(safeMedia)}
              </span>
              <a
                href={safeMedia}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-[8px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#e5efe7] text-[11px] font-bold text-[#214a38] shrink-0"
              >
                Buka di Tab Baru ↗
              </a>
            </div>
            <div className="w-full aspect-video bg-white">
              <iframe
                src={safeMedia}
                title={`Embed: ${title}`}
                sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-presentation"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-[12px] border border-[#dfd9c7] bg-[#f3efe2] text-[13px] text-[#56635b]">
            URL embed eksternal harus menggunakan protokol `https://` yang valid.
          </div>
        )}

        {contentBody.trim() && <MarkdownContent source={contentBody} />}
      </div>
    );
  }

  return <MarkdownContent source={contentBody} />;
}
