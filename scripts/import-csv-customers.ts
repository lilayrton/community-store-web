import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

// RFC-4180 CSV parser handling quoted fields, escaped quotes (""), and NULL literals
function parseCSV(content: string): Record<string, string | null>[] {
    const rows: (string | null)[][] = [];
    let currentRow: (string | null)[] = [];
    let field = "";
    let inQuotes = false;
    let wasQuoted = false;

    for (let i = 0; i < content.length; i++) {
        const ch = content[i];
        const next = content[i + 1];

        if (inQuotes) {
            if (ch === '"' && next === '"') {
                field += '"';
                i++;
            } else if (ch === '"') {
                inQuotes = false;
            } else {
                field += ch;
            }
        } else {
            if (ch === '"') {
                inQuotes = true;
                wasQuoted = true;
            } else if (ch === ",") {
                currentRow.push(!wasQuoted && (field === "NULL" || field === "") ? null : field);
                field = "";
                wasQuoted = false;
            } else if (ch === "\r" && next === "\n") {
                currentRow.push(!wasQuoted && (field === "NULL" || field === "") ? null : field);
                rows.push(currentRow);
                currentRow = [];
                field = "";
                wasQuoted = false;
                i++;
            } else if (ch === "\n") {
                currentRow.push(!wasQuoted && (field === "NULL" || field === "") ? null : field);
                rows.push(currentRow);
                currentRow = [];
                field = "";
                wasQuoted = false;
            } else {
                field += ch;
            }
        }
    }

    if (field.length > 0 || currentRow.length > 0) {
        currentRow.push(!wasQuoted && (field === "NULL" || field === "") ? null : field);
        rows.push(currentRow);
    }

    if (rows.length === 0) return [];
    const headers = rows[0].map((h) => (h || "").trim());
    const result: Record<string, string | null>[] = [];

    for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        if (row.length === 1 && (row[0] === null || row[0] === "")) continue;
        const obj: Record<string, string | null> = {};
        for (let c = 0; c < headers.length; c++) {
            obj[headers[c]] = row[c] ?? null;
        }
        result.push(obj);
    }
    return result;
}

type GeocodeResult = {
    formattedAddress: string;
    neighborhood: string;
    lat: number;
    lng: number;
};

async function tryUsigGeocode(rawAddress: string): Promise<GeocodeResult | null> {
    const cleaned = rawAddress
        .replace(/\s+/g, " ")
        .replace(/\b(piso|dpto|dto|depto|local|kiosco|entre|esq|esquina)\b.*/i, "")
        .trim();

    if (cleaned.length < 4 || !/\d/.test(cleaned)) {
        return null;
    }

    // Build candidate queries (full cleaned, and before first comma)
    const candidates = [cleaned];
    if (cleaned.includes(",")) {
        const beforeComma = cleaned.split(",")[0].trim();
        if (beforeComma.length >= 4 && /\d/.test(beforeComma) && !candidates.includes(beforeComma)) {
            candidates.push(beforeComma);
        }
    }

    for (const candidate of candidates) {
        try {
            const url = `https://servicios.usig.buenosaires.gob.ar/normalizar/?direccion=${encodeURIComponent(
                candidate
            )}&geocodificar=true&maxOptions=5`;

            const res = await fetch(url, { headers: { Accept: "application/json" } });
            if (!res.ok) continue;

            const data: any = await res.json();
            const list: any[] = Array.isArray(data?.direccionesNormalizadas)
                ? data.direccionesNormalizadas
                : [];

            // Filter to exact street + number matches with valid coordinates
            const exact = list.filter(
                (item) =>
                    item?.tipo === "calle_altura" &&
                    item?.coordenadas &&
                    item.coordenadas.x !== undefined &&
                    item.coordenadas.y !== undefined &&
                    !Number.isNaN(Number(item.coordenadas.x)) &&
                    !Number.isNaN(Number(item.coordenadas.y))
            );

            if (exact.length === 0) continue;

            // Prefer unique CABA match
            const cabaMatches = exact.filter(
                (item) => String(item.cod_partido || "").toLowerCase() === "caba"
            );

            const pick =
                cabaMatches.length === 1
                    ? cabaMatches[0]
                    : exact.length === 1
                    ? exact[0]
                    : null;

            if (pick) {
                const isCaba = String(pick.cod_partido || "").toLowerCase() === "caba";
                return {
                    formattedAddress: String(pick.direccion),
                    neighborhood: isCaba ? "CABA" : String(pick.nombre_partido || pick.nombre_localidad || ""),
                    lat: Number(pick.coordenadas.y),
                    lng: Number(pick.coordenadas.x),
                };
            }
        } catch {
            // ignore transient network errors for individual lookups
        }
    }

    return null;
}

async function runPool<T, R>(
    items: T[],
    concurrency: number,
    worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
    const results: R[] = new Array(items.length);
    let nextIndex = 0;

    async function runWorker() {
        while (true) {
            const current = nextIndex++;
            if (current >= items.length) break;
            results[current] = await worker(items[current], current);
        }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, runWorker));
    return results;
}

async function main() {
    const customersPath = path.join(process.cwd(), "info_clientes", "ti_customers.csv");
    const addressesPath = path.join(process.cwd(), "info_clientes", "ti_addresses.csv");

    console.log("Leyendo CSVs de info_clientes...");
    const customers = parseCSV(fs.readFileSync(customersPath, "utf8"));
    const addresses = parseCSV(fs.readFileSync(addressesPath, "utf8"));

    console.log(`Encontrados ${customers.length} clientes y ${addresses.length} direcciones.`);

    // Index addresses by address_id and by customer_id (latest wins)
    const addressById = new Map<string, { full: string; line1: string }>();
    const addressByCustomerId = new Map<string, { full: string; line1: string }>();

    for (const a of addresses) {
        const line1 = (a.address_1 || "").trim();
        const parts = [a.address_1, a.address_2, a.city, a.state, a.postcode]
            .map((p) => (p || "").trim())
            .filter(Boolean);
        const full = parts.join(", ");
        if (!full) continue;

        if (a.address_id) {
            addressById.set(a.address_id, { full, line1: line1 || full });
        }
        if (a.customer_id) {
            addressByCustomerId.set(a.customer_id, { full, line1: line1 || full });
        }
    }

    // Prepare customer records
    const prepared = customers
        .map((c) => {
            const oldId = c.customer_id ? parseInt(c.customer_id, 10) : NaN;
            if (Number.isNaN(oldId)) return null;

            const name = `${c.first_name || ""} ${c.last_name || ""}`.trim() || "Sin nombre";
            const email = (c.email || "").trim().toLowerCase() || null;
            const rawPassword = (c.password || "").trim();
            // Convert PHP $2y$ prefix to $2a$ for universal bcryptjs compatibility
            const password = rawPassword
                ? rawPassword.replace(/^\$2y\$/, "$2a$")
                : "LEGACY_NO_PASSWORD";

            const phoneRaw = (c.telephone || "").trim();
            const phone = phoneRaw.length > 0 ? phoneRaw : null;
            const isActive = c.status === "1";

            // Store mapping:
            // 2 = Villa Crespo -> malabia
            // 4 = Alsina -> alsina
            // 3 = Palermo (Sinclair) -> sinclair (separated for review)
            // 1 / other = Default -> pendiente
            let assignedStore = "pendiente";
            if (c.customer_group_id === "2") assignedStore = "malabia";
            else if (c.customer_group_id === "4") assignedStore = "alsina";
            else if (c.customer_group_id === "3") assignedStore = "sinclair";

            let addrEntry =
                (c.address_id ? addressById.get(c.address_id) : undefined) ||
                addressByCustomerId.get(String(oldId));

            // Fallback to last_location_area JSON query
            if (!addrEntry && c.last_location_area) {
                try {
                    const parsedArea = JSON.parse(c.last_location_area);
                    const q = String(parsedArea?.query || "").trim();
                    if (q.length >= 4 && /\d/.test(q)) {
                        addrEntry = { full: q, line1: q };
                    }
                } catch {
                    // ignore invalid JSON
                }
            }

            const lastLogin =
                c.last_login && !Number.isNaN(Date.parse(c.last_login))
                    ? new Date(c.last_login)
                    : null;
            const createdAt =
                c.created_at && !Number.isNaN(Date.parse(c.created_at))
                    ? new Date(c.created_at)
                    : new Date();

            return {
                oldId,
                name,
                email,
                password,
                phone,
                isActive,
                assignedStore,
                address: addrEntry?.full || null,
                geocodeCandidate: addrEntry?.line1 || null,
                lastLogin,
                createdAt,
            };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

    console.log(`Auto-geocodificando direcciones claras en CABA/AMBA vía USIG (concurrencia 12)...`);
    let geocodedCount = 0;

    const geocodedResults = await runPool(prepared, 12, async (item, idx) => {
        if (idx > 0 && idx % 100 === 0) {
            console.log(`  Progreso USIG: ${idx}/${prepared.length} (ubicados: ${geocodedCount})...`);
        }
        if (!item.geocodeCandidate) return null;
        const geo = await tryUsigGeocode(item.geocodeCandidate);
        if (geo) geocodedCount++;
        return geo;
    });

    console.log(`USIG completado: ${geocodedCount} de ${prepared.length} direcciones ubicadas automáticamente.`);

    // Fetch existing users to avoid duplicates & preserve ADMIN accounts
    const existingUsers = await prisma.user.findMany({
        select: { id: true, email: true, oldId: true, username: true, role: true },
    });
    const byEmail = new Map(
        existingUsers.filter((u) => u.email).map((u) => [u.email!.toLowerCase(), u])
    );
    const byOldId = new Map(
        existingUsers.filter((u) => u.oldId !== null).map((u) => [u.oldId!, u])
    );
    const usedUsernames = new Set(
        existingUsers.filter((u) => u.username).map((u) => u.username!.toLowerCase())
    );

    let created = 0;
    let updated = 0;
    let skippedAdmins = 0;
    let errors = 0;

    const storeCounts: Record<string, number> = {
        malabia: 0,
        alsina: 0,
        sinclair: 0,
        pendiente: 0,
    };
    let missingPhoneCount = 0;

    for (let i = 0; i < prepared.length; i++) {
        const item = prepared[i];
        const geo = geocodedResults[i];

        try {
            const existing =
                byOldId.get(item.oldId) || (item.email ? byEmail.get(item.email) : undefined);

            if (existing && existing.role === "ADMIN") {
                skippedAdmins++;
                continue;
            }

            storeCounts[item.assignedStore] = (storeCounts[item.assignedStore] || 0) + 1;
            if (!item.phone) missingPhoneCount++;

            if (existing) {
                await prisma.user.update({
                    where: { id: existing.id },
                    data: {
                        oldId: item.oldId,
                        name: item.name,
                        password: item.password,
                        phone: item.phone,
                        address: geo?.formattedAddress || item.address,
                        formattedAddress: geo?.formattedAddress || null,
                        neighborhood: geo?.neighborhood || null,
                        lat: geo?.lat ?? null,
                        lng: geo?.lng ?? null,
                        isActive: item.isActive,
                        assignedStore: item.assignedStore,
                        lastLogin: item.lastLogin,
                    },
                });
                updated++;
            } else {
                const baseUsername = (item.email ? item.email.split("@")[0] : `cliente_${item.oldId}`)
                    .replace(/[^a-z0-9._-]/gi, "")
                    .toLowerCase() || `cliente_${item.oldId}`;

                let username = baseUsername;
                let suffix = 1;
                while (usedUsernames.has(username)) {
                    username = `${baseUsername}${suffix++}`;
                }
                usedUsernames.add(username);

                const newUser = await prisma.user.create({
                    data: {
                        oldId: item.oldId,
                        name: item.name,
                        email: item.email,
                        username,
                        password: item.password,
                        phone: item.phone,
                        address: geo?.formattedAddress || item.address,
                        formattedAddress: geo?.formattedAddress || null,
                        neighborhood: geo?.neighborhood || null,
                        lat: geo?.lat ?? null,
                        lng: geo?.lng ?? null,
                        isActive: item.isActive,
                        assignedStore: item.assignedStore,
                        lastLogin: item.lastLogin,
                        createdAt: item.createdAt,
                        role: "CUSTOMER",
                    },
                });

                byOldId.set(item.oldId, {
                    id: newUser.id,
                    email: newUser.email,
                    oldId: newUser.oldId,
                    username: newUser.username,
                    role: newUser.role,
                });
                if (newUser.email) byEmail.set(newUser.email.toLowerCase(), byOldId.get(item.oldId)!);
                created++;
            }
        } catch (err) {
            errors++;
            console.error(`Error con cliente oldId=${item.oldId} (${item.email}):`, err);
        }
    }

    console.log("\n=== RESUMEN DE IMPORTACIÓN ===");
    console.log(`Creados: ${created}`);
    console.log(`Actualizados: ${updated}`);
    console.log(`Admins omitidos (protegidos): ${skippedAdmins}`);
    console.log(`Errores: ${errors}`);
    console.log("Por sucursal:", storeCounts);
    console.log(`Sin teléfono: ${missingPhoneCount}`);
    console.log(`Auto-ubicados en mapa (USIG): ${geocodedCount}`);
    console.log(`Pendientes para el Asistente de Direcciones: ${prepared.length - geocodedCount}`);
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
