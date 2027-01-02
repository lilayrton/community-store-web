/**
 * Automated security & availability smoke tests.
 * Usage:
 *   npm run smoke
 *   SMOKE_URL=https://community-store-web-two.vercel.app npm run smoke
 */

const BASE_URL = (
    process.env.SMOKE_URL || "https://community-store-web-two.vercel.app"
).replace(/\/+$/, "");

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

let passed = 0;
let failed = 0;

async function check(name, fn) {
    try {
        await fn();
        console.log(`  PASS  ${name}`);
        passed++;
    } catch (err) {
        console.error(`  FAIL  ${name}: ${err.message}`);
        failed++;
    }
}

function assert(cond, msg) {
    if (!cond) throw new Error(msg);
}

async function main() {
    console.log(`\nRunning smoke tests against ${BASE_URL}\n`);

    await check("GET / sin sesión redirige a /login", async () => {
        const res = await fetch(`${BASE_URL}/`, { redirect: "manual" });
        assert(res.status === 307 || res.status === 302, `Expected 307/302, got ${res.status}`);
        const loc = res.headers.get("location") || "";
        assert(loc.includes("/login"), `Expected redirect to /login, got ${loc}`);
    });

    await check("GET /store/alsina sin sesión redirige a /login?next=/store/alsina", async () => {
        const res = await fetch(`${BASE_URL}/store/alsina`, { redirect: "manual" });
        assert(res.status === 307 || res.status === 302, `Expected 307/302, got ${res.status}`);
        const loc = res.headers.get("location") || "";
        assert(loc.includes("/login") && loc.includes("next="), `Expected /login?next=..., got ${loc}`);
    });

    await check("GET /admin sin sesión redirige a /admin/login", async () => {
        const res = await fetch(`${BASE_URL}/admin`, { redirect: "manual" });
        assert(res.status === 307 || res.status === 302, `Expected 307/302, got ${res.status}`);
        const loc = res.headers.get("location") || "";
        assert(loc.includes("/admin/login"), `Expected /admin/login, got ${loc}`);
    });

    await check("POST /api/push/subscribe sin sesión devuelve 401", async () => {
        const res = await fetch(`${BASE_URL}/api/push/subscribe`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
        });
        assert(res.status === 401, `Expected 401, got ${res.status}`);
    });

    await check("GET /login responde 200 y trae headers de seguridad", async () => {
        const res = await fetch(`${BASE_URL}/login`);
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(res.headers.get("x-frame-options") === "DENY", "Missing X-Frame-Options: DENY");
        assert(
            res.headers.get("x-content-type-options") === "nosniff",
            "Missing X-Content-Type-Options: nosniff"
        );
    });

    await check("PWA assets (/manifest.webmanifest, /sw.js, /offline.html) responden 200", async () => {
        for (const p of ["/manifest.webmanifest", "/sw.js", "/offline.html"]) {
            const res = await fetch(`${BASE_URL}${p}`);
            assert(res.status === 200, `${p} returned ${res.status}`);
        }
    });

    if (SUPABASE_URL && SUPABASE_ANON) {
        await check("Supabase REST /rest/v1/User bloqueado por RLS (0 filas con anon key)", async () => {
            const res = await fetch(`${SUPABASE_URL}/rest/v1/User?select=id,email&limit=5`, {
                headers: {
                    apikey: SUPABASE_ANON,
                    Authorization: `Bearer ${SUPABASE_ANON}`,
                },
            });
            const data = await res.json();
            assert(
                Array.isArray(data) && data.length === 0,
                `RLS leak! Got ${JSON.stringify(data).slice(0, 120)}`
            );
        });
    }

    console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
    if (failed > 0) process.exit(1);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
