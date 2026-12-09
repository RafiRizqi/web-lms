import crypto from "node:crypto";
import path from "node:path";
import { parsePrivateVaultPath } from "@/lib/security";
import type { ContentType, LessonMediaProtection, MediaProtectionProvider } from "@/types/lms";

export const MIN_SIGNED_MEDIA_TTL_SECONDS = 300; // 5 minutes
export const DEFAULT_SIGNED_MEDIA_TTL_SECONDS = 600; // 10 minutes
export const MAX_SIGNED_MEDIA_TTL_SECONDS = 900; // 15 minutes

export const PROTECTED_MEDIA_ROOT = path.join(process.cwd(), "storage", "protected-media");

export interface LessonMediaTokenPayload {
  uid: number;
  lid: string;
  asset?: string;
  exp: number;
}

function getSigningSecret(): string {
  const configured = process.env.MEDIA_SIGNING_SECRET?.trim();
  if (configured) return configured;
  const dbSeed = process.env.DATABASE_URL?.trim() || "ruangkelas-local-dev";
  return crypto
    .createHash("sha256")
    .update(`rk-media-dev-key:${dbSeed}`)
    .digest("hex");
}

export function getConfiguredMediaTtlSeconds(requested?: number): number {
  const raw =
    requested ??
    (process.env.MEDIA_SIGNED_TTL_SECONDS
      ? Number(process.env.MEDIA_SIGNED_TTL_SECONDS)
      : DEFAULT_SIGNED_MEDIA_TTL_SECONDS);
  if (!Number.isFinite(raw)) return DEFAULT_SIGNED_MEDIA_TTL_SECONDS;
  return Math.min(
    MAX_SIGNED_MEDIA_TTL_SECONDS,
    Math.max(MIN_SIGNED_MEDIA_TTL_SECONDS, Math.floor(raw))
  );
}

function signHmac(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function signLessonMediaToken({
  userId,
  lessonId,
  asset,
  ttlSeconds,
}: {
  userId: number;
  lessonId: string;
  asset?: string;
  ttlSeconds?: number;
}): { token: string; ttl: number; expiresAt: string } {
  const ttl = getConfiguredMediaTtlSeconds(ttlSeconds);
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const payload: LessonMediaTokenPayload = {
    uid: userId,
    lid: lessonId,
    ...(asset ? { asset } : {}),
    exp,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signHmac(encoded);
  return {
    token: `${encoded}.${sig}`,
    ttl,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function verifyLessonMediaToken(
  token: string
):
  | { ok: true; payload: LessonMediaTokenPayload }
  | { ok: false; reason: "expired" | "invalid" } {
  const raw = String(token || "").trim();
  const dotIdx = raw.indexOf(".");
  if (dotIdx <= 0 || dotIdx === raw.length - 1) {
    return { ok: false, reason: "invalid" };
  }

  const encoded = raw.slice(0, dotIdx);
  const providedSig = raw.slice(dotIdx + 1);
  const expectedSig = signHmac(encoded);

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { ok: false, reason: "invalid" };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as Partial<LessonMediaTokenPayload>;
    if (
      typeof parsed.uid !== "number" ||
      !Number.isInteger(parsed.uid) ||
      parsed.uid <= 0 ||
      typeof parsed.lid !== "string" ||
      !parsed.lid ||
      typeof parsed.exp !== "number"
    ) {
      return { ok: false, reason: "invalid" };
    }
    if (parsed.asset !== undefined && typeof parsed.asset !== "string") {
      return { ok: false, reason: "invalid" };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed.exp <= nowSec) {
      return { ok: false, reason: "expired" };
    }
    return {
      ok: true,
      payload: {
        uid: parsed.uid,
        lid: parsed.lid,
        ...(parsed.asset ? { asset: parsed.asset } : {}),
        exp: parsed.exp,
      },
    };
  } catch {
    return { ok: false, reason: "invalid" };
  }
}

export function detectMediaProvider(
  rawUrl: string,
  contentType: ContentType
): MediaProtectionProvider {
  const url = String(rawUrl || "").trim();
  if (!url) return "external";

  if (url.startsWith("private://")) {
    return "private_vault";
  }

  if (contentType === "pdf") {
    return url.startsWith("/assets/") ? "pdf_protected" : "external";
  }

  if (contentType === "embed") {
    return "embed";
  }

  if (url.startsWith("/")) {
    return /\.m3u8(\?|$)/i.test(url) ? "hls" : "external";
  }

  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (host.includes("b-cdn.net") || host.includes("bunny")) return "bunny";
    if (host.includes("mux.com")) return "mux";
    if (host.includes("cloudflarestream.com") || host.includes("videodelivery.net")) {
      return "cloudflare";
    }
    if (host.includes("youtube.com") || host === "youtu.be") return "youtube";
    if (host.includes("vimeo.com")) return "vimeo";
    if (/\.m3u8(\?|$)/i.test(u.pathname) || u.searchParams.get("format")?.toLowerCase() === "m3u8") {
      return "hls";
    }
  } catch {
    return "external";
  }

  return "external";
}

function normalizePemKey(raw: string): string {
  const unescaped = raw.trim().replace(/\\n/g, "\n");
  if (unescaped.includes("-----BEGIN")) return unescaped;
  // Decode base64-encoded PEM if supplied by env secrets (e.g. Mux / Cloudflare)
  try {
    const decoded = Buffer.from(unescaped, "base64").toString("utf8").trim();
    if (decoded.includes("-----BEGIN")) return decoded;
  } catch {
    // Fallback to raw
  }
  return unescaped;
}

function signRs256Jwt(
  header: Record<string, string>,
  payload: Record<string, string | number>,
  privateKeyPem: string
): string {
  const h = Buffer.from(JSON.stringify(header), "utf8").toString("base64url");
  const p = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signingInput = `${h}.${p}`;
  const signature = crypto
    .createSign("RSA-SHA256")
    .update(signingInput)
    .end()
    .sign(normalizePemKey(privateKeyPem))
    .toString("base64url");
  return `${signingInput}.${signature}`;
}

export function signBunnyStreamUrl(
  rawUrl: string,
  ttlSeconds?: number,
  securityKey = process.env.BUNNY_STREAM_TOKEN_KEY
): { url: string; signed: boolean; expiresAt: string | null } {
  const key = securityKey?.trim();
  const ttl = getConfiguredMediaTtlSeconds(ttlSeconds);
  const exp = Math.floor(Date.now() / 1000) + ttl;
  if (!key) return { url: rawUrl, signed: false, expiresAt: null };

  try {
    const u = new URL(rawUrl);
    const slashIdx = u.pathname.lastIndexOf("/");
    const dirPath = slashIdx >= 0 ? u.pathname.slice(0, slashIdx + 1) : "/";
    const hashable = `${key}${dirPath}${exp}token_path=${dirPath}`;
    const token = crypto.createHash("sha256").update(hashable).digest("base64url");
    u.searchParams.set("token", token);
    u.searchParams.set("expires", String(exp));
    u.searchParams.set("token_path", dirPath);
    return {
      url: u.toString(),
      signed: true,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  } catch {
    return { url: rawUrl, signed: false, expiresAt: null };
  }
}

export function signMuxPlaybackUrl(
  rawUrl: string,
  ttlSeconds?: number,
  keyId = process.env.MUX_SIGNING_KEY_ID,
  privateKey = process.env.MUX_SIGNING_PRIVATE_KEY
): { url: string; signed: boolean; expiresAt: string | null } {
  const kid = keyId?.trim();
  const pem = privateKey?.trim();
  const ttl = getConfiguredMediaTtlSeconds(ttlSeconds);
  const exp = Math.floor(Date.now() / 1000) + ttl;
  if (!kid || !pem) return { url: rawUrl, signed: false, expiresAt: null };

  try {
    const u = new URL(rawUrl);
    const seg = u.pathname.split("/").filter(Boolean)[0]?.replace(/\.m3u8$/i, "");
    if (!seg) return { url: rawUrl, signed: false, expiresAt: null };

    const jwt = signRs256Jwt(
      { alg: "RS256", typ: "JWT", kid },
      { sub: seg, aud: "v", exp },
      pem
    );
    u.searchParams.set("token", jwt);
    return {
      url: u.toString(),
      signed: true,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  } catch {
    return { url: rawUrl, signed: false, expiresAt: null };
  }
}

export function signCloudflareStreamUrl(
  rawUrl: string,
  ttlSeconds?: number,
  keyId = process.env.CLOUDFLARE_STREAM_SIGNING_KEY_ID,
  privateKey = process.env.CLOUDFLARE_STREAM_SIGNING_KEY_PEM
): { url: string; signed: boolean; expiresAt: string | null } {
  const kid = keyId?.trim();
  const pem = privateKey?.trim();
  const ttl = getConfiguredMediaTtlSeconds(ttlSeconds);
  const exp = Math.floor(Date.now() / 1000) + ttl;
  if (!kid || !pem) return { url: rawUrl, signed: false, expiresAt: null };

  try {
    const u = new URL(rawUrl);
    const parts = u.pathname.split("/").filter(Boolean);
    const manifestIdx = parts.indexOf("manifest");
    const videoId = manifestIdx > 0 ? parts[manifestIdx - 1] : parts[0];
    if (!videoId) return { url: rawUrl, signed: false, expiresAt: null };

    const jwt = signRs256Jwt(
      { alg: "RS256", kid },
      { sub: videoId, kid, exp },
      pem
    );

    if (manifestIdx > 0) {
      parts[manifestIdx - 1] = jwt;
      u.pathname = `/${parts.join("/")}`;
    } else {
      u.searchParams.set("token", jwt);
    }

    return {
      url: u.toString(),
      signed: true,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  } catch {
    return { url: rawUrl, signed: false, expiresAt: null };
  }
}

function buildGatewayStreamUrl(lessonId: string, token: string, asset?: string): string {
  const params = new URLSearchParams();
  if (asset) params.set("asset", asset);
  params.set("token", token);
  return `/api/media/stream/${encodeURIComponent(lessonId)}?${params.toString()}`;
}

export function rewriteHlsManifestWithToken(
  manifestText: string,
  lessonId: string,
  baseDir: string,
  token: string
): string {
  const normalizedBase = baseDir.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");

  const resolveAssetUri = (rawRef: string): string => {
    const ref = rawRef.trim();
    if (!ref || /^https?:\/\//i.test(ref) || /^skd:\/\//i.test(ref) || /^data:/i.test(ref)) {
      return rawRef;
    }
    const cleanRef = ref.split(/[?#]/)[0];
    const joined = normalizedBase ? `${normalizedBase}/${cleanRef}` : cleanRef;
    const resolved = path.posix.normalize(joined).replace(/^\/+/, "");
    if (!resolved || resolved === ".." || resolved.startsWith("../")) {
      return rawRef;
    }
    return buildGatewayStreamUrl(lessonId, token, resolved);
  };

  const lines = String(manifestText || "").replace(/\r\n/g, "\n").split("\n");
  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith("#")) {
        if (/URI="([^"]+)"/i.test(line)) {
          return line.replace(/URI="([^"]+)"/gi, (_match, uriVal: string) => {
            return `URI="${resolveAssetUri(uriVal)}"`;
          });
        }
        return line;
      }
      return resolveAssetUri(trimmed);
    })
    .join("\n");
}

export function resolveProtectedMediaForUser({
  userId,
  lessonId,
  contentType,
  rawMediaUrl,
  ttlSeconds,
}: {
  userId: number;
  lessonId: string;
  contentType: ContentType;
  rawMediaUrl: string | null;
  ttlSeconds?: number;
}): { playbackUrl: string | null; protection: LessonMediaProtection | null } {
  const url = rawMediaUrl?.trim() || "";
  if (!url) {
    return { playbackUrl: null, protection: null };
  }

  const provider = detectMediaProvider(url, contentType);
  const ttl = getConfiguredMediaTtlSeconds(ttlSeconds);

  if (provider === "private_vault") {
    const relPath = parsePrivateVaultPath(url);
    if (!relPath) {
      return { playbackUrl: null, protection: null };
    }
    const signed = signLessonMediaToken({ userId, lessonId, asset: relPath, ttlSeconds: ttl });
    return {
      playbackUrl: buildGatewayStreamUrl(lessonId, signed.token),
      protection: {
        provider: "private_vault",
        isSigned: true,
        isEncryptedHls: /\.m3u8$/i.test(relPath),
        expiresAt: signed.expiresAt,
        ttlSeconds: signed.ttl,
      },
    };
  }

  if (provider === "pdf_protected") {
    const cleanRel = url.split(/[?#]/)[0].replace(/^\/+/, "");
    const signed = signLessonMediaToken({ userId, lessonId, asset: cleanRel, ttlSeconds: ttl });
    return {
      playbackUrl: buildGatewayStreamUrl(lessonId, signed.token),
      protection: {
        provider: "pdf_protected",
        isSigned: true,
        isEncryptedHls: false,
        expiresAt: signed.expiresAt,
        ttlSeconds: signed.ttl,
      },
    };
  }

  if (provider === "bunny") {
    const signed = signBunnyStreamUrl(url, ttl);
    return {
      playbackUrl: signed.url,
      protection: {
        provider: "bunny",
        isSigned: signed.signed,
        isEncryptedHls: true,
        expiresAt: signed.expiresAt,
        ttlSeconds: signed.signed ? ttl : null,
      },
    };
  }

  if (provider === "mux") {
    const signed = signMuxPlaybackUrl(url, ttl);
    return {
      playbackUrl: signed.url,
      protection: {
        provider: "mux",
        isSigned: signed.signed,
        isEncryptedHls: true,
        expiresAt: signed.expiresAt,
        ttlSeconds: signed.signed ? ttl : null,
      },
    };
  }

  if (provider === "cloudflare") {
    const signed = signCloudflareStreamUrl(url, ttl);
    return {
      playbackUrl: signed.url,
      protection: {
        provider: "cloudflare",
        isSigned: signed.signed,
        isEncryptedHls: true,
        expiresAt: signed.expiresAt,
        ttlSeconds: signed.signed ? ttl : null,
      },
    };
  }

  return {
    playbackUrl: url,
    protection: {
      provider,
      isSigned: false,
      isEncryptedHls: provider === "hls",
      expiresAt: null,
      ttlSeconds: null,
    },
  };
}
