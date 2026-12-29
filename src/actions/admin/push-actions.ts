"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { sendPushToSubscriptions } from "@/lib/web-push";

export type PushAudience = "self_test" | "all" | "malabia" | "alsina" | "inactive_30";

export interface PushStats {
    totalDevices: number;
    uniqueUsers: number;
    myDevices: number;
    malabiaDevices: number;
    alsinaDevices: number;
    inactive30Devices: number;
}

export async function getPushStats(): Promise<PushStats> {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "ADMIN") {
        return {
            totalDevices: 0,
            uniqueUsers: 0,
            myDevices: 0,
            malabiaDevices: 0,
            alsinaDevices: 0,
            inactive30Devices: 0,
        };
    }

    const subs = await prisma.pushSubscription.findMany({
        select: {
            id: true,
            userId: true,
            user: {
                select: {
                    assignedStore: true,
                    legacyLastOrderAt: true,
                    orders: {
                        where: { status: { not: "CANCELLED" } },
                        orderBy: { createdAt: "desc" },
                        take: 1,
                        select: { createdAt: true },
                    },
                },
            },
        },
    });

    const uniqueUserIds = new Set<string>();
    const cutoff30 = Date.now() - 30 * 24 * 60 * 60 * 1000;
    let myDevices = 0;
    let malabiaDevices = 0;
    let alsinaDevices = 0;
    let inactive30Devices = 0;

    for (const s of subs) {
        uniqueUserIds.add(s.userId);
        if (s.userId === admin.id) myDevices++;
        if (s.user.assignedStore === "malabia") malabiaDevices++;
        if (s.user.assignedStore === "alsina") alsinaDevices++;

        const latestNew = s.user.orders[0]?.createdAt ?? null;
        const legacy = s.user.legacyLastOrderAt ?? null;
        const lastOrder =
            latestNew && legacy
                ? latestNew > legacy
                    ? latestNew
                    : legacy
                : latestNew || legacy;

        if (lastOrder && lastOrder.getTime() < cutoff30) {
            inactive30Devices++;
        }
    }

    return {
        totalDevices: subs.length,
        uniqueUsers: uniqueUserIds.size,
        myDevices,
        malabiaDevices,
        alsinaDevices,
        inactive30Devices,
    };
}

export async function sendPushCampaign(input: {
    title: string;
    body: string;
    url?: string;
    audience: PushAudience;
}): Promise<{
    success: boolean;
    sent?: number;
    failed?: number;
    removed?: number;
    error?: string;
}> {
    try {
        const admin = await getCurrentUser();
        if (!admin || admin.role !== "ADMIN") {
            return { success: false, error: "No autorizado" };
        }

        const title = input.title.trim();
        const body = input.body.trim();
        const url = input.url?.trim() || "/";

        if (!title || !body) {
            return { success: false, error: "Completá el título y el mensaje." };
        }

        let subscriptions: Array<{ id: string; endpoint: string; p256dh: string; auth: string }> =
            [];

        if (input.audience === "self_test") {
            subscriptions = await prisma.pushSubscription.findMany({
                where: { userId: admin.id },
                select: { id: true, endpoint: true, p256dh: true, auth: true },
            });
        } else if (input.audience === "malabia" || input.audience === "alsina") {
            subscriptions = await prisma.pushSubscription.findMany({
                where: {
                    user: {
                        assignedStore: input.audience,
                    },
                },
                select: { id: true, endpoint: true, p256dh: true, auth: true },
            });
        } else if (input.audience === "inactive_30") {
            const allSubs = await prisma.pushSubscription.findMany({
                select: {
                    id: true,
                    endpoint: true,
                    p256dh: true,
                    auth: true,
                    user: {
                        select: {
                            legacyLastOrderAt: true,
                            orders: {
                                where: { status: { not: "CANCELLED" } },
                                orderBy: { createdAt: "desc" },
                                take: 1,
                                select: { createdAt: true },
                            },
                        },
                    },
                },
            });
            const cutoff30 = Date.now() - 30 * 24 * 60 * 60 * 1000;
            subscriptions = allSubs
                .filter((s) => {
                    const latestNew = s.user.orders[0]?.createdAt ?? null;
                    const legacy = s.user.legacyLastOrderAt ?? null;
                    const lastOrder =
                        latestNew && legacy
                            ? latestNew > legacy
                                ? latestNew
                                : legacy
                            : latestNew || legacy;
                    return Boolean(lastOrder && lastOrder.getTime() < cutoff30);
                })
                .map(({ id, endpoint, p256dh, auth }) => ({ id, endpoint, p256dh, auth }));
        } else {
            subscriptions = await prisma.pushSubscription.findMany({
                select: { id: true, endpoint: true, p256dh: true, auth: true },
            });
        }

        if (subscriptions.length === 0) {
            return {
                success: false,
                error:
                    input.audience === "self_test"
                        ? "Tu cuenta todavía no tiene notificaciones activadas en ningún dispositivo. Entrá al inicio desde tu celu y tocá 'Activar avisos'."
                        : "No hay dispositivos suscriptos en la audiencia seleccionada.",
            };
        }

        const result = await sendPushToSubscriptions(subscriptions, {
            title,
            body,
            url,
            tag: `comunitarias-${input.audience}-${Date.now()}`,
        });

        return {
            success: true,
            sent: result.sent,
            failed: result.failed,
            removed: result.removed,
        };
    } catch (error: unknown) {
        const message =
            error instanceof Error ? error.message : "Error al enviar las notificaciones";
        console.error("Error in sendPushCampaign:", error);
        return { success: false, error: message };
    }
}
