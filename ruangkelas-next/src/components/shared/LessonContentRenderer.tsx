"use client";

import type { ReactNode } from "react";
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

function getVideoEmbed(rawUrl: string): { kind: "iframe" | "video" | "link"; src: string } | null {
  const url = rawUrl.trim();
  if (!url || !isSafeHttpUrl(url)) return null;

  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();

    if (host.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return { kind: "iframe", src: `https://www.youtube.com/embed/${encodeURIComponent(v)}` };
      if (u.pathname.startsWith("/embed/")) return { kind: "iframe", src: url };
    }
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\//, "");
      if (id) return { kind: "iframe", src: `https://www.youtube.com/embed/${encodeURIComponent(id)}` };
    }
    if (host.includes("vimeo.com")) {
      const id = u.pathname.split("/").filter(Boolean).pop();
      if (id && /^\d+$/.test(id)) return { kind: "iframe", src: `https://player.vimeo.com/video/${id}` };
    }
    if (/\.(mp4|webm|ogg)(\?|$)/i.test(u.pathname)) {
      return { kind: "video", src: url };
    }
  } catch {
    return null;
  }

  return { kind: "link", src: url };
}

function getSafeHost(rawUrl: string): string {
  if (rawUrl.startsWith("/")) return "Server Lokal Ruangkelas";
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return "Tautan Eksternal";
  }
}

export function LessonContentRenderer({
  contentType,
  contentBody,
  mediaUrl,
  title,
}: {
  contentType: ContentType;
  contentBody: string;
  mediaUrl: string | null;
  title: string;
}) {
  const safeMedia = mediaUrl ? mediaUrl.trim() : "";

  if (contentType === "video") {
    const video = safeMedia ? getVideoEmbed(safeMedia) : null;
    return (
      <div className="flex flex-col gap-5">
        {video?.kind === "iframe" ? (
          <div className="w-full aspect-video rounded-[12px] overflow-hidden border border-[#dfd9c7] bg-[#1c3529]">
            <iframe
              src={video.src}
              title={title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : video?.kind === "video" ? (
          <div className="w-full aspect-video rounded-[12px] overflow-hidden border border-[#dfd9c7] bg-black">
            <video src={video.src} controls className="w-full h-full">
              Browser Anda tidak mendukung pemutar video HTML5.
            </video>
          </div>
        ) : video?.kind === "link" ? (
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
        ) : null}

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
