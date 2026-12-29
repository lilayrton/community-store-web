"use client";

import { useState, useTransition, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ChevronDown, Loader2, Check } from "lucide-react";
import { updateOrderStatus } from "@/actions/admin/order-actions";

const STATUS_OPTIONS = [
    {
        value: "PENDING",
        label: "Pendiente",
        pill: "bg-amber-500/12 text-amber-700 ring-amber-500/25 dark:text-amber-300 dark:ring-amber-400/30",
        dot: "bg-amber-500",
    },
    {
        value: "PREPARING",
        label: "Preparando",
        pill: "bg-sky-500/12 text-sky-700 ring-sky-500/25 dark:text-sky-300 dark:ring-sky-400/30",
        dot: "bg-sky-500",
    },
    {
        value: "READY",
        label: "Listo",
        pill: "bg-indigo-500/12 text-indigo-700 ring-indigo-500/25 dark:text-indigo-300 dark:ring-indigo-400/30",
        dot: "bg-indigo-500",
    },
    {
        value: "COMPLETED",
        label: "Entregado",
        pill: "bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300 dark:ring-emerald-400/30",
        dot: "bg-emerald-500",
    },
    {
        value: "CANCELLED",
        label: "Cancelado",
        pill: "bg-rose-500/12 text-rose-700 ring-rose-500/25 dark:text-rose-300 dark:ring-rose-400/30",
        dot: "bg-rose-500",
    },
] as const;

interface OrderStatusSelectProps {
    orderId: string;
    initialStatus: string;
}

export default function OrderStatusSelect({ orderId, initialStatus }: OrderStatusSelectProps) {
    const router = useRouter();
    const [status, setStatus] = useState(initialStatus);
    const [open, setOpen] = useState(false);
    const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean } | null>(
        null
    );
    const [isPending, startTransition] = useTransition();
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const current = STATUS_OPTIONS.find((opt) => opt.value === status) || STATUS_OPTIONS[0];

    const updatePos = useCallback(() => {
        if (!triggerRef.current) return;
        const rect = triggerRef.current.getBoundingClientRect();
        const openUp = window.innerHeight - rect.bottom < 220 && rect.top > 220;
        setCoords({
            top: openUp ? rect.top - 6 : rect.bottom + 6,
            left: Math.min(rect.left, window.innerWidth - 180),
            openUp,
        });
    }, []);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
            setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        window.addEventListener("scroll", updatePos, true);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
            window.removeEventListener("scroll", updatePos, true);
        };
    }, [open, updatePos]);

    const handleChange = (nextStatus: string) => {
        setOpen(false);
        if (nextStatus === status) return;
        const previous = status;
        setStatus(nextStatus);

        startTransition(async () => {
            const res = await updateOrderStatus(orderId, nextStatus);
            if (!res.success) {
                setStatus(previous);
                alert(res.error || "No se pudo cambiar el estado.");
            } else {
                router.refresh();
            }
        });
    };

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                disabled={isPending}
                onClick={() => {
                    if (!open) updatePos();
                    setOpen((prev) => !prev);
                }}
                aria-label="Cambiar estado del pedido"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset outline-none transition-all hover:brightness-95 dark:hover:brightness-110 disabled:opacity-60 touch-manipulation ${current.pill}`}
            >
                <span className={`h-1.5 w-1.5 rounded-full ${current.dot}`} />
                <span>{current.label}</span>
                {isPending ? (
                    <Loader2 className="h-3 w-3 animate-spin opacity-70" />
                ) : (
                    <ChevronDown
                        className={`h-3 w-3 opacity-70 transition-transform ${
                            open ? "rotate-180" : ""
                        }`}
                    />
                )}
            </button>

            {open &&
                coords &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        ref={menuRef}
                        style={{
                            position: "fixed",
                            top: coords.top,
                            left: coords.left,
                            transform: coords.openUp ? "translateY(-100%)" : undefined,
                        }}
                        className="z-[130] w-44 rounded-2xl border border-zinc-200/90 dark:border-white/[0.12] bg-white/95 dark:bg-[#131624]/95 backdrop-blur-xl shadow-2xl shadow-zinc-950/20 dark:shadow-black/60 p-1.5 animate-in fade-in zoom-in-95 duration-100"
                    >
                        {STATUS_OPTIONS.map((opt) => {
                            const isSelected = opt.value === status;
                            return (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => handleChange(opt.value)}
                                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                                        isSelected
                                            ? "bg-indigo-500/12 dark:bg-indigo-500/20 text-zinc-900 dark:text-white"
                                            : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100/80 dark:hover:bg-white/[0.06]"
                                    }`}
                                >
                                    <span className="flex items-center gap-2">
                                        <span className={`h-2 w-2 rounded-full ${opt.dot}`} />
                                        {opt.label}
                                    </span>
                                    {isSelected && (
                                        <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                    )}
                                </button>
                            );
                        })}
                    </div>,
                    document.body
                )}
        </>
    );
}
