"use client";

import { useTransition } from "react";
import { toggleStoreStatus } from "@/actions/admin/store-actions";

interface LocationStatusToggleProps {
    storeId: string;
    isActive: boolean;
}

export default function LocationStatusToggle({ storeId, isActive }: LocationStatusToggleProps) {
    const [isPending, startTransition] = useTransition();

    const handleToggle = () => {
        startTransition(async () => {
            const res = await toggleStoreStatus(storeId);
            if (!res.success && res.error) {
                alert(res.error);
            }
        });
    };

    return (
        <button
            type="button"
            role="switch"
            aria-checked={isActive}
            aria-label={isActive ? "Desactivar tienda" : "Activar tienda"}
            disabled={isPending}
            onClick={handleToggle}
            title={isActive ? "Click para desactivar la tienda" : "Click para activar la tienda"}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:opacity-50 ${
                isActive ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-700"
            }`}
        >
            <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    isActive ? "translate-x-5" : "translate-x-0.5"
                }`}
            />
        </button>
    );
}
