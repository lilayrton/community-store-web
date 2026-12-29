import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const JWT_SECRET = new TextEncoder().encode(
    process.env.JWT_SECRET || "default_secret_key_change_me_in_production"
);

const PUBLIC_PATHS = new Set(["/login", "/admin/login"]);

async function verifySessionToken(token: string) {
    const { payload } = await jwtVerify(token, JWT_SECRET, {
        algorithms: ["HS256"],
    });
    return payload;
}

export async function middleware(request: NextRequest) {
    const session = request.cookies.get("session")?.value;
    const { pathname } = request.nextUrl;

    // 1. Public auth pages (/login and /admin/login)
    if (PUBLIC_PATHS.has(pathname)) {
        if (session) {
            try {
                const payload = await verifySessionToken(session);

                if (payload.role === "ADMIN") {
                    return NextResponse.redirect(new URL("/admin", request.url));
                }
                return NextResponse.redirect(new URL("/", request.url));
            } catch {
                // Invalid/expired token: clear it and let user log in
                const res = NextResponse.next();
                res.cookies.delete("session");
                return res;
            }
        }
        return NextResponse.next();
    }

    // 2. API routes: never redirect to HTML, return 401/403 JSON
    if (pathname.startsWith("/api")) {
        if (!session) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }
        try {
            const payload = await verifySessionToken(session);
            if (pathname.startsWith("/api/admin") && payload.role !== "ADMIN") {
                return NextResponse.json({ error: "Prohibido" }, { status: 403 });
            }
            return NextResponse.next();
        } catch {
            const res = NextResponse.json({ error: "Sesión inválida" }, { status: 401 });
            res.cookies.delete("session");
            return res;
        }
    }

    // 3. Admin routes: require authenticated ADMIN
    if (pathname.startsWith("/admin")) {
        if (!session) {
            return NextResponse.redirect(new URL("/admin/login", request.url));
        }

        try {
            const payload = await verifySessionToken(session);
            if (payload.role !== "ADMIN") {
                return NextResponse.redirect(new URL("/", request.url));
            }
            return NextResponse.next();
        } catch {
            const res = NextResponse.redirect(new URL("/admin/login", request.url));
            res.cookies.delete("session");
            return res;
        }
    }

    // 4. All other routes (/, /store/*, /orders/*, /profile, etc.): require valid session
    if (!session) {
        return NextResponse.redirect(new URL("/login", request.url));
    }

    try {
        await verifySessionToken(session);
        return NextResponse.next();
    } catch {
        const res = NextResponse.redirect(new URL("/login", request.url));
        res.cookies.delete("session");
        return res;
    }
}

export const config = {
    matcher: [
        /*
         * Protect every path across the domain except Next.js internals
         * and static public assets (favicon, images, pdf worker, etc.).
         */
        "/((?!_next/static|_next/image|favicon\\.ico|manifest\\.webmanifest|sw\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mjs)$).*)",
    ],
};
