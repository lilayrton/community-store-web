"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
    openCycle,
    closeCycle,
    reopenCycle,
    getCatalogReadySummary,
} from "@/actions/admin/cycle-actions";
import {
    Calendar,
    Play,
    Square,
    Loader2,
    AlertCircle,
    RotateCcw,
    Sparkles,
    PackageCheck,
    ArrowRight,
    X,
} from "lucide-react";
import { useRouter } from "next/navigation";

interface CycleManagerProps {
    activeCycle: any;
    latestClosedCycle?: any;
}

export default function CycleManager({ activeCycle, latestClosedCycle }: CycleManagerProps) {
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [isOpenModal, setIsOpenModal] = useState(false);
    const [loadingSummary, setLoadingSummary] = useState(false);
    const [catalogSummary, setCatalogSummary] = useState<{
        activeProductsCount: number;
        lastUpdatedAt: string | null;
    } | null>(null);
    const [newCycleName, setNewCycleName] = useState("");
    const router = useRouter();

    const handleStartNewCycleFlow = async () => {
        setError(null);
        setIsOpenModal(true);
        setLoadingSummary(true);
        try {
            const summary = await getCatalogReadySummary();
            setCatalogSummary(summary);
        } finally {
            setLoadingSummary(false);
        }
    };

    const handleOpen = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newCycleName.trim()) return;

        setError(null);
        startTransition(async () => {
            const result = await openCycle(newCycleName.trim());
            if (result.success) {
                setIsOpenModal(false);
                setNewCycleName("");
                router.refresh();
            } else {
                setError(result.error || "Error al abrir");
            }
        });
    };

    const handleClose = async () => {
        if (!activeCycle) return;
        if (
            !confirm(
                `¿Estás seguro de cerrar la comunitaria "${activeCycle.name}"? Los clientes ya no podrán hacer pedidos y se guardará el snapshot histórico del ciclo.`
            )
        )
            return;

        setError(null);
        startTransition(async () => {
            const result = await closeCycle(activeCycle.id);
            if (result.success) {
                router.refresh();
            } else {
                setError(result.error || "Error al cerrar");
            }
        });
    };

    const handleReopen = async () => {
        if (!latestClosedCycle) return;
        if (!confirm(`¿Estás seguro de reabrir la comunitaria "${latestClosedCycle.name}"?`)) return;

        setError(null);
        startTransition(async () => {
            const result = await reopenCycle(latestClosedCycle.id);
            if (result.success) {
                router.refresh();
            } else {
                setError(result.error || "Error al reabrir");
            }
        });
    };

    return (
        <>
            <div className="premium-card animate-fade-up rounded-2xl p-6 mb-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 ring-1 ring-inset ring-indigo-500/20 dark:bg-indigo-500/15 dark:text-indigo-400">
                            <Calendar className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
                                    Estado de la Comunitaria
                                </h2>
                                {activeCycle ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-500/25 dark:text-emerald-400">
                                        <span className="relative flex h-2 w-2">
                                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                                            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                                        </span>
                                        Abierta · {activeCycle.name}
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-500/25 dark:text-red-400">
                                        <span className="h-2 w-2 rounded-full bg-red-500" />
                                        Cerrada
                                    </span>
                                )}
                            </div>
                            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                                {activeCycle ? (
                                    <>
                                        Iniciada el{" "}
                                        <span className="font-mono text-xs text-zinc-700 dark:text-zinc-300">
                                            {new Date(activeCycle.startDate).toLocaleDateString("es-AR")}
                                        </span>{" "}
                                        a las{" "}
                                        <span className="font-mono text-xs text-zinc-700 dark:text-zinc-300">
                                            {new Date(activeCycle.startDate).toLocaleTimeString("es-AR", {
                                                hour: "2-digit",
                                                minute: "2-digit",
                                            })}
                                        </span>
                                    </>
                                ) : (
                                    "No hay ninguna comunitaria activa. Armá tu catálogo y abrí un nuevo ciclo cuando estés listo."
                                )}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {activeCycle ? (
                            <button
                                onClick={handleClose}
                                disabled={isPending}
                                className="inline-flex items-center gap-2 rounded-xl border border-red-200/80 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 transition-all duration-200 hover:-translate-y-0.5 hover:bg-red-100 active:scale-[0.98] disabled:opacity-50 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
                            >
                                {isPending ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Square className="w-3.5 h-3.5" fill="currentColor" />
                                )}
                                Cerrar Comunitaria
                            </button>
                        ) : (
                            <>
                                {latestClosedCycle && (
                                    <button
                                        onClick={handleReopen}
                                        disabled={isPending}
                                        className="inline-flex items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber-100 active:scale-[0.98] disabled:opacity-50 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400 dark:hover:bg-amber-500/20"
                                        title={`Reabrir ${latestClosedCycle.name}`}
                                    >
                                        <RotateCcw className="w-4 h-4" />
                                        Reabrir Última
                                    </button>
                                )}
                                <button
                                    onClick={handleStartNewCycleFlow}
                                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-500 hover:to-violet-500 active:scale-[0.98]"
                                >
                                    <Play className="w-3.5 h-3.5" fill="currentColor" />
                                    Nueva Comunitaria
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {error && (
                    <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200/70 bg-red-50 p-3 text-sm text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </div>
                )}
            </div>

            {/* Guided Open-Cycle Confirmation Modal */}
            {isOpenModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                    <div className="animate-fade-up w-full max-w-lg rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#11131d]">
                        <div className="flex items-start justify-between gap-4 border-b border-zinc-200/70 pb-4 dark:border-white/[0.06]">
                            <div>
                                <h3 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                                    Abrir Nueva Comunitaria
                                </h3>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                                    Verificá el catálogo antes de habilitar los pedidos
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsOpenModal(false)}
                                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.06] dark:hover:text-white"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="mt-5 space-y-5">
                            {/* Step 1: Current Catalog Verification */}
                            <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/70 p-4 dark:border-indigo-500/20 dark:bg-indigo-500/10">
                                <div className="flex items-start gap-3">
                                    <PackageCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-semibold">
                                            Catálogo cargado actualmente
                                        </p>
                                        {loadingSummary ? (
                                            <p className="text-sm text-zinc-500 mt-1 flex items-center gap-2">
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                Revisando productos activos...
                                            </p>
                                        ) : catalogSummary && catalogSummary.activeProductsCount > 0 ? (
                                            <>
                                                <p className="text-sm font-bold text-zinc-900 dark:text-white mt-1">
                                                    {catalogSummary.activeProductsCount.toLocaleString("es-AR")} productos activos
                                                </p>
                                                {catalogSummary.lastUpdatedAt && (
                                                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                                                        Última modificación:{" "}
                                                        <span className="font-mono">
                                                            {new Date(catalogSummary.lastUpdatedAt).toLocaleDateString("es-AR")}{" "}
                                                            {new Date(catalogSummary.lastUpdatedAt).toLocaleTimeString("es-AR", {
                                                                hour: "2-digit",
                                                                minute: "2-digit",
                                                            })}
                                                        </span>
                                                    </p>
                                                )}
                                            </>
                                        ) : (
                                            <p className="text-sm font-semibold text-amber-700 dark:text-amber-300 mt-1">
                                                No hay productos activos en el catálogo. Tenés que armarlo primero.
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <Link
                                    href="/admin/products/setup"
                                    onClick={() => setIsOpenModal(false)}
                                    className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-indigo-700 shadow-xs ring-1 ring-inset ring-indigo-200 transition-colors hover:bg-indigo-50 dark:bg-indigo-500/20 dark:text-indigo-200 dark:ring-indigo-400/30 dark:hover:bg-indigo-500/30"
                                >
                                    <Sparkles className="w-3.5 h-3.5" />
                                    Ir al Editor de Catálogo primero (recomendado)
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>

                            {/* Step 2: Open with current catalog */}
                            <form onSubmit={handleOpen} className="space-y-3 border-t border-zinc-200/70 pt-4 dark:border-white/[0.06]">
                                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                                    ¿Ya revisaste el catálogo? Poné un nombre y abrí la comunitaria:
                                </label>
                                <input
                                    type="text"
                                    value={newCycleName}
                                    onChange={(e) => setNewCycleName(e.target.value)}
                                    placeholder="Ej: Comunitaria Enero #1"
                                    className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                                    disabled={isPending || (catalogSummary?.activeProductsCount ?? 0) === 0}
                                />

                                <div className="flex items-center justify-end gap-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => setIsOpenModal(false)}
                                        disabled={isPending}
                                        className="rounded-xl px-4 py-2 text-sm font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={
                                            isPending ||
                                            !newCycleName.trim() ||
                                            loadingSummary ||
                                            (catalogSummary?.activeProductsCount ?? 0) === 0
                                        }
                                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-violet-500 disabled:opacity-40"
                                    >
                                        {isPending ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            <Play className="w-3.5 h-3.5" fill="currentColor" />
                                        )}
                                        Abrir con catálogo actual
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
