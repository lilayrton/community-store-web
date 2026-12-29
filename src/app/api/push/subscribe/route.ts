import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
    try {
        const sessionUser = await getCurrentUser();
        if (!sessionUser) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const body = await req.json();
        const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";
        const p256dh = typeof body?.keys?.p256dh === "string" ? body.keys.p256dh.trim() : "";
        const auth = typeof body?.keys?.auth === "string" ? body.keys.auth.trim() : "";

        if (!endpoint || !p256dh || !auth) {
            return NextResponse.json(
                { error: "Suscripción push inválida" },
                { status: 400 }
            );
        }

        const userAgent = req.headers.get("user-agent")?.slice(0, 250) || null;

        await prisma.pushSubscription.upsert({
            where: { endpoint },
            update: {
                p256dh,
                auth,
                userId: sessionUser.id,
                userAgent,
            },
            create: {
                endpoint,
                p256dh,
                auth,
                userId: sessionUser.id,
                userAgent,
            },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error saving push subscription:", error);
        return NextResponse.json(
            { error: "No se pudo guardar la suscripción" },
            { status: 500 }
        );
    }
}

export async function DELETE(req: NextRequest) {
    try {
        const sessionUser = await getCurrentUser();
        if (!sessionUser) {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const body = await req.json();
        const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";

        if (!endpoint) {
            return NextResponse.json({ error: "Endpoint requerido" }, { status: 400 });
        }

        await prisma.pushSubscription.deleteMany({
            where: {
                endpoint,
                userId: sessionUser.id,
            },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting push subscription:", error);
        return NextResponse.json(
            { error: "No se pudo eliminar la suscripción" },
            { status: 500 }
        );
    }
}
