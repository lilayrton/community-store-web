"use client";

import { useState, useTransition } from "react";
import PageHeader from "@/components/admin/PageHeader";
import {
    sendPushCampaign,
    type PushAudience,
    type PushStats,
} from "@/actions/admin/push-actions";
import {
    Bell,
    Send,
    Users,
    Smartphone,
    Sparkles,
    CheckCircle2,
    AlertCircle,
    Loader2,
    Store,
    Clock,
} from "lucide-react";

const PRESETS = [
    {
        label: "¡Abrió la comunitaria!",
        title: "¡Abrió la comunitaria!",
        body: "Ya podés ingresar al catálogo y armar tu pedido. Tocá acá para entrar.",
        url: "/",
    },
    {
        label: "Últimas horas",
        title: "Últimas horas para pedir",
        body: "La comunitaria cierra pronto. Si te falta cargar o modificar tu pedido, entrá ahora.",
        url: "/",
    },
    {
        label: "Pedidos listos",
        title: "Pedidos listos para retirar",
        body: "Ya podés pasar a retirar tu pedido por tu sucursal. Tocá para ver el detalle.",
        url: "/orders",
    },
];

export default function NotificationsClient({ initialStats }: { initialStats: PushStats }) {
    const [isPending, startTransition] = useTransition();
    const [title, setTitle] = useState("¡Abrió la comunitaria!");
    const [body, setBody] = useState(
        "Ya podés ingresar al catálogo y armar tu pedido. Tocá acá para entrar."
    );
    const [url, setUrl] = useState("/");
    const [audience, setAudience] = useState<PushAudience>("self_test");
    const [resultMsg, setResultMsg] = useState<{
        type: "success" | "error";
        text: string;
    } | null>(null);

    const audienceOptions: Array<{
        id: PushAudience;
        label: string;
        desc: string;
        count: number;
    }> = [
        {
            id: "self_test",
            label: "Solo mi cuenta (Prueba)",
            desc: "Envía únicamente a tus dispositivos para probar antes de mandar a todos",
            count: initialStats.myDevices,
        },
        {
            id: "all",
            label: "Todos los clientes",
            desc: "Todos los dispositivos suscriptos de ambas sucursales",
            count: initialStats.totalDevices,
        },
        {
            id: "malabia",
            label: "Sucursal Malabia",
            desc: "Clientes asignados a Malabia",
            count: initialStats.malabiaDevices,
        },
        {
            id: "alsina",
            label: "Sucursal Alsina",
            desc: "Clientes asignados a Alsina",
            count: initialStats.alsinaDevices,
        },
        {
            id: "inactive_30",
            label: "Inactivos (+30 días)",
            desc: "Clientes que hace más de 30 días no hacen un pedido",
            count: initialStats.inactive30Devices,
        },
    ];

    const selectedAudience = audienceOptions.find((a) => a.id === audience) || audienceOptions[0];

    const handleSend = (e: React.FormEvent) => {
        e.preventDefault();
        setResultMsg(null);

        if (audience !== "self_test") {
            const ok = confirm(
                `¿Confirmás enviar esta notificación a "${selectedAudience.label}" (${selectedAudience.count} dispositivos)?`
            );
            if (!ok) return;
        }

        startTransition(async () => {
            const res = await sendPushCampaign({ title, body, url, audience });
            if (res.success) {
                setResultMsg({
                    type: "success",
                    text: `Notificación enviada a ${res.sent} ${
                        res.sent === 1 ? "dispositivo" : "dispositivos"
                    }${res.removed ? ` (${res.removed} vencidos limpiados)` : ""}.`,
                });
            } else {
                setResultMsg({
                    type: "error",
                    text: res.error || "No se pudo enviar la notificación.",
                });
            }
        });
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
            <PageHeader
                title="Notificaciones Push"
                subtitle="Enviá avisos directos al celular de tus clientes (Android y iPhone)"
            />

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 animate-fade-up">
                <div className="premium-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Dispositivos
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {initialStats.totalDevices}
                        </p>
                    </div>
                    <Smartphone className="w-5 h-5 text-indigo-500" />
                </div>
                <div className="premium-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Clientes Activos
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {initialStats.uniqueUsers}
                        </p>
                    </div>
                    <Users className="w-5 h-5 text-emerald-500" />
                </div>
                <div className="premium-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-violet-500">
                            Malabia / Alsina
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {initialStats.malabiaDevices} / {initialStats.alsinaDevices}
                        </p>
                    </div>
                    <Store className="w-5 h-5 text-violet-500" />
                </div>
                <div className="premium-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-amber-500">
                            Inactivos +30d
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {initialStats.inactive30Devices}
                        </p>
                    </div>
                    <Clock className="w-5 h-5 text-amber-500" />
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Composer Form */}
                <form
                    onSubmit={handleSend}
                    className="lg:col-span-2 premium-card rounded-2xl p-5 sm:p-6 space-y-5 animate-fade-up stagger-1"
                >
                    {/* Quick Presets */}
                    <div className="space-y-2">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                            Plantillas rápidas
                        </span>
                        <div className="flex flex-wrap gap-2">
                            {PRESETS.map((preset) => (
                                <button
                                    key={preset.label}
                                    type="button"
                                    onClick={() => {
                                        setTitle(preset.title);
                                        setBody(preset.body);
                                        setUrl(preset.url);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-zinc-200/80 bg-zinc-50 hover:bg-indigo-50 hover:border-indigo-300 text-zinc-700 hover:text-indigo-700 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-indigo-400/40 dark:hover:text-indigo-200 transition-all cursor-pointer"
                                >
                                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                                    {preset.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Audience Selector */}
                    <div className="space-y-2">
                        <label className="font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-400 block">
                            Destinatarios
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {audienceOptions.map((opt) => {
                                const active = audience === opt.id;
                                return (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => setAudience(opt.id)}
                                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                            active
                                                ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/30"
                                                : "border-zinc-200/80 bg-white/60 hover:border-zinc-300 dark:border-white/[0.08] dark:bg-white/[0.02] dark:hover:border-white/20"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-sm font-bold text-zinc-900 dark:text-white">
                                                {opt.label}
                                            </span>
                                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200">
                                                {opt.count}
                                            </span>
                                        </div>
                                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                                            {opt.desc}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Title & Message */}
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                                Título
                            </label>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                maxLength={80}
                                required
                                className="w-full px-4 py-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/80 dark:border-white/[0.08] dark:bg-white/[0.04] text-sm font-medium text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                                Mensaje
                            </label>
                            <textarea
                                rows={3}
                                value={body}
                                onChange={(e) => setBody(e.target.value)}
                                maxLength={220}
                                required
                                className="w-full px-4 py-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/80 dark:border-white/[0.08] dark:bg-white/[0.04] text-sm font-medium text-zinc-900 dark:text-white outline-none focus:border-indigo-500 resize-none"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                                Al tocar la notificación, abrir:
                            </label>
                            <select
                                value={url}
                                onChange={(e) => setUrl(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/80 dark:border-white/[0.08] dark:bg-white/[0.04] text-sm font-medium text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                            >
                                <option value="/">Inicio (Elegir sucursal)</option>
                                <option value="/store/alsina">Catálogo Alsina</option>
                                <option value="/store/malabia">Catálogo Malabia</option>
                                <option value="/orders">Mis Pedidos</option>
                            </select>
                        </div>
                    </div>

                    {resultMsg && (
                        <div
                            className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold border ${
                                resultMsg.type === "success"
                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/25"
                                    : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/25"
                            }`}
                        >
                            {resultMsg.type === "success" ? (
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                            ) : (
                                <AlertCircle className="w-4 h-4 shrink-0" />
                            )}
                            <span>{resultMsg.text}</span>
                        </div>
                    )}

                    <div className="pt-2 flex justify-end">
                        <button
                            type="submit"
                            disabled={isPending}
                            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-sm font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60"
                        >
                            {isPending ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Enviando...
                                </>
                            ) : (
                                <>
                                    <Send className="w-4 h-4" />
                                    Enviar notificación
                                </>
                            )}
                        </button>
                    </div>
                </form>

                {/* Live Phone Preview */}
                <div className="space-y-4 animate-fade-up stagger-2">
                    <div className="premium-card rounded-2xl p-5 space-y-4">
                        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-zinc-400">
                            <Bell className="w-3.5 h-3.5 text-amber-500" />
                            Vista previa en celular
                        </div>

                        <div className="rounded-2xl bg-zinc-950 p-4 text-white shadow-lg border border-white/10 space-y-2">
                            <div className="flex items-center justify-between text-[11px] text-zinc-400">
                                <div className="flex items-center gap-2">
                                    <img
                                        src="/icons/icon-192.png"
                                        alt="Comunitarias"
                                        className="w-4 h-4 rounded-sm"
                                    />
                                    <span className="font-semibold text-zinc-200">
                                        Comunitarias
                                    </span>
                                </div>
                                <span>ahora</span>
                            </div>
                            <p className="font-display font-bold text-sm text-white leading-snug">
                                {title || "Título de la notificación"}
                            </p>
                            <p className="text-xs text-zinc-300 leading-relaxed">
                                {body || "Mensaje que verá el cliente en su pantalla bloqueada."}
                            </p>
                        </div>

                        <div className="rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] p-3.5 text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5 leading-relaxed">
                            <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                                Cómo probarlo en tu celular:
                            </p>
                            <p>
                                1. Abrí la web publicada (HTTPS) en tu Android o iPhone e iniciá
                                sesión con tu cuenta.
                            </p>
                            <p>
                                2. Tocá <strong>&quot;Activar avisos&quot;</strong> (en iPhone primero agregala a
                                inicio).
                            </p>
                            <p>
                                3. Volvé acá, dejá elegido <strong>Solo mi cuenta (Prueba)</strong> y
                                tocá <strong>Enviar notificación</strong>.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
