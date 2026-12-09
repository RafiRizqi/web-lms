import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { normalizeContentType } from "@/lib/drip";
import {
  PROTECTED_MEDIA_ROOT,
  rewriteHlsManifestWithToken,
  verifyLessonMediaToken,
} from "@/lib/media-protection";
import { verifyRoleLessonMediaAccess } from "@/lib/rbac";
import { parsePrivateVaultPath } from "@/lib/security";

export const runtime = "nodejs";

const STREAM_MIME_BY_EXT: Record<string, string> = {
  ".m3u8": "application/vnd.apple.mpegurl; charset=utf-8",
  ".ts": "video/mp2t",
  ".m4s": "video/iso.segment",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".key": "application/octet-stream",
  ".pdf": "application/pdf",
};

function isCleanRelativeSubpath(rel: string): boolean {
  if (
    !rel ||
    rel.length > 512 ||
    rel.startsWith("/") ||
    rel.includes("\\") ||
    rel.includes("..") ||
    rel.includes("//") ||
    !/^[a-zA-Z0-9._/-]+$/.test(rel)
  ) {
    return false;
  }
  return true;
}

export async function GET(req: Request, context: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await context.params;
  const reqUrl = new URL(req.url);
  const token = reqUrl.searchParams.get("token") || "";
  const assetParam = reqUrl.searchParams.get("asset") || "";

  const verified = verifyLessonMediaToken(token);
  if (!verified.ok) {
    if (verified.reason === "expired") {
      return NextResponse.json(
        { error: "Tautan media telah kedaluwarsa. Muat ulang pemutar untuk memperbarui akses." },
        { status: 410 }
      );
    }
    return NextResponse.json({ error: "Token media tidak valid." }, { status: 403 });
  }

  if (verified.payload.lid !== lessonId) {
    return NextResponse.json({ error: "Token media tidak cocok dengan materi ini." }, { status: 403 });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan login untuk memutar materi ini." }, { status: 401 });
  }
  if (session.user.id !== verified.payload.uid) {
    return NextResponse.json(
      { error: "Akses ditolak: tautan ini terikat khusus untuk akun pengguna lain." },
      { status: 403 }
    );
  }

  const access = await verifyRoleLessonMediaAccess(session.user, lessonId);
  if (!access.ok) return access.response;

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true, contentType: true, mediaUrl: true },
  });
  if (!lesson || !lesson.mediaUrl) {
    return NextResponse.json({ error: "Media pelajaran tidak ditemukan." }, { status: 404 });
  }

  const rawMedia = lesson.mediaUrl.trim();
  const contentType = normalizeContentType(lesson.contentType);

  let fullPath = "";
  let targetRel = "";

  if (rawMedia.startsWith("private://")) {
    const rootRel = parsePrivateVaultPath(rawMedia);
    if (!rootRel) {
      return NextResponse.json({ error: "Konfigurasi media privat tidak valid." }, { status: 403 });
    }

    targetRel = rootRel;
    if (assetParam) {
      if (!rootRel.toLowerCase().endsWith(".m3u8") || !isCleanRelativeSubpath(assetParam)) {
        return NextResponse.json({ error: "Parameter aset media tidak valid." }, { status: 403 });
      }
      const parentDir = path.posix.dirname(rootRel);
      const allowedPrefix = parentDir === "." ? "" : `${parentDir}/`;
      if (!assetParam.startsWith(allowedPrefix)) {
        return NextResponse.json({ error: "Aset berada di luar folder stream materi." }, { status: 403 });
      }
      targetRel = assetParam;
    }

    const vaultBase = path.resolve(PROTECTED_MEDIA_ROOT);
    const resolved = path.resolve(vaultBase, targetRel);
    if (!resolved.startsWith(vaultBase + path.sep)) {
      return NextResponse.json({ error: "Akses path ditolak." }, { status: 403 });
    }
    fullPath = resolved;
  } else if (contentType === "pdf" && rawMedia.startsWith("/assets/")) {
    const cleanRel = rawMedia.split(/[?#]/)[0].replace(/^\/+/, "");
    if (!isCleanRelativeSubpath(cleanRel) || !cleanRel.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json({ error: "Path PDF tidak valid." }, { status: 403 });
    }
    const assetsBase = path.resolve(process.cwd(), "public", "assets");
    const resolved = path.resolve(process.cwd(), "public", cleanRel);
    if (!resolved.startsWith(assetsBase + path.sep)) {
      return NextResponse.json({ error: "Akses path PDF ditolak." }, { status: 403 });
    }
    targetRel = cleanRel;
    fullPath = resolved;
  } else {
    return NextResponse.json({ error: "Materi ini tidak disajikan melalui gateway internal." }, { status: 403 });
  }

  let stat;
  try {
    stat = await fs.stat(fullPath);
  } catch {
    return NextResponse.json({ error: "File media tidak tersedia di server." }, { status: 404 });
  }
  if (!stat.isFile()) {
    return NextResponse.json({ error: "Target bukan file media." }, { status: 404 });
  }

  const ext = path.extname(fullPath).toLowerCase();
  const mime = STREAM_MIME_BY_EXT[ext] ?? "application/octet-stream";

  const baseHeaders: Record<string, string> = {
    "Content-Disposition": "inline",
    "Cache-Control": "private, no-store, no-cache, must-revalidate",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
  };

  if (ext === ".m3u8") {
    const rawManifest = await fs.readFile(fullPath, "utf8");
    const baseDir = path.posix.dirname(targetRel) === "." ? "" : path.posix.dirname(targetRel);
    const rewritten = rewriteHlsManifestWithToken(rawManifest, lessonId, baseDir, token);
    return new NextResponse(rewritten, {
      status: 200,
      headers: {
        ...baseHeaders,
        "Content-Type": mime,
      },
    });
  }

  const fileSize = stat.size;
  const rangeHeader = req.headers.get("range");

  if (rangeHeader && ext !== ".key") {
    const match = /^bytes=(\d+)-(\d*)$/i.exec(rangeHeader.trim());
    if (!match) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }
    const start = Number(match[1]);
    const end = match[2] ? Math.min(fileSize - 1, Number(match[2])) : fileSize - 1;
    if (!Number.isFinite(start) || start < 0 || start >= fileSize || end < start) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }

    const chunkSize = end - start + 1;
    const handle = await fs.open(fullPath, "r");
    try {
      const buf = Buffer.allocUnsafe(chunkSize);
      const { bytesRead } = await handle.read(buf, 0, chunkSize, start);
      const slice = bytesRead < chunkSize ? buf.subarray(0, bytesRead) : buf;
      return new NextResponse(slice, {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Type": mime,
          "Accept-Ranges": "bytes",
          "Content-Range": `bytes ${start}-${start + slice.length - 1}/${fileSize}`,
          "Content-Length": String(slice.length),
        },
      });
    } finally {
      await handle.close();
    }
  }

  const bytes = await fs.readFile(fullPath);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Type": mime,
      "Accept-Ranges": ext === ".key" ? "none" : "bytes",
      "Content-Length": String(bytes.length),
    },
  });
}
