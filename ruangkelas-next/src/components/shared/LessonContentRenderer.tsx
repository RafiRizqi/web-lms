"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type HlsType from "hls.js";
import { apiFetch } from "@/lib/api";
import { formatSecondsMmSs } from "@/lib/format";
import { isPrivateOrBlockedHost, isRawVideoExtension } from "@/lib/security";
import { useNetworkQuality } from "@/lib/useNetworkQuality";
import type { ContentType, LessonMediaProtection } from "@/types/lms";

export interface MediaViewerWatermark {
  id: number;
  email: string;
  name?: string;
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    if (u.username || u.password) return false;
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    return !isPrivateOrBlockedHost(u.hostname);
  } catch {
    return false;
  }
}

function isSafeHttpsOrRelativeUrl(raw: string): boolean {
  const url = raw.trim();
  if (!url) return false;
  if (url.startsWith("/")) {
    if (url.startsWith("//") || url.includes("\\") || url.includes("..")) return false;
    const pathOnly = url.split(/[?#]/)[0];
    if (pathOnly.startsWith("/api/media/stream/")) return true;
    return pathOnly.startsWith("/assets/") && !isRawVideoExtension(pathOnly);
  }
  try {
    const u = new URL(url);
    if (u.username || u.password) return false;
    if (u.protocol !== "https:") return false;
    return !isPrivateOrBlockedHost(u.hostname);
  } catch {
    return false;
  }
}

function renderMarkdownImage(alt: string, rawSrc: string, key: number, inline = false): ReactNode {
  const src = rawSrc.trim();
  if (!isSafeHttpsOrRelativeUrl(src)) {
    return alt || null;
  }
  return (
    <img
      key={key}
      src={src}
      alt={alt || "Gambar materi"}
      loading="lazy"
      decoding="async"
      className={
        inline
          ? "inline-block max-w-full h-auto rounded-[8px] border border-[#dfd9c7] my-1 align-middle"
          : "block max-w-full h-auto rounded-[10px] border border-[#dfd9c7] bg-[#fffdf8]"
      }
    />
  );
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\))/g;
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
    } else if (token.startsWith("![")) {
      const closeBracket = token.indexOf("]");
      const alt = token.slice(2, closeBracket);
      const src = token.slice(closeBracket + 2, -1);
      tokens.push(renderMarkdownImage(alt, src, key++, true));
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

    const imgMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
    if (imgMatch) {
      const rendered = renderMarkdownImage(imgMatch[1], imgMatch[2], key++, false);
      if (rendered) {
        blocks.push(rendered);
      }
      i += 1;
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
      !/^!\[[^\]]*\]\([^)]+\)$/.test(lines[i].trim()) &&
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
  | { kind: "hls"; src: string }
  | { kind: "video"; src: string }
  | { kind: "link"; src: string };

function getVideoTarget(rawUrl: string, mediaProtection?: LessonMediaProtection | null): VideoTarget | null {
  const url = rawUrl.trim();
  if (!url || !isSafeHttpsOrRelativeUrl(url)) return null;

  if (url.startsWith("/")) {
    const cleanPath = url.split(/[?#]/)[0];
    if (cleanPath.startsWith("/api/media/stream/")) {
      if (mediaProtection?.isEncryptedHls || /\.m3u8(\?|$)/i.test(url)) {
        return { kind: "hls", src: url };
      }
      return { kind: "video", src: url };
    }
    if (/\.m3u8$/i.test(cleanPath) || /[?&]format=m3u8(&|$)/i.test(url)) {
      return { kind: "hls", src: url };
    }
    if (/\.(mp4|webm|ogg)$/i.test(cleanPath)) {
      return { kind: "video", src: url };
    }
    return { kind: "link", src: url };
  }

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
    if (
      mediaProtection?.isEncryptedHls ||
      /\.m3u8(\?|$)/i.test(u.pathname) ||
      u.searchParams.get("format")?.toLowerCase() === "m3u8"
    ) {
      return { kind: "hls", src: url };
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

interface HlsLevelOption {
  index: number;
  height: number;
  bitrate: number;
  label: string;
}

function getConstrainedCapIndex(levels: HlsLevelOption[]): number {
  if (levels.length === 0) return -1;
  const sorted = [...levels].sort((a, b) => a.height - b.height || a.bitrate - b.bitrate);
  const target360 = sorted.find((lvl) => lvl.height >= 360);
  return (target360 ?? sorted[0]).index;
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

const WATERMARK_POSITIONS = [
  "top-3 left-3",
  "top-3 right-3",
  "top-1/2 left-4 -translate-y-1/2",
  "top-1/2 right-4 -translate-y-1/2",
  "bottom-11 left-3",
  "bottom-11 right-3",
];

function formatClockHhMm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function DynamicMediaWatermark({ watermark }: { watermark: MediaViewerWatermark }) {
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const [slotIndex, setSlotIndex] = useState(0);
  const [clockText, setClockText] = useState(() => formatClockHhMm());
  const [mountKey, setMountKey] = useState(0);

  useEffect(() => {
    const posTimer = setInterval(() => {
      setSlotIndex((prev) => (prev + 1) % WATERMARK_POSITIONS.length);
    }, 12000);
    const clockTimer = setInterval(() => {
      setClockText(formatClockHhMm());
    }, 30000);
    return () => {
      clearInterval(posTimer);
      clearInterval(clockTimer);
    };
  }, []);

  // Re-mount watermark if removed or hidden via DevTools inside player container
  useEffect(() => {
    const container = anchorRef.current?.parentElement;
    if (!container || typeof MutationObserver === "undefined") return;
    const obs = new MutationObserver(() => {
      const wm = container.querySelector('[data-rk-watermark="true"]') as HTMLElement | null;
      if (
        !wm ||
        wm.style.display === "none" ||
        wm.style.visibility === "hidden" ||
        wm.style.opacity === "0"
      ) {
        setMountKey((k) => k + 1);
      }
    });
    obs.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class", "hidden"],
    });
    return () => obs.disconnect();
  }, [mountKey]);

  return (
    <div ref={anchorRef} className="pointer-events-none select-none contents" aria-hidden="true">
      <div
        key={mountKey}
        data-rk-watermark="true"
        className={`pointer-events-none select-none absolute ${WATERMARK_POSITIONS[slotIndex]} z-20 px-2.5 py-1 rounded-[7px] bg-black/35 backdrop-blur-[1px] border border-white/15 text-white/75 text-[10px] font-mono tracking-[0.3px] shadow-xs transition-all duration-700`}
      >
        ID #{watermark.id} · {watermark.email} · {clockText}
      </div>
    </div>
  );
}

function getSafeHost(rawUrl: string): string {
  if (rawUrl.startsWith("/api/media/stream/")) return "Gateway Terproteksi Ruangkelas";
  if (rawUrl.startsWith("/")) return "Server Lokal Ruangkelas";
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return "Tautan Eksternal";
  }
}

const PROVIDER_LABELS: Record<LessonMediaProtection["provider"], string> = {
  bunny: "Bunny Stream (HLS Terenkripsi)",
  mux: "Mux Video (HLS Terenkripsi)",
  cloudflare: "Cloudflare Stream (HLS Terenkripsi)",
  private_vault: "Vault Privat (HLS/Stream)",
  hls: "HLS Adaptif",
  youtube: "YouTube",
  vimeo: "Vimeo",
  pdf_protected: "PDF Terproteksi",
  embed: "Embed HTTPS",
  external: "Tautan Eksternal",
};

function VideoPlayerWithResume({
  lessonId,
  video,
  title,
  initialVideoSeconds,
  videoDurationSecs,
  syncState = "idle",
  viewerWatermark,
  onVideoProgress,
}: {
  lessonId?: string;
  video: VideoTarget;
  title: string;
  initialVideoSeconds: number;
  videoDurationSecs: number | null;
  syncState?: "idle" | "saving" | "saved";
  viewerWatermark?: MediaViewerWatermark | null;
  onVideoProgress?: (
    seconds: number,
    durationSecs: number | null,
    opts?: { completed?: boolean; immediate?: boolean }
  ) => void;
}) {
  const network = useNetworkQuality();
  const isConstrainedRef = useRef(network.isConstrained);
  isConstrainedRef.current = network.isConstrained;

  const htmlVideoRef = useRef<HTMLVideoElement | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const hlsInstanceRef = useRef<HlsType | null>(null);
  const prevAutoLevelRef = useRef<number | null>(null);
  const latestPosRef = useRef<{ seconds: number; duration: number | null }>({
    seconds: initialVideoSeconds,
    duration: videoDurationSecs,
  });
  const lastSavedAtRef = useRef<number>(0);
  const autoCompletedRef = useRef<boolean>(false);
  const appliedInitialSeekRef = useRef<boolean>(false);

  const [ytActivated, setYtActivated] = useState(false);
  const [ytFallback, setYtFallback] = useState(false);
  const [hlsMode, setHlsMode] = useState<"idle" | "native" | "hlsjs" | "unsupported">("idle");
  const [hlsLevels, setHlsLevels] = useState<HlsLevelOption[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<number>(-1);
  const [activeLevelIndex, setActiveLevelIndex] = useState<number | null>(null);
  const [abrNotice, setAbrNotice] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState(() =>
    initialVideoSeconds > 0 ? formatSecondsMmSs(initialVideoSeconds) : ""
  );

  // Sync ref when saved position updates externally (without recreating player)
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
    prevAutoLevelRef.current = null;
    setYtActivated(false);
    setYtFallback(false);
    setHlsMode("idle");
    setHlsLevels([]);
    setSelectedLevel(-1);
    setActiveLevelIndex(null);
    setAbrNotice(null);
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

  // Lazy-loaded HLS Adaptive Bitrate Streaming integration (.m3u8)
  const hlsSrc = video.kind === "hls" ? video.src : "";
  useEffect(() => {
    if (video.kind !== "hls" || !hlsSrc) return;
    const videoEl = htmlVideoRef.current;
    if (!videoEl) return;

    let cancelled = false;
    let hlsInstance: HlsType | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let networkRetries = 0;

    if (videoEl.canPlayType("application/vnd.apple.mpegurl")) {
      setHlsMode("native");
      videoEl.src = hlsSrc;
      return () => {
        videoEl.removeAttribute("src");
        videoEl.load();
      };
    }

    import("hls.js")
      .then(({ default: Hls }) => {
        if (cancelled || !htmlVideoRef.current) return;
        if (!Hls.isSupported()) {
          setHlsMode("unsupported");
          return;
        }

        const el = htmlVideoRef.current;
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          capLevelToPlayerSize: true,
          startLevel: -1,
          maxBufferLength: 20,
          maxMaxBufferLength: 45,
          backBufferLength: 30,
          abrEwmaDefaultEstimate: isConstrainedRef.current ? 450_000 : 1_200_000,
          abrBandWidthFactor: 0.85,
          abrBandWidthUpFactor: 0.7,
        });

        hlsInstance = hls;
        hlsInstanceRef.current = hls;
        setHlsMode("hlsjs");

        let parsedLevels: HlsLevelOption[] = [];

        hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
          if (cancelled) return;
          parsedLevels = (data.levels ?? []).map((lvl, index) => ({
            index,
            height: lvl.height ?? 0,
            bitrate: lvl.bitrate ?? 0,
            label: lvl.height && lvl.height > 0 ? `${lvl.height}p` : `${Math.round((lvl.bitrate ?? 0) / 1000)} kbps`,
          }));
          setHlsLevels(parsedLevels);

          if (isConstrainedRef.current) {
            hls.autoLevelCapping = getConstrainedCapIndex(parsedLevels);
          }

          const resumeSec = latestPosRef.current.seconds;
          if (!appliedInitialSeekRef.current && resumeSec > 0) {
            appliedInitialSeekRef.current = true;
            const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null;
            if (!dur || resumeSec < dur - 2) {
              el.currentTime = resumeSec;
            }
          }
        });

        hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
          if (cancelled) return;
          setActiveLevelIndex(data.level);

          const isAuto = hls.currentLevel === -1;
          const prevLevel = prevAutoLevelRef.current;
          prevAutoLevelRef.current = data.level;

          if (isAuto && prevLevel !== null && data.level < prevLevel) {
            const target = parsedLevels.find((l) => l.index === data.level);
            setAbrNotice(
              target ? `Sinyal melemah · resolusi turun otomatis ke ${target.label}` : "Sinyal melemah · resolusi turun otomatis"
            );
          } else if (!isAuto || (prevLevel !== null && data.level > prevLevel)) {
            setAbrNotice(null);
          }
        });

        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (cancelled || !data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < 4) {
            networkRetries += 1;
            const delayMs = 800 * networkRetries;
            setAbrNotice(`Koneksi terganggu · mencoba menyambung (${networkRetries}/4)...`);
            if (retryTimer) clearTimeout(retryTimer);
            retryTimer = setTimeout(() => {
              if (!cancelled) hls.startLoad();
            }, delayMs);
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            setAbrNotice("Gagal memuat stream video.");
          }
        });

        hls.loadSource(hlsSrc);
        hls.attachMedia(el);
      })
      .catch(() => {
        if (!cancelled) setHlsMode("unsupported");
      });

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (hlsInstance) {
        hlsInstance.destroy();
      }
      if (hlsInstanceRef.current === hlsInstance) {
        hlsInstanceRef.current = null;
      }
    };
  }, [lessonId, video.kind, hlsSrc]);

  // Adjust auto resolution cap live when mobile network quality changes
  useEffect(() => {
    const hls = hlsInstanceRef.current;
    if (!hls || hlsMode !== "hlsjs" || selectedLevel !== -1 || hlsLevels.length === 0) return;
    hls.autoLevelCapping = network.isConstrained ? getConstrainedCapIndex(hlsLevels) : -1;
  }, [network.isConstrained, hlsMode, selectedLevel, hlsLevels]);

  function handleHlsLevelSelect(nextLevel: number) {
    setSelectedLevel(nextLevel);
    setAbrNotice(null);
    const hls = hlsInstanceRef.current;
    if (!hls) return;
    if (nextLevel === -1) {
      hls.autoLevelCapping = network.isConstrained ? getConstrainedCapIndex(hlsLevels) : -1;
      hls.currentLevel = -1;
    } else {
      hls.autoLevelCapping = -1;
      hls.currentLevel = nextLevel;
    }
  }

  // Click-to-play YouTube IFrame Player API integration
  const ytVideoId = video.kind === "youtube" ? video.videoId : "";
  useEffect(() => {
    if (video.kind !== "youtube" || !ytActivated || !ytVideoId) return;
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
          videoId: ytVideoId,
          playerVars: {
            autoplay: 1,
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
  }, [lessonId, video.kind, ytVideoId, ytActivated]);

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
  const activeLevelObj = activeLevelIndex !== null ? hlsLevels.find((l) => l.index === activeLevelIndex) : null;
  const sortedLevels = [...hlsLevels].sort((a, b) => a.height - b.height || a.bitrate - b.bitrate);

  return (
    <div className="flex flex-col gap-3">
      {video.kind === "youtube" ? (
        <div className="w-full aspect-video rounded-[12px] overflow-hidden border border-[#dfd9c7] bg-[#1c3529] relative">
          {!ytActivated ? (
            <button
              type="button"
              onClick={() => setYtActivated(true)}
              aria-label={`Putar video: ${title}`}
              className="relative w-full h-full flex items-center justify-center group cursor-pointer"
            >
              <img
                src={`https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`}
                alt={title}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover opacity-85 group-hover:opacity-95 transition-opacity"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
              <span className="relative z-10 flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#f7e49c] group-hover:bg-[#ecd47e] text-[#1c3529] font-bold text-[13px] shadow-lg transition-transform group-hover:scale-105">
                <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M6.5 4.75L15.5 10L6.5 15.25V4.75Z" />
                </svg>
                <span>Putar Video</span>
              </span>
              {initialVideoSeconds > 0 && (
                <span className="absolute bottom-3 left-3 z-10 px-2.5 py-1 rounded-[7px] bg-black/75 text-[#f7e49c] font-bold text-[11px]">
                  Lanjutkan {formatSecondsMmSs(initialVideoSeconds)}
                </span>
              )}
            </button>
          ) : ytFallback ? (
            <iframe
              src={`${video.embedSrc}${startParam}&autoplay=1`}
              title={title}
              loading="lazy"
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div ref={ytContainerRef} className="w-full h-full" />
          )}
          {viewerWatermark && <DynamicMediaWatermark watermark={viewerWatermark} />}
        </div>
      ) : video.kind === "vimeo" ? (
        <div
          onContextMenu={(e) => e.preventDefault()}
          className="w-full aspect-video rounded-[12px] overflow-hidden border border-[#dfd9c7] bg-[#1c3529] relative"
        >
          <iframe
            src={initialVideoSeconds > 0 ? `${video.src}#t=${Math.floor(initialVideoSeconds)}s` : video.src}
            title={title}
            loading="lazy"
            className="w-full h-full"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
          {viewerWatermark && <DynamicMediaWatermark watermark={viewerWatermark} />}
        </div>
      ) : video.kind === "hls" ? (
        <div className="flex flex-col gap-2">
          <div
            onContextMenu={(e) => e.preventDefault()}
            className="w-full aspect-video rounded-[12px] overflow-hidden border border-[#dfd9c7] bg-black relative select-none"
          >
            <video
              ref={htmlVideoRef}
              controls
              controlsList="nodownload"
              disablePictureInPicture
              playsInline
              preload="metadata"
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
              Browser Anda tidak mendukung pemutar video HLS.
            </video>
            {viewerWatermark && <DynamicMediaWatermark watermark={viewerWatermark} />}
          </div>

          <div className="px-3.5 py-2 rounded-[10px] border border-[#dfd9c7] bg-[#fffdf8] flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded-[6px] bg-[#e5efe7] text-[#214a38] font-bold">
                {hlsMode === "native"
                  ? "HLS Native (Adaptif)"
                  : hlsMode === "unsupported"
                  ? "HLS Tidak Didukung"
                  : selectedLevel === -1
                  ? `HLS Adaptif · Auto${activeLevelObj ? ` (${activeLevelObj.label})` : ""}`
                  : `HLS Manual (${activeLevelObj?.label ?? "Dipilih"})`}
              </span>
              {!network.online ? (
                <span className="font-semibold text-rose-700">Offline</span>
              ) : abrNotice ? (
                <span className="font-semibold text-[#8a541e]">{abrNotice}</span>
              ) : network.isConstrained ? (
                <span className="font-semibold text-[#8a541e]">Sinyal lemah · resolusi turun otomatis</span>
              ) : null}
            </div>

            {hlsMode === "hlsjs" && sortedLevels.length > 0 && (
              <div className="flex items-center gap-1.5 shrink-0">
                <label htmlFor={`hls-quality-${lessonId ?? "video"}`} className="font-semibold text-[#56635b]">
                  Kualitas:
                </label>
                <select
                  id={`hls-quality-${lessonId ?? "video"}`}
                  aria-label="Pilih kualitas video"
                  value={selectedLevel}
                  onChange={(e) => handleHlsLevelSelect(Number(e.target.value))}
                  className="px-2 py-1 rounded-[7px] border border-[#dfd9c7] bg-[#f3efe2] text-[11px] font-bold text-[#1e2c25] cursor-pointer"
                >
                  <option value={-1}>Auto (Adaptif)</option>
                  {sortedLevels.map((lvl) => (
                    <option key={lvl.index} value={lvl.index}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      ) : video.kind === "video" ? (
        <div
          onContextMenu={(e) => e.preventDefault()}
          className="w-full aspect-video rounded-[12px] overflow-hidden border border-[#dfd9c7] bg-black relative select-none"
        >
          <video
            ref={htmlVideoRef}
            src={video.src}
            controls
            controlsList="nodownload"
            disablePictureInPicture
            playsInline
            preload="metadata"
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
          {viewerWatermark && <DynamicMediaWatermark watermark={viewerWatermark} />}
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

function ConstrainedIframeGate({
  kindLabel,
  host,
  isConstrained,
  resetKey,
  children,
}: {
  kindLabel: string;
  host: string;
  isConstrained: boolean;
  resetKey: string;
  children: ReactNode;
}) {
  const [unlockedKey, setUnlockedKey] = useState<string | null>(null);
  const showIframe = !isConstrained || unlockedKey === resetKey;

  if (showIframe) {
    return <>{children}</>;
  }

  return (
    <div className="p-6 flex flex-col items-center justify-center gap-2.5 text-center bg-[#fffdf8]">
      <span className="px-2.5 py-0.5 rounded-[6px] bg-[#faecd6] text-[#8a541e] font-bold text-[11px]">
        Mode Hemat Data
      </span>
      <p className="text-[13px] font-semibold text-[#1e2c25]">
        {kindLabel} ({host}) ditunda agar kuota & koneksi tetap ringan.
      </p>
      <button
        type="button"
        onClick={() => setUnlockedKey(resetKey)}
        className="px-3.5 py-2 rounded-[9px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[12px] transition-colors cursor-pointer"
      >
        Muat {kindLabel}
      </button>
    </div>
  );
}

export function LessonContentRenderer({
  lessonId,
  contentType,
  contentBody,
  mediaUrl,
  mediaProtection,
  viewerWatermark,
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
  mediaProtection?: LessonMediaProtection | null;
  viewerWatermark?: MediaViewerWatermark | null;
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
  const network = useNetworkQuality();
  const [activeUrl, setActiveUrl] = useState<string>(mediaUrl?.trim() ?? "");
  const [activeProtection, setActiveProtection] = useState<LessonMediaProtection | null>(
    mediaProtection ?? null
  );
  const [remainingSecs, setRemainingSecs] = useState<number | null>(null);
  const [refreshingToken, setRefreshingToken] = useState(false);
  const refreshedForExpRef = useRef<string | null>(null);

  useEffect(() => {
    setActiveUrl(mediaUrl?.trim() ?? "");
    setActiveProtection(mediaProtection ?? null);
    refreshedForExpRef.current = null;
  }, [lessonId, mediaUrl, mediaProtection]);

  const refreshMediaToken = useCallback(async () => {
    if (!lessonId || refreshingToken) return;
    setRefreshingToken(true);
    try {
      const res = await apiFetch<{
        mediaUrl?: string | null;
        mediaProtection?: LessonMediaProtection | null;
      }>(`/api/student/lessons/${encodeURIComponent(lessonId)}/media-token`, {
        method: "POST",
      });
      if (typeof res.mediaUrl === "string") {
        setActiveUrl(res.mediaUrl.trim());
      }
      if (res.mediaProtection) {
        setActiveProtection(res.mediaProtection);
      }
    } catch {
      // Keep current state if offline or refresh fails
    } finally {
      setRefreshingToken(false);
    }
  }, [lessonId, refreshingToken]);

  useEffect(() => {
    const expIso = activeProtection?.expiresAt;
    if (!expIso) {
      setRemainingSecs(null);
      return;
    }

    const expMs = Date.parse(expIso);
    if (!Number.isFinite(expMs)) {
      setRemainingSecs(null);
      return;
    }

    const tick = () => {
      const left = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
      setRemainingSecs(left);
      if (left > 0 && left <= 60 && lessonId && refreshedForExpRef.current !== expIso) {
        refreshedForExpRef.current = expIso;
        void refreshMediaToken();
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeProtection?.expiresAt, lessonId, refreshMediaToken]);

  const safeMedia = activeUrl;
  const protectionStrip =
    activeProtection && (activeProtection.isSigned || activeProtection.isEncryptedHls) ? (
      <div className="px-3.5 py-2 rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded-[6px] bg-[#1c3529] text-[#f7e49c] font-bold">
            {PROVIDER_LABELS[activeProtection.provider]}
          </span>
          {activeProtection.isSigned && (
            <span className="font-semibold text-[#214a38] tabular-nums">
              {remainingSecs !== null
                ? remainingSecs > 0
                  ? `Tautan bertanda tangan · kedaluwarsa dalam ${formatSecondsMmSs(remainingSecs)}`
                  : "Tautan kedaluwarsa"
                : "Tautan bertanda tangan aktif"}
            </span>
          )}
        </div>
        {activeProtection.isSigned && lessonId && (
          <button
            type="button"
            disabled={refreshingToken}
            onClick={() => void refreshMediaToken()}
            className="px-2.5 py-1 rounded-[7px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#e5efe7] text-[#214a38] font-bold text-[11px] disabled:opacity-50 cursor-pointer shrink-0"
          >
            {refreshingToken ? "Memperbarui..." : "Perbarui Tautan"}
          </button>
        )}
      </div>
    ) : null;

  if (contentType === "video") {
    const video = safeMedia ? getVideoTarget(safeMedia, activeProtection) : null;
    return (
      <div className="flex flex-col gap-4">
        {video && (
          <VideoPlayerWithResume
            lessonId={lessonId}
            video={video}
            title={title}
            initialVideoSeconds={initialVideoSeconds}
            videoDurationSecs={videoDurationSecs}
            syncState={syncState}
            viewerWatermark={viewerWatermark}
            onVideoProgress={onVideoProgress}
          />
        )}
        {protectionStrip}

        {contentBody.trim() && <MarkdownContent source={contentBody} />}
      </div>
    );
  }

  if (contentType === "pdf") {
    const validPdf = safeMedia && isSafeHttpsOrRelativeUrl(safeMedia);
    const host = getSafeHost(safeMedia);
    const isProtectedPdf = Boolean(activeProtection?.isSigned);
    return (
      <div className="flex flex-col gap-4">
        {validPdf ? (
          <div
            onContextMenu={(e) => e.preventDefault()}
            className="rounded-[12px] border border-[#dfd9c7] overflow-hidden bg-[#fffdf8]"
          >
            <div className="px-4 py-2.5 bg-[#f3efe2] border-b border-[#dfd9c7] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[#1e2c25] truncate">
                Dokumen PDF · {host}
              </span>
              {!isProtectedPdf && (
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
              )}
            </div>
            <ConstrainedIframeGate
              kindLabel="Dokumen PDF"
              host={host}
              isConstrained={network.isConstrained}
              resetKey={`${lessonId ?? "pdf"}:${safeMedia}`}
            >
              <div className="relative w-full">
                <iframe
                  src={safeMedia}
                  title={`PDF: ${title}`}
                  loading="lazy"
                  className="w-full h-[460px] md:h-[540px] bg-white"
                />
                {viewerWatermark && <DynamicMediaWatermark watermark={viewerWatermark} />}
              </div>
            </ConstrainedIframeGate>
          </div>
        ) : (
          <div className="p-4 rounded-[12px] border border-[#dfd9c7] bg-[#f3efe2] text-[13px] text-[#56635b]">
            Tautan dokumen PDF belum tersedia atau tidak valid.
          </div>
        )}
        {protectionStrip}

        {contentBody.trim() && <MarkdownContent source={contentBody} />}
      </div>
    );
  }

  if (contentType === "embed") {
    const validEmbed = safeMedia && isSafeHttpUrl(safeMedia) && safeMedia.startsWith("https://");
    const host = getSafeHost(safeMedia);
    return (
      <div className="flex flex-col gap-4">
        {validEmbed ? (
          <div className="rounded-[12px] border border-[#dfd9c7] overflow-hidden bg-[#fffdf8]">
            <div className="px-4 py-2.5 bg-[#f3efe2] border-b border-[#dfd9c7] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[#1e2c25] truncate">
                Embed Eksternal · {host}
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
            <ConstrainedIframeGate
              kindLabel="Embed"
              host={host}
              isConstrained={network.isConstrained}
              resetKey={`${lessonId ?? "embed"}:${safeMedia}`}
            >
              <div className="w-full aspect-video bg-white">
                <iframe
                  src={safeMedia}
                  title={`Embed: ${title}`}
                  loading="lazy"
                  sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-presentation"
                  allowFullScreen
                  className="w-full h-full"
                />
              </div>
            </ConstrainedIframeGate>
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
