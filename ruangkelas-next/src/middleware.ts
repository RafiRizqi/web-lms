import { NextResponse, type NextRequest } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function getExpectedHost(req: NextRequest): string {
  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = req.headers.get("host")?.trim();
  return (forwardedHost || hostHeader || req.nextUrl.host).toLowerCase();
}

export function middleware(req: NextRequest) {
  if (MUTATING_METHODS.has(req.method.toUpperCase())) {
    const secFetchSite = req.headers.get("sec-fetch-site")?.trim().toLowerCase();
    if (secFetchSite === "cross-site") {
      return NextResponse.json(
        { error: "Permintaan lintas asal ditolak (proteksi CSRF)." },
        { status: 403 }
      );
    }

    const expectedHost = getExpectedHost(req);
    const originHeader = req.headers.get("origin");
    const refererHeader = req.headers.get("referer");

    if (originHeader) {
      try {
        const originHost = new URL(originHeader).host.toLowerCase();
        if (originHost !== expectedHost) {
          return NextResponse.json(
            { error: "Origin permintaan tidak sesuai (proteksi CSRF)." },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          { error: "Header Origin tidak valid (proteksi CSRF)." },
          { status: 403 }
        );
      }
    } else if (refererHeader) {
      try {
        const refererHost = new URL(refererHeader).host.toLowerCase();
        if (refererHost !== expectedHost) {
          return NextResponse.json(
            { error: "Referer permintaan tidak sesuai (proteksi CSRF)." },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          { error: "Header Referer tidak valid (proteksi CSRF)." },
          { status: 403 }
        );
      }
    }
  }

  const res = NextResponse.next();
  if (req.nextUrl.pathname !== "/api/events") {
    res.headers.set("Cache-Control", "no-store, max-age=0");
  }
  return res;
}

export const config = {
  matcher: ["/api/:path*"],
};
