import type { ContentType } from "@/types/lms";

export const MAX_JSON_BODY_BYTES = 512 * 1024; // 512 KB
export const MAX_PASSWORD_LENGTH = 128;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const RAW_VIDEO_EXT_RE = /\.(mp4|webm|ogg|mov|mkv|avi)$/i;

export function isRawVideoExtension(rawPath: string): boolean {
  const pathOnly = String(rawPath || "").trim().split(/[?#]/)[0];
  return RAW_VIDEO_EXT_RE.test(pathOnly);
}

export function isPrivateVaultUri(rawUrl: string): boolean {
  return String(rawUrl || "").trim().startsWith("private://");
}

export function parsePrivateVaultPath(rawUrl: string): string | null {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed.startsWith("private://")) return null;
  const rel = trimmed.slice("private://".length).split(/[?#]/)[0];
  if (
    !rel ||
    rel.length > 512 ||
    rel.startsWith("/") ||
    rel.includes("\\") ||
    rel.includes("..") ||
    rel.includes("//") ||
    !/^[a-zA-Z0-9._/-]+$/.test(rel)
  ) {
    return null;
  }
  return rel;
}

export function stripDangerousKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripDangerousKeys);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      out[k] = stripDangerousKeys(v);
    }
    return out;
  }
  return value;
}

export function isValidEmail(raw: string): boolean {
  const email = String(raw || "").trim();
  return email.length > 0 && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isBlockedIPv4Octets(parts: number[]): boolean {
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 private
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking
  if (a >= 224) return true; // multicast & reserved (224.0.0.0+)
  return false;
}

function parseObfuscatedNumericIp(host: string): number[] | null {
  if (/^\d+$/.test(host)) {
    const num = Number(host);
    if (!Number.isFinite(num) || num < 0 || num > 0xffffffff) return [0, 0, 0, 0];
    return [(num >>> 24) & 255, (num >>> 16) & 255, (num >>> 8) & 255, num & 255];
  }
  if (/^0x[0-9a-f]+$/i.test(host)) {
    const num = Number.parseInt(host, 16);
    if (!Number.isFinite(num) || num < 0 || num > 0xffffffff) return [0, 0, 0, 0];
    return [(num >>> 24) & 255, (num >>> 16) & 255, (num >>> 8) & 255, num & 255];
  }
  const segs = host.split(".");
  if (segs.length === 4 && segs.every((s) => /^0x[0-9a-f]+$|^0[0-7]*$|^\d+$/i.test(s))) {
    return segs.map((s) => {
      if (/^0x/i.test(s)) return Number.parseInt(s, 16);
      if (s.length > 1 && s.startsWith("0")) return Number.parseInt(s, 8);
      return Number.parseInt(s, 10);
    });
  }
  return null;
}

export function isPrivateOrBlockedHost(rawHostname: string): boolean {
  const host = rawHostname
    .trim()
    .toLowerCase()
    .replace(/^\[/, "")
    .replace(/\]$/, "")
    .replace(/\.+$/, "");

  if (!host) return true;

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localdomain") ||
    host === "metadata" ||
    host === "metadata.google.internal"
  ) {
    return true;
  }

  // IPv6 loopback, unspecified, ULA (fc00::/7), link-local (fe80::/10), IPv4-mapped (::ffff:...)
  if (host.includes(":")) {
    if (host === "::" || host === "::1" || host === "0:0:0:0:0:0:0:1" || host === "0:0:0:0:0:0:0:0") {
      return true;
    }
    if (host.startsWith("fc") || host.startsWith("fd")) return true;
    if (/^fe[89ab]/.test(host)) return true;
    if (host.startsWith("::ffff:") || host.startsWith("0:0:0:0:0:ffff:")) {
      const mapped = host.split(":").slice(-1)[0];
      if (mapped.includes(".")) {
        const octets = parseObfuscatedNumericIp(mapped);
        return !octets || isBlockedIPv4Octets(octets);
      }
      // Always treat hex IPv4-mapped loopback/private safely by checking hi:lo segments
      const tail = host.split("::ffff:")[1] ?? "";
      const hexParts = tail.split(":").filter(Boolean);
      if (hexParts.length === 2) {
        const hi = Number.parseInt(hexParts[0], 16);
        const lo = Number.parseInt(hexParts[1], 16);
        if (Number.isFinite(hi) && Number.isFinite(lo)) {
          return isBlockedIPv4Octets([(hi >> 8) & 255, hi & 255, (lo >> 8) & 255, lo & 255]);
        }
      }
      return true;
    }
    return false;
  }

  const ipv4Octets = parseObfuscatedNumericIp(host);
  if (ipv4Octets) {
    return isBlockedIPv4Octets(ipv4Octets);
  }

  return false;
}

export function validateSafeMediaUrl(
  rawUrl: string,
  contentType: ContentType
): { ok: true; url: string } | { ok: false; error: string } {
  const url = String(rawUrl || "").trim();
  if (!url) {
    return { ok: false, error: "URL media/tautan wajib diisi untuk tipe konten ini." };
  }
  if (url.length > 2048 || /[\u0000-\u001f\u007f\s]/.test(url)) {
    return { ok: false, error: "URL media mengandung karakter tidak valid atau terlalu panjang." };
  }

  if (url.startsWith("private://")) {
    if (contentType !== "video" && contentType !== "pdf") {
      return { ok: false, error: "Skema private:// hanya didukung untuk materi video atau PDF." };
    }
    if (!parsePrivateVaultPath(url)) {
      return { ok: false, error: "Path private:// tidak valid atau mengandung karakter terlarang." };
    }
    return { ok: true, url };
  }

  if (url.startsWith("/")) {
    if (url.startsWith("//") || url.includes("\\") || url.includes("..")) {
      return { ok: false, error: "Path lokal tidak valid." };
    }
    const pathOnly = url.split(/[?#]/)[0];
    if (!pathOnly.startsWith("/assets/")) {
      return { ok: false, error: "Path lokal hanya diizinkan di bawah direktori /assets/." };
    }
    if (isRawVideoExtension(pathOnly)) {
      return {
        ok: false,
        error:
          "File video mentah (.mp4/.webm/dll.) tidak boleh ditaruh di folder publik (/assets/). Gunakan HLS terenkripsi (Bunny Stream, Mux, Cloudflare Stream) atau vault private://.",
      };
    }
    if (contentType === "embed") {
      return { ok: false, error: "URL embed eksternal wajib menggunakan protokol HTTPS publik." };
    }
    return { ok: true, url };
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, error: "Format URL media tidak valid." };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: "URL tidak boleh menyertakan kredensial tertanam." };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, error: "URL media eksternal wajib menggunakan protokol HTTPS (https://)." };
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return { ok: false, error: "Host lokal atau jaringan internal tidak diizinkan (proteksi SSRF)." };
  }

  return { ok: true, url };
}

export const SAFE_MIME_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".zip": "application/zip",
  ".txt": "text/plain; charset=utf-8",
};

function hasPrefix(bytes: Uint8Array, prefix: number[], offset = 0): boolean {
  if (bytes.length < offset + prefix.length) return false;
  for (let i = 0; i < prefix.length; i += 1) {
    if (bytes[offset + i] !== prefix[i]) return false;
  }
  return true;
}

export function validateUploadedFileSignature(bytes: Uint8Array, ext: string): boolean {
  if (!bytes || bytes.length === 0) return false;
  const e = ext.toLowerCase();

  if (e === ".pdf") {
    // Allow %PDF- within leading 16 bytes
    const limit = Math.min(bytes.length - 5, 16);
    for (let i = 0; i <= limit; i += 1) {
      if (hasPrefix(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d], i)) return true;
    }
    return false;
  }

  if (e === ".png") {
    return hasPrefix(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }

  if (e === ".jpg" || e === ".jpeg") {
    return hasPrefix(bytes, [0xff, 0xd8, 0xff]);
  }

  if (e === ".webp") {
    return (
      hasPrefix(bytes, [0x52, 0x49, 0x46, 0x46], 0) && // RIFF
      hasPrefix(bytes, [0x57, 0x45, 0x42, 0x50], 8) // WEBP
    );
  }

  if (e === ".zip" || e === ".docx" || e === ".pptx" || e === ".xlsx") {
    return hasPrefix(bytes, [0x50, 0x4b, 0x03, 0x04]) || hasPrefix(bytes, [0x50, 0x4b, 0x05, 0x06]);
  }

  if (e === ".doc" || e === ".ppt" || e === ".xls") {
    const isOle2 = hasPrefix(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    const isZip = hasPrefix(bytes, [0x50, 0x4b, 0x03, 0x04]);
    const isRtf = e === ".doc" && hasPrefix(bytes, [0x7b, 0x5c, 0x72, 0x74, 0x66]);
    return isOle2 || isZip || isRtf;
  }

  if (e === ".txt") {
    for (let i = 0; i < bytes.length; i += 1) {
      if (bytes[i] === 0) return false;
    }
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (/<script\b|<!doctype\s+html|<html\b|<svg\b/i.test(text)) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  return false;
}
