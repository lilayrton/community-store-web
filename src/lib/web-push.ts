import * as webpushNamespace from "web-push";
import { prisma } from "@/lib/prisma";

const webpush =
    (webpushNamespace as unknown as { default?: typeof webpushNamespace }).default ??
    webpushNamespace;

let isConfigured = false;

function ensureVapidConfigured() {
    if (isConfigured) return true;
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT || "mailto:contacto@comunitariascaba.com";

    if (!publicKey || !privateKey) {
        return false;
    }

    webpush.setVapidDetails(subject, publicKey, privateKey);
    isConfigured = true;
    return true;
}

export interface PushPayload {
    title: string;
    body: string;
    url?: string;
    tag?: string;
}

export async function sendPushToSubscriptions(
    subscriptions: Array<{ id: string; endpoint: string; p256dh: string; auth: string }>,
    payload: PushPayload
): Promise<{ sent: number; failed: number; removed: number }> {
    if (!ensureVapidConfigured()) {
        throw new Error("Faltan configurar las claves VAPID en las variables de entorno.");
    }

    if (subscriptions.length === 0) {
        return { sent: 0, failed: 0, removed: 0 };
    }

    const bodyString = JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url || "/",
        tag: payload.tag || "comunitarias-general",
    });

    const staleIds: string[] = [];
    let sent = 0;
    let failed = 0;

    await Promise.allSettled(
        subscriptions.map(async (sub) => {
            try {
                await webpush.sendNotification(
                    {
                        endpoint: sub.endpoint,
                        keys: {
                            p256dh: sub.p256dh,
                            auth: sub.auth,
                        },
                    },
                    bodyString,
                    {
                        urgency: "high",
                        TTL: 60 * 60 * 24, // 24 hours
                    }
                );
                sent++;
            } catch (err: unknown) {
                failed++;
                const statusCode =
                    typeof err === "object" && err !== null && "statusCode" in err
                        ? Number((err as { statusCode?: number }).statusCode)
                        : 0;
                // 404 or 410 means the device unsubscribed or expired -> clean it up
                if (statusCode === 404 || statusCode === 410) {
                    staleIds.push(sub.id);
                } else {
                    console.error("Web push send error:", statusCode, err);
                }
            }
        })
    );

    if (staleIds.length > 0) {
        await prisma.pushSubscription.deleteMany({
            where: { id: { in: staleIds } },
        });
    }

    return { sent, failed, removed: staleIds.length };
}
