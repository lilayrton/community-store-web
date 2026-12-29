"use client";

import { useState, useEffect, useMemo, useTransition } from "react";
import { createPortal } from "react-dom";
import PageHeader from "@/components/admin/PageHeader";
import PremiumSelect from "@/components/admin/PremiumSelect";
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
    ListFilter,
    X,
    Search,
    Sparkles,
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

function buildWhatsAppText(
    group: ProviderExtractionGroup,
    cycleName: string | null,
    partialCount: number | null
): string {
    const suffix = partialCount
        ? ` — EXTRA (${partialCount} ${partialCount === 1 ? "pedido" : "pedidos"})`
        : cycleName
        ? ` (${cycleName})`
        : "";
    const header = `*Pedido ${group.provider}*${suffix}`;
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

function formatOrderTime(iso: string) {
    const d = new Date(iso);
    const date = d.toLocaleDateString("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        day: "2-digit",
        month: "2-digit",
    });
    const time = d.toLocaleTimeString("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        hour: "2-digit",
        minute: "2-digit",
    });
    return `${date} · ${time}`;
}

export default function ExtractionClient({ initialData }: ExtractionClientProps) {
    const [data, setData] = useState<ExtractionResponse>(initialData);
    const [selectedCycleId, setSelectedCycleId] = useState<string>(
        initialData.selectedCycleId || ""
    );
    const [storeFilter, setStoreFilter] = useState<"all" | "alsina" | "malabia">("all");
    const [selectedOrderIds, setSelectedOrderIds] = useState<string[] | null>(
        initialData.selectedOrderIds || null
    );
    const [includeQuintero, setIncludeQuintero] = useState(true);
    const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
    const [sentProviders, setSentProviders] = useState<Set<string>>(new Set());
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    // Order Picker Modal state
    const [isPickerOpen, setIsPickerOpen] = useState(false);
    const [draftOrderIds, setDraftOrderIds] = useState<Set<string>>(new Set());
    const [orderSearch, setOrderSearch] = useState("");

    const isPartialMode = Boolean(selectedOrderIds && selectedOrderIds.length > 0);

    // Persist "sent to provider" checkmarks per cycle in localStorage (only for full mode)
    useEffect(() => {
        if (!selectedCycleId) return;
        if (isPartialMode) {
            setSentProviders(new Set());
            return;
        }
        try {
            const raw = localStorage.getItem(`extraction_sent_${selectedCycleId}`);
            setSentProviders(raw ? new Set(JSON.parse(raw)) : new Set());
        } catch {
            setSentProviders(new Set());
        }
    }, [selectedCycleId, isPartialMode]);

    const toggleSent = (provider: string) => {
        setSentProviders((prev) => {
            const next = new Set(prev);
            if (next.has(provider)) next.delete(provider);
            else next.add(provider);
            if (selectedCycleId && !isPartialMode) {
                localStorage.setItem(
                    `extraction_sent_${selectedCycleId}`,
                    JSON.stringify(Array.from(next))
                );
            }
            return next;
        });
    };

    const reload = (
        cycleId: string,
        store: "all" | "alsina" | "malabia",
        orderIds: string[] | null
    ) => {
        startTransition(async () => {
            const res = await getExtractionData(cycleId || undefined, store, orderIds);
            setData(res);
            setSelectedOrderIds(res.selectedOrderIds);
        });
    };

    const handleCycleChange = (newCycleId: string) => {
        setSelectedCycleId(newCycleId);
        setSelectedOrderIds(null);
        reload(newCycleId, storeFilter, null);
    };

    const handleStoreChange = (newStore: "all" | "alsina" | "malabia") => {
        setStoreFilter(newStore);
        setSelectedOrderIds(null);
        reload(selectedCycleId, newStore, null);
    };

    // Order Picker Modal handlers
    const openPicker = () => {
        setDraftOrderIds(new Set(selectedOrderIds || []));
        setOrderSearch("");
        setIsPickerOpen(true);
    };

    const toggleDraftOrder = (orderId: string) => {
        setDraftOrderIds((prev) => {
            const next = new Set(prev);
            if (next.has(orderId)) next.delete(orderId);
            else next.add(orderId);
            return next;
        });
    };

    const selectLatestN = (n: number) => {
        const latest = data.orders.slice(0, n).map((o) => o.id);
        setDraftOrderIds(new Set(latest));
    };

    const applyOrderSelection = () => {
        const ids = Array.from(draftOrderIds);
        setIsPickerOpen(false);
        const nextIds = ids.length > 0 ? ids : null;
        setSelectedOrderIds(nextIds);
        reload(selectedCycleId, storeFilter, nextIds);
    };

    const clearOrderSelection = () => {
        setIsPickerOpen(false);
        setSelectedOrderIds(null);
        reload(selectedCycleId, storeFilter, null);
    };

    const filteredModalOrders = useMemo(() => {
        const q = orderSearch.trim().toLowerCase();
        if (!q) return data.orders;
        return data.orders.filter(
            (o) =>
                o.customerName.toLowerCase().includes(q) ||
                o.shortId.toLowerCase().includes(q) ||
                o.store.toLowerCase().includes(q)
        );
    }, [data.orders, orderSearch]);

    const selectedOrderObjects = useMemo(() => {
        if (!selectedOrderIds || selectedOrderIds.length === 0) return [];
        const idSet = new Set(selectedOrderIds);
        return data.orders.filter((o) => idSet.has(o.id));
    }, [data.orders, selectedOrderIds]);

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
        const suffix = isPartialMode ? `-extra-${data.totalOrdersCount}ped` : "";
        downloadCSV(`extraccion-${safeProv}${suffix}.csv`, rows);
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
        const suffix = isPartialMode ? `-extra-${data.totalOrdersCount}ped` : "";
        downloadCSV(`extraccion-${data.selectedCycleName || "ciclo"}${suffix}.csv`, rows);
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
                    <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Ciclo
                        </span>
                        <PremiumSelect
                            value={selectedCycleId}
                            onChange={handleCycleChange}
                            disabled={isPending}
                            options={data.cycles.map((c) => ({
                                value: c.id,
                                label: c.name,
                                badge: c.status === "OPEN" ? "Abierto" : "Cerrado",
                                dotClassName:
                                    c.status === "OPEN"
                                        ? "bg-emerald-500"
                                        : "bg-zinc-400 dark:bg-zinc-500",
                            }))}
                            placeholder="Elegir ciclo..."
                        />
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

                    {/* Selective Orders Picker Button */}
                    <button
                        type="button"
                        disabled={isPending || data.orders.length === 0}
                        onClick={openPicker}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all disabled:opacity-40 ${
                            isPartialMode
                                ? "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200 shadow-xs"
                                : "border-indigo-500/25 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/15 dark:text-indigo-300"
                        }`}
                    >
                        <ListFilter className="w-3.5 h-3.5" />
                        {isPartialMode
                            ? `Pedidos elegidos (${data.totalOrdersCount})`
                            : "Elegir pedidos"}
                    </button>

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
                        {includeQuintero ? (
                            <CheckSquare className="w-3.5 h-3.5" />
                        ) : (
                            <Square className="w-3.5 h-3.5" />
                        )}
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

            {/* Active Partial Selection Banner */}
            {isPartialMode && (
                <div className="rounded-2xl border border-amber-400/40 bg-amber-50/90 dark:bg-amber-500/10 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                        <div className="p-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                            <Sparkles className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-sm font-bold text-amber-950 dark:text-amber-200">
                                Extracción parcial: consolidando {data.totalOrdersCount} de{" "}
                                {data.cycleOrdersCount} pedidos
                            </p>
                            <p className="text-xs text-amber-800/80 dark:text-amber-300/80 truncate mt-0.5">
                                {selectedOrderObjects
                                    .map((o) => `${o.customerName} (#${o.shortId})`)
                                    .join(" · ")}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={openPicker}
                            className="rounded-lg border border-amber-500/40 bg-white/80 dark:bg-white/10 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-100 hover:bg-white transition-colors"
                        >
                            Cambiar selección
                        </button>
                        <button
                            type="button"
                            onClick={clearOrderSelection}
                            className="rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                        >
                            Ver todos
                        </button>
                    </div>
                </div>
            )}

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
                            {isPartialMode ? "Pedidos Elegidos" : "Pedidos Incluidos"}
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                            {data.totalOrdersCount}
                            {isPartialMode && (
                                <span className="text-xs font-medium text-zinc-400 ml-1">
                                    / {data.cycleOrdersCount}
                                </span>
                            )}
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
                                            {isCollapsed ? (
                                                <ChevronRight size={18} />
                                            ) : (
                                                <ChevronDown size={18} />
                                            )}
                                        </span>
                                        <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotColor}`} />
                                        <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white truncate">
                                            {group.provider}
                                        </h2>
                                        <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                                            {group.totalLines}{" "}
                                            {group.totalLines === 1 ? "ítem" : "ítems"}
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
                                            onClick={() =>
                                                handleCopy(excelKey, buildExcelTSV(group))
                                            }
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
                                                handleCopy(
                                                    waKey,
                                                    buildWhatsAppText(
                                                        group,
                                                        data.selectedCycleName,
                                                        isPartialMode ? data.totalOrdersCount : null
                                                    )
                                                )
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
                                                    <th className="px-5 py-2.5 font-semibold w-28 text-right">
                                                        Cant.
                                                    </th>
                                                    <th className="px-5 py-2.5 font-semibold w-24">
                                                        Tipo
                                                    </th>
                                                    <th className="px-5 py-2.5 font-semibold">
                                                        Producto
                                                    </th>
                                                    <th className="px-5 py-2.5 font-semibold text-right">
                                                        Desglose
                                                    </th>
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
                                                                        {item.rawQuantity} frac ×{" "}
                                                                        {item.packageQuantity}
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="px-5 py-3 text-right font-mono text-xs text-zinc-400">
                                                                {storeFilter === "all" && (
                                                                    <span>
                                                                        Alsina:{" "}
                                                                        <strong className="text-zinc-600 dark:text-zinc-300">
                                                                            {alsinaFinal}
                                                                        </strong>
                                                                        {" · "}
                                                                        Malabia:{" "}
                                                                        <strong className="text-zinc-600 dark:text-zinc-300">
                                                                            {malabiaFinal}
                                                                        </strong>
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

            {/* Order Picker Modal via Portal */}
            {isPickerOpen &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-zinc-950/60 backdrop-blur-sm"
                        onClick={() => setIsPickerOpen(false)}
                    >
                        <div
                            className="bg-white dark:bg-[#11131d] border border-zinc-200 dark:border-white/10 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between gap-3">
                                <div>
                                    <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                                        Elegir pedidos para extraer
                                    </h3>
                                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                                        Ordenados del más reciente al más antiguo — marcá los pedidos extra que quieras consolidar.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsPickerOpen(false)}
                                    className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Search + Quick Shortcuts */}
                            <div className="px-5 py-3 border-b border-zinc-200/70 dark:border-white/10 space-y-2.5 bg-zinc-50/70 dark:bg-white/[0.02]">
                                <div className="relative">
                                    <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-2.5 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={orderSearch}
                                        onChange={(e) => setOrderSearch(e.target.value)}
                                        placeholder="Buscar por cliente o #pedido..."
                                        className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                                    />
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-semibold text-zinc-400 mr-1">
                                        Rápido:
                                    </span>
                                    {[2, 3, 5].map((n) => (
                                        <button
                                            key={n}
                                            type="button"
                                            disabled={data.orders.length === 0}
                                            onClick={() => selectLatestN(n)}
                                            className="rounded-lg border border-indigo-500/25 bg-indigo-500/10 hover:bg-indigo-500/20 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 transition-colors touch-manipulation"
                                        >
                                            Últimos {Math.min(n, data.orders.length)}
                                        </button>
                                    ))}
                                    {draftOrderIds.size > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setDraftOrderIds(new Set())}
                                            className="rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 px-2.5 py-1 text-xs font-semibold text-zinc-500 hover:text-red-600 transition-colors touch-manipulation ml-auto"
                                        >
                                            Limpiar ({draftOrderIds.size})
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Orders List */}
                            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.06]">
                                {filteredModalOrders.length === 0 ? (
                                    <div className="p-10 text-center text-sm text-zinc-500">
                                        No se encontraron pedidos con ese filtro.
                                    </div>
                                ) : (
                                    filteredModalOrders.map((order, idx) => {
                                        const isChecked = draftOrderIds.has(order.id);
                                        const isMalabia =
                                            order.store.toLowerCase() === "malabia";

                                        return (
                                            <button
                                                key={order.id}
                                                type="button"
                                                onClick={() => toggleDraftOrder(order.id)}
                                                className={`w-full px-5 py-3.5 text-left flex items-center justify-between gap-3 transition-colors touch-manipulation ${
                                                    isChecked
                                                        ? "bg-indigo-50/80 dark:bg-indigo-500/15"
                                                        : "hover:bg-zinc-50 dark:hover:bg-white/[0.03]"
                                                }`}
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div
                                                        className={`shrink-0 transition-colors ${
                                                            isChecked
                                                                ? "text-indigo-600 dark:text-indigo-400"
                                                                : "text-zinc-300 dark:text-zinc-600"
                                                        }`}
                                                    >
                                                        {isChecked ? (
                                                            <CheckSquare className="w-5 h-5" />
                                                        ) : (
                                                            <Square className="w-5 h-5" />
                                                        )}
                                                    </div>

                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="font-bold text-sm text-zinc-900 dark:text-white truncate">
                                                                {order.customerName}
                                                            </span>
                                                            <span className="font-mono text-[11px] font-semibold text-zinc-400">
                                                                #{order.shortId}
                                                            </span>
                                                            {idx < 3 && !orderSearch && (
                                                                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                                                    Reciente
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-2 mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                                                            <span
                                                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                                                    isMalabia
                                                                        ? "bg-violet-500/10 text-violet-700 dark:text-violet-300"
                                                                        : "bg-sky-500/10 text-sky-700 dark:text-sky-300"
                                                                }`}
                                                            >
                                                                {order.store}
                                                            </span>
                                                            <span>{formatOrderTime(order.createdAt)}</span>
                                                            <span>·</span>
                                                            <span>
                                                                {order.itemsCount}{" "}
                                                                {order.itemsCount === 1
                                                                    ? "prod."
                                                                    : "prods."}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <span className="font-mono text-sm font-bold text-zinc-900 dark:text-zinc-100 shrink-0">
                                                    $
                                                    {order.total.toLocaleString("es-AR", {
                                                        maximumFractionDigits: 0,
                                                    })}
                                                </span>
                                            </button>
                                        );
                                    })
                                )}
                            </div>

                            {/* Modal Footer */}
                            <div className="px-5 py-4 border-t border-zinc-200/80 dark:border-white/10 bg-zinc-50/80 dark:bg-white/[0.02] flex flex-wrap items-center justify-between gap-3">
                                <button
                                    type="button"
                                    onClick={clearOrderSelection}
                                    className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs font-bold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 transition-colors touch-manipulation"
                                >
                                    Usar todos ({data.cycleOrdersCount})
                                </button>

                                <button
                                    type="button"
                                    disabled={draftOrderIds.size === 0}
                                    onClick={applyOrderSelection}
                                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-xs sm:text-sm font-bold text-white shadow-md shadow-indigo-500/25 disabled:opacity-40 transition-all active:scale-[0.98] touch-manipulation"
                                >
                                    Extraer seleccionados ({draftOrderIds.size})
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
}
