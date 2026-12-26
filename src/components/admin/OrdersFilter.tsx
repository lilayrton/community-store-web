"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Store, Clock, Calendar, History, Layers } from "lucide-react";

export default function OrdersFilter() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const currentCycle = searchParams.get("cycle") || "current";
    const currentStore = searchParams.get("store") || "all";

    const updateFilter = (key: "cycle" | "store", value: string) => {
        const params = new URLSearchParams(searchParams);

        if (value === "all") {
            params.delete(key);
            if (key === "cycle") {
                params.set("cycle", "all");
            }
        } else {
            params.set(key, value);
        }

        router.push(`/admin/orders?${params.toString()}`);
    };

    return (
        <div className="premium-card animate-fade-up rounded-2xl p-4 mb-6">
            <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between">
                {/* Cycle Selector */}
                <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-[10px] font-semibold text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        Ciclo
                    </span>
                    <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-100/70 p-1 dark:border-white/[0.07] dark:bg-white/[0.03]">
                        <FilterOption
                            label="Actual"
                            active={currentCycle === "current"}
                            onClick={() => updateFilter("cycle", "current")}
                            icon={<Calendar className="w-3.5 h-3.5" />}
                        />
                        <FilterOption
                            label="Pasada"
                            active={currentCycle === "past"}
                            onClick={() => updateFilter("cycle", "past")}
                            icon={<History className="w-3.5 h-3.5" />}
                        />
                        <FilterOption
                            label="Historial"
                            active={currentCycle === "all"}
                            onClick={() => updateFilter("cycle", "all")}
                            icon={<Layers className="w-3.5 h-3.5" />}
                        />
                    </div>
                </div>

                {/* Store Selector */}
                <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-[10px] font-semibold text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5" />
                        Sucursal
                    </span>
                    <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-100/70 p-1 dark:border-white/[0.07] dark:bg-white/[0.03]">
                        <FilterOption
                            label="Todas"
                            active={!searchParams.get("store") || searchParams.get("store") === "all"}
                            onClick={() => updateFilter("store", "all")}
                        />
                        <FilterOption
                            label="Alsina"
                            active={currentStore === "alsina"}
                            onClick={() => updateFilter("store", "alsina")}
                        />
                        <FilterOption
                            label="Malabia"
                            active={currentStore === "malabia"}
                            onClick={() => updateFilter("store", "malabia")}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}

function FilterOption({
    active,
    onClick,
    label,
    icon,
}: {
    active: boolean;
    onClick: () => void;
    label: string;
    icon?: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                active
                    ? "bg-white text-zinc-900 shadow-xs dark:bg-indigo-500/20 dark:text-indigo-200"
                    : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            }`}
        >
            {icon}
            {label}
        </button>
    );
}
