"use client";

import { useEffect, useState, useCallback } from "react";
import {
    Bell,
    BellRing,
    BellOff,
    Download,
    Share,
    PlusSquare,
    CheckCircle2,
    Loader2,
    Smartphone,
    X,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const buffer = new ArrayBuffer(rawData.length);
    const outputArray = new Uint8Array(buffer);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

export function PwaInstallBanner({ mode = "home" }: { mode?: "home" | "profile" }) {
    const [mounted, setMounted] = useState(false);
    const [isMobileDevice, setIsMobileDevice] = useState(false);
    const [isIOS, setIsIOS] = useState(false);
    const [isStandalone, setIsStandalone] = useState(false);
    const [pushSupported, setPushSupported] = useState(false);
    const [permission, setPermission] = useState<NotificationPermission>("default");
    const [isSubscribed, setIsSubscribed] = useState(false);
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [dismissedIosHint, setDismissedIosHint] = useState(false);

    useEffect(() => {
        setMounted(true);

        const ua = window.navigator.userAgent || "";
        const iosDetected =
            /iphone|ipad|ipod/i.test(ua) ||
            (window.navigator.maxTouchPoints > 1 && /macintosh/i.test(ua));
        const mobileDetected =
            iosDetected || /android|webos|blackberry|iemobile|opera mini|mobile/i.test(ua);
        const standaloneDetected =
            window.matchMedia("(display-mode: standalone)").matches ||
            Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);

        setIsMobileDevice(mobileDetected);
        setIsIOS(iosDetected);
        setIsStandalone(standaloneDetected);

        if (!mobileDetected) {
            return;
        }

        const supportsPush =
            "serviceWorker" in navigator &&
            "PushManager" in window &&
            "Notification" in window;
        setPushSupported(supportsPush);

        if ("Notification" in window) {
            setPermission(Notification.permission);
        }

        // Register Service Worker
        if ("serviceWorker" in navigator) {
            navigator.serviceWorker
                .register("/sw.js")
                .then(async (reg) => {
                    if (supportsPush) {
                        const existingSub = await reg.pushManager.getSubscription();
                        setIsSubscribed(Boolean(existingSub));
                    }
                })
                .catch((err) => {
                    console.error("SW registration error:", err);
                });
        }

        const handleBeforeInstall = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e as BeforeInstallPromptEvent);
        };

        const handleAppInstalled = () => {
            setDeferredPrompt(null);
            setIsStandalone(true);
        };

        window.addEventListener("beforeinstallprompt", handleBeforeInstall);
        window.addEventListener("appinstalled", handleAppInstalled);

        return () => {
            window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
            window.removeEventListener("appinstalled", handleAppInstalled);
        };
    }, []);

    const handleInstallClick = useCallback(async () => {
        if (!deferredPrompt) return;
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
            setDeferredPrompt(null);
        }
    }, [deferredPrompt]);

    const handleEnablePush = useCallback(async () => {
        setFeedback(null);
        const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (!vapidKey) {
            setFeedback("Falta configurar la clave pública de notificaciones.");
            return;
        }

        setBusy(true);
        try {
            const perm = await Notification.requestPermission();
            setPermission(perm);

            if (perm !== "granted") {
                setFeedback("No se otorgó el permiso para recibir notificaciones.");
                return;
            }

            const registration = await navigator.serviceWorker.ready;
            let subscription = await registration.pushManager.getSubscription();

            if (!subscription) {
                subscription = await registration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(vapidKey),
                });
            }

            const res = await fetch("/api/push/subscribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(subscription.toJSON()),
            });

            if (!res.ok) {
                throw new Error("No se pudo registrar el dispositivo.");
            }

            setIsSubscribed(true);
            setFeedback("¡Avisos activados en este dispositivo!");
        } catch (err) {
            console.error("Push subscribe error:", err);
            setFeedback("No se pudieron activar las notificaciones. Probá de nuevo.");
        } finally {
            setBusy(false);
        }
    }, []);

    const handleDisablePush = useCallback(async () => {
        setBusy(true);
        setFeedback(null);
        try {
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();
            if (subscription) {
                await fetch("/api/push/subscribe", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ endpoint: subscription.endpoint }),
                });
                await subscription.unsubscribe();
            }
            setIsSubscribed(false);
            setFeedback("Avisos desactivados en este dispositivo.");
        } catch (err) {
            console.error("Push unsubscribe error:", err);
        } finally {
            setBusy(false);
        }
    }, []);

    // Profile mode: compact notification management card (tucked away in Mi Información)
    if (mode === "profile") {
        if (!mounted || !isMobileDevice) return null;

        if (isIOS && !isStandalone) {
            return (
                <div className="mt-6 rounded-3xl bg-white border border-zinc-200 shadow-sm p-6 md:p-8">
                    <div className="flex items-start gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center shrink-0">
                            <Smartphone className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                            <h3 className="text-lg font-black text-slate-900">
                                Notificaciones en iPhone
                            </h3>
                            <p className="text-sm text-zinc-600 leading-relaxed">
                                Para recibir avisos, tocá <strong>Compartir</strong>{" "}
                                <Share className="w-3.5 h-3.5 inline text-blue-600" /> y elegí{" "}
                                <strong>Agregar a inicio</strong>{" "}
                                <PlusSquare className="w-3.5 h-3.5 inline text-slate-700" />.
                            </p>
                        </div>
                    </div>
                </div>
            );
        }

        if (!pushSupported) return null;

        return (
            <div className="mt-6 rounded-3xl bg-white border border-zinc-200 shadow-sm p-6 md:p-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                        <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                isSubscribed
                                    ? "bg-emerald-50 text-emerald-600 border border-emerald-200"
                                    : "bg-slate-950 text-amber-400"
                            }`}
                        >
                            {isSubscribed ? (
                                <CheckCircle2 className="w-5 h-5" />
                            ) : (
                                <Bell className="w-5 h-5" />
                            )}
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-slate-900">
                                Avisos de comunitarias
                            </h3>
                            <p className="text-sm text-zinc-600 mt-0.5">
                                {isSubscribed
                                    ? "Activados en este dispositivo. Te avisamos cuando abre cada comunitaria."
                                    : permission === "denied"
                                      ? "Bloqueados en el navegador. Habilitalos desde el candado de la barra de direcciones."
                                      : "Desactivados en este dispositivo."}
                            </p>
                            {feedback && (
                                <p className="text-xs font-semibold text-indigo-600 mt-1.5">
                                    {feedback}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="shrink-0">
                        {isSubscribed ? (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={handleDisablePush}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                                <BellOff className="w-4 h-4" />
                                Desactivar avisos
                            </button>
                        ) : (
                            permission !== "denied" && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={handleEnablePush}
                                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-50"
                                >
                                    {busy ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            Activando...
                                        </>
                                    ) : (
                                        <>
                                            <Bell className="w-4 h-4 text-amber-400" />
                                            Activar avisos
                                        </>
                                    )}
                                </button>
                            )
                        )}
                    </div>
                </div>
            </div>
        );
    }

    if (!mounted || !isMobileDevice) return null;

    // Case 1: iPhone / iPad opened in Safari (not yet added to Home Screen)
    if (isIOS && !isStandalone) {
        if (dismissedIosHint) return null;
        return (
            <div className="animate-fade-up rounded-2xl bg-white/90 backdrop-blur-md border border-slate-200/85 shadow-sm p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center shrink-0">
                            <Smartphone className="w-5 h-5" />
                        </div>
                        <div className="space-y-1.5">
                            <p className="font-display font-bold text-slate-900 text-sm sm:text-base">
                                Instalá la app en tu iPhone para recibir avisos
                            </p>
                            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                                    1. Tocá Compartir <Share className="w-3.5 h-3.5 inline text-blue-600" />
                                </span>{" "}
                                abajo y elegí{" "}
                                <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                                    2. Agregar a inicio <PlusSquare className="w-3.5 h-3.5 inline text-slate-700" />
                                </span>
                                . Después abrila desde tu pantalla de inicio para activar las notificaciones.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setDismissedIosHint(true)}
                        className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                        aria-label="Cerrar"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </div>
        );
    }

    // Nothing actionable to show if push isn't supported and no install prompt
    if (!pushSupported && !deferredPrompt) return null;

    // Case 2: Already subscribed on Home -> hide completely (managed in /profile)
    if (isSubscribed && !deferredPrompt) {
        return null;
    }

    // Case 3: Android / Chrome / iOS Standalone -> Install + Enable Push CTA
    return (
        <div className="animate-fade-up rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/85 shadow-sm p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center shrink-0 shadow-xs">
                        {isSubscribed ? (
                            <BellRing className="w-5 h-5" />
                        ) : (
                            <Bell className="w-5 h-5" />
                        )}
                    </div>
                    <div>
                        <p className="font-display font-bold text-slate-900 text-sm sm:text-base">
                            {deferredPrompt && !isSubscribed
                                ? "Instalá la app y enterate al instante"
                                : !isSubscribed
                                  ? "Activá los avisos de comunitarias"
                                  : "Instalá Comunitarias en tu celular"}
                        </p>
                        <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                            {permission === "denied"
                                ? "Bloqueaste las notificaciones en tu navegador. Habilitalas desde el candado de la barra de direcciones."
                                : "Te avisamos apenas abra cada comunitaria, sin descargar nada raro."}
                        </p>
                        {feedback && (
                            <p className="text-xs font-semibold text-indigo-600 mt-1.5">
                                {feedback}
                            </p>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {deferredPrompt && (
                        <button
                            type="button"
                            onClick={handleInstallClick}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer"
                        >
                            <Download className="w-4 h-4 text-slate-700" />
                            Instalar app
                        </button>
                    )}

                    {pushSupported && !isSubscribed && permission !== "denied" && (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={handleEnablePush}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60"
                        >
                            {busy ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Activando...
                                </>
                            ) : (
                                <>
                                    <Bell className="w-4 h-4 text-amber-400" />
                                    Activar avisos
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
