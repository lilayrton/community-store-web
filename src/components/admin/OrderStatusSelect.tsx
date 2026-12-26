"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Loader2 } from "lucide-react";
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
    const [isPending, startTransition] = useTransition();

    const current = STATUS_OPTIONS.find((opt) => opt.value === status) || STATUS_OPTIONS[0];

    const handleChange = (nextStatus: string) => {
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
        <div className="relative inline-flex items-center">
            <span
                className={`pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full ${current.dot}`}
            />
            <select
                value={status}
                disabled={isPending}
                onChange={(e) => handleChange(e.target.value)}
                aria-label="Cambiar estado del pedido"
                className={`appearance-none cursor-pointer rounded-full pl-5 pr-7 py-1 text-xs font-semibold ring-1 ring-inset outline-none transition-all disabled:opacity-60 ${current.pill}`}
            >
                {STATUS_OPTIONS.map((opt) => (
                    <option
                        key={opt.value}
                        value={opt.value}
                        className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                        {opt.label}
                    </option>
                ))}
            </select>
            <span className="pointer-events-none absolute right-2 text-current opacity-70">
                {isPending ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                    <ChevronDown className="h-3 w-3" />
                )}
            </span>
        </div>
    );
}
