"use client";

import { useState, useEffect, useMemo, useTransition } from "react";
import PageHeader from "@/components/admin/PageHeader";
import {
    getExtractionData,
    ExtractionResponse,
    ProviderExtractionGroup,
} from "@/actions/admin/extraction-actions";
import {
    Copy,
    Check,
    Download,
    MessageCircle,
    PackageCheck,
    Layers,
    ShoppingBag,
    Truck,
    Loader2,
    ChevronDown,
    ChevronRight,
    CheckSquare,
    Square,
} from "lucide-react";

interface ExtractionClientProps {
    initialData: ExtractionResponse;
}

const DOT_COLORS = [
    "bg-indigo-500",
    "bg-violet-500",
    "bg-sky-500",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-rose-500",
];

function buildExcelTSV(group: ProviderExtractionGroup): string {
    return group.items
        .map((item) => `${item.orderQuantity}\t${item.unitLabel}\t${item.name}`)
        .join("\n");
}

function buildWhatsAppText(group: ProviderExtractionGroup, cycleName: string | null): string {
    const header = `*Pedido ${group.provider}*${cycleName ? ` (${cycleName})` : ""}`;
    const lines = group.items.map(
        (item) => `• *${item.orderQuantity} ${item.unitLabel}* — ${item.name}`
    );
    return `${header}\n\n${lines.join("\n")}`;
}

function downloadCSV(filename: string, rows: string[][]) {
    const escape = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const csv = "\uFEFF" + rows.map((r) => r.map(escape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

export default function ExtractionClient({ initialData }: ExtractionClientProps) {
    const [data, setData] = useState<ExtractionResponse>(initialData);
    const [selectedCycleId, setSelectedCycleId] = useState<string>(
        initialData.selectedCycleId || ""
    );
    const [storeFilter, setStoreFilter] = useState<"all" | "alsina" | "malabia">("all");
    const [includeQuintero, setIncludeQuintero] = useState(true);
    const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
    const [sentProviders, setSentProviders] = useState<Set<string>>(new Set());
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    // Persist "sent to provider" checkmarks per cycle in localStorage
    useEffect(() => {
        if (!selectedCycleId) return;
        try {
            const raw = localStorage.getItem(`extraction_sent_${selectedCycleId}`);
            setSentProviders(raw ? new Set(JSON.parse(raw)) : new Set());
        } catch {
            setSentProviders(new Set());
        }
    }, [selectedCycleId]);

    const toggleSent = (provider: string) => {
        setSentProviders((prev) => {
            const next = new Set(prev);
            if (next.has(provider)) next.delete(provider);
            else next.add(provider);
            if (selectedCycleId) {
                localStorage.setItem(
                    `extraction_sent_${selectedCycleId}`,
                    JSON.stringify(Array.from(next))
                );
            }
            return next;
        });
    };

    const reload = (cycleId: string, store: "all" | "alsina" | "malabia") => {
        startTransition(async () => {
            const res = await getExtractionData(cycleId || undefined, store);
            setData(res);
        });
    };

    const handleCycleChange = (newCycleId: string) => {
        setSelectedCycleId(newCycleId);
        reload(newCycleId, storeFilter);
    };

    const handleStoreChange = (newStore: "all" | "alsina" | "malabia") => {
        setStoreFilter(newStore);
        reload(selectedCycleId, newStore);
    };

    const visibleGroups = useMemo(() => {
        if (includeQuintero) return data.groups;
        return data.groups.filter((g) => g.provider.toLowerCase() !== "quintero");
    }, [data.groups, includeQuintero]);

    const totalLines = useMemo(
        () => visibleGroups.reduce((sum, g) => sum + g.totalLines, 0),
        [visibleGroups]
    );

    const handleCopy = async (key: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(null), 2000);
        } catch {
            alert("No se pudo copiar al portapapeles.");
        }
    };

    const handleExportProviderCSV = (group: ProviderExtractionGroup) => {
        const rows = [
            ["Cantidad", "Tipo", "Producto", "Detalle Fraccion", "Alsina", "Malabia"],
            ...group.items.map((item) => [
                String(item.orderQuantity),
                item.unitLabel,
                item.name,
                item.isFraction ? `${item.rawQuantity} frac x${item.packageQuantity}` : "",
                String(item.isFraction ? item.byStore.alsina * item.packageQuantity : item.byStore.alsina),
                String(item.isFraction ? item.byStore.malabia * item.packageQuantity : item.byStore.malabia),
            ]),
        ];
        const safeProv = group.provider.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        downloadCSV(`extraccion-${safeProv}.csv`, rows);
    };

    const handleExportAllCSV = () => {
        const rows: string[][] = [
            ["Proveedor", "Cantidad", "Tipo", "Producto", "Detalle Fraccion", "Alsina", "Malabia"],
        ];
        for (const group of visibleGroups) {
            for (const item of group.items) {
                rows.push([
                    group.provider,
                    String(item.orderQuantity),
                    item.unitLabel,
                    item.name,
                    item.isFraction ? `${item.rawQuantity} frac x${item.packageQuantity}` : "",
                    String(item.isFraction ? item.byStore.alsina * item.packageQuantity : item.byStore.alsina),
                    String(item.isFraction ? item.byStore.malabia * item.packageQuantity : item.byStore.malabia),
                ]);
            }
        }
        downloadCSV(`extraccion-completa-${data.selectedCycleName || "ciclo"}.csv`, rows);
    };

    const toggleCollapse = (provider: string) => {
        setCollapsed((prev) => {
            const next = new Set(prev);
            if (next.has(provider)) next.delete(provider);
            else next.add(provider);
            return next;
        });
    };

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
            <PageHeader
                title="Extracción para Proveedores"
                subtitle="Consolidado automático de pedidos por proveedor (con multiplicación de fracciones a unidades)"
                actionLabel="Ver Pedidos"
                actionHref="/admin/orders"
            />

            {/* Filter & Controls Bar */}
            <div className="premium-card animate-fade-up rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                    {/* Cycle Selector */}
                    <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Ciclo
                        </span>
                        <select
                            value={selectedCycleId}
                            onChange={(e) => handleCycleChange(e.target.value)}
                            disabled={isPending}
                            className="rounded-xl border border-zinc-200/80 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                        >
                            {data.cycles.map((c) => (
                                <option key={c.id} value={c.id} className="text-zinc-900">
                                    {c.name} {c.status === "OPEN" ? "(Abierto)" : "(Cerrado)"}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Store Segmented Control */}
                    <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-100/70 p-1 dark:border-white/[0.07] dark:bg-white/[0.03]">
                        {(
                            [
                                { id: "all", label: "Todas" },
                                { id: "alsina", label: "Alsina" },
                                { id: "malabia", label: "Malabia" },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                disabled={isPending}
                                onClick={() => handleStoreChange(tab.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                    storeFilter === tab.id
                                        ? "bg-white text-zinc-900 shadow-xs dark:bg-indigo-500/20 dark:text-indigo-200"
                                        : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Quintero Toggle */}
                    <button
                        type="button"
                        onClick={() => setIncludeQuintero((prev) => !prev)}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                            includeQuintero
                                ? "border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                                : "border-zinc-200/80 bg-white text-zinc-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400"
                        }`}
                    >
                        {includeQuintero ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                        Incluir Quintero
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    {isPending && <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />}
                    <button
                        type="button"
                        onClick={handleExportAllCSV}
                        disabled={visibleGroups.length === 0}
                        className="inline-flex items-center gap-2 rounded-xl border border-zinc-200/80 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:border-indigo-500/40 hover:text-indigo-700 disabled:opacity-40 transition-colors dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200"
                    >
                        <Download className="w-3.5 h-3.5" />
                        Exportar Todo (CSV)
                    </button>
                </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-3 gap-3 md:gap-4">
                <div className="premium-card animate-fade-up stagger-1 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Proveedores
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {visibleGroups.length}
                        </p>
                    </div>
                    <Truck className="w-5 h-5 text-indigo-500 hidden sm:block" />
                </div>

                <div className="premium-card animate-fade-up stagger-2 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Productos Distintos
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {totalLines}
                        </p>
                    </div>
                    <Layers className="w-5 h-5 text-violet-500 hidden sm:block" />
                </div>

                <div className="premium-card animate-fade-up stagger-3 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                            Pedidos Incluidos
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                            {data.totalOrdersCount}
                        </p>
                    </div>
                    <ShoppingBag className="w-5 h-5 text-emerald-500 hidden sm:block" />
                </div>
            </div>

            {/* Provider Extraction Cards */}
            {visibleGroups.length === 0 ? (
                <div className="premium-card rounded-2xl p-12 text-center">
                    <PackageCheck className="w-10 h-10 text-zinc-400 mx-auto mb-3 opacity-60" />
                    <p className="font-display text-base font-bold text-zinc-800 dark:text-zinc-200">
                        No hay productos para extraer en este filtro
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        Cuando ingresen pedidos en este ciclo van a aparecer consolidados acá por proveedor.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {visibleGroups.map((group, idx) => {
                        const isCollapsed = collapsed.has(group.provider);
                        const isSent = sentProviders.has(group.provider);
                        const dotColor = DOT_COLORS[idx % DOT_COLORS.length];
                        const excelKey = `excel-${group.provider}`;
                        const waKey = `wa-${group.provider}`;

                        return (
                            <div
                                key={group.provider}
                                className={`rounded-2xl border bg-white/85 backdrop-blur-xl shadow-sm overflow-hidden transition-opacity dark:bg-[#0f111a]/80 ${
                                    isSent
                                        ? "border-emerald-500/30 opacity-80"
                                        : "border-zinc-200/80 dark:border-white/[0.07]"
                                }`}
                            >
                                {/* Provider Header */}
                                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/80 dark:bg-white/[0.025]">
                                    <button
                                        type="button"
                                        onClick={() => toggleCollapse(group.provider)}
                                        className="flex items-center gap-2.5 text-left min-w-0"
                                    >
                                        <span className="text-zinc-400">
                                            {isCollapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
                                        </span>
                                        <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotColor}`} />
                                        <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white truncate">
                                            {group.provider}
                                        </h2>
                                        <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                                            {group.totalLines} {group.totalLines === 1 ? "ítem" : "ítems"}
                                        </span>
                                    </button>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => toggleSent(group.provider)}
                                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                                                isSent
                                                    ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                                    : "border-zinc-200/80 bg-white text-zinc-500 hover:text-zinc-800 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400"
                                            }`}
                                        >
                                            <Check className="w-3.5 h-3.5" />
                                            {isSent ? "Pedido enviado" : "Marcar enviado"}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleCopy(excelKey, buildExcelTSV(group))}
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-all active:scale-[0.98]"
                                        >
                                            {copiedKey === excelKey ? (
                                                <>
                                                    <Check className="w-3.5 h-3.5" />
                                                    ¡Copiado!
                                                </>
                                            ) : (
                                                <>
                                                    <Copy className="w-3.5 h-3.5" />
                                                    Copiar Excel
                                                </>
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleCopy(waKey, buildWhatsAppText(group, data.selectedCycleName))
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition-colors"
                                        >
                                            {copiedKey === waKey ? (
                                                <>
                                                    <Check className="w-3.5 h-3.5" />
                                                    ¡Copiado!
                                                </>
                                            ) : (
                                                <>
                                                    <MessageCircle className="w-3.5 h-3.5" />
                                                    WhatsApp
                                                </>
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleExportProviderCSV(group)}
                                            title="Descargar CSV de este proveedor"
                                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-600 hover:text-indigo-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-300"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            CSV
                                        </button>
                                    </div>
                                </div>

                                {/* Consolidated Items Table */}
                                {!isCollapsed && (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-sm whitespace-nowrap">
                                            <thead>
                                                <tr className="border-b border-zinc-200/60 dark:border-white/[0.05] bg-zinc-50/50 dark:bg-white/[0.015] font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                                                    <th className="px-5 py-2.5 font-semibold w-28 text-right">Cant.</th>
                                                    <th className="px-5 py-2.5 font-semibold w-24">Tipo</th>
                                                    <th className="px-5 py-2.5 font-semibold">Producto</th>
                                                    <th className="px-5 py-2.5 font-semibold text-right">Desglose</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-zinc-100/90 dark:divide-white/[0.05]">
                                                {group.items.map((item) => {
                                                    const alsinaFinal = item.isFraction
                                                        ? item.byStore.alsina * item.packageQuantity
                                                        : item.byStore.alsina;
                                                    const malabiaFinal = item.isFraction
                                                        ? item.byStore.malabia * item.packageQuantity
                                                        : item.byStore.malabia;

                                                    return (
                                                        <tr
                                                            key={item.productId}
                                                            className="transition-colors hover:bg-indigo-50/40 dark:hover:bg-indigo-500/[0.05]"
                                                        >
                                                            <td className="px-5 py-3 text-right font-mono tabular-nums text-base font-bold text-indigo-600 dark:text-indigo-400">
                                                                {item.orderQuantity}
                                                            </td>
                                                            <td className="px-5 py-3">
                                                                <span className="inline-flex items-center rounded-md bg-zinc-100 dark:bg-white/[0.06] px-2 py-0.5 font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                                                                    {item.unitLabel}
                                                                </span>
                                                            </td>
                                                            <td className="px-5 py-3 font-semibold text-zinc-900 dark:text-zinc-100">
                                                                {item.name}
                                                                {item.isFraction && (
                                                                    <span className="ml-2 inline-flex items-center rounded-full bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                                                        {item.rawQuantity} frac × {item.packageQuantity}
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="px-5 py-3 text-right font-mono text-xs text-zinc-400">
                                                                {storeFilter === "all" && (
                                                                    <span>
                                                                        Alsina: <strong className="text-zinc-600 dark:text-zinc-300">{alsinaFinal}</strong>
                                                                        {" · "}
                                                                        Malabia: <strong className="text-zinc-600 dark:text-zinc-300">{malabiaFinal}</strong>
                                                                    </span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
