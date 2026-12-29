"use client";

import { useState, useMemo, useTransition } from "react";
import { createPortal } from "react-dom";
import PageHeader from "@/components/admin/PageHeader";
import PremiumSelect from "@/components/admin/PremiumSelect";
import {
    getQuinteroDashboardData,
    registerQuinteroRestock,
    updateQuinteroProductInline,
    createQuinteroProductWithIncome,
    QuinteroDashboardData,
    QuinteroProductRow,
} from "@/actions/admin/quintero-actions";
import { getStockUnitShortLabel } from "@/lib/stock-utils";
import {
    Wallet,
    PackageCheck,
    AlertTriangle,
    TrendingDown,
    Search,
    Plus,
    Download,
    History,
    Package,
    Loader2,
    X,
    Check,
    ArrowUpRight,
    ArrowDownRight,
    SlidersHorizontal,
    Trash2,
} from "lucide-react";

interface QuinteroClientProps {
    initialData: QuinteroDashboardData;
}

const formatARS = (value: number) =>
    Math.round(value).toLocaleString("es-AR", { maximumFractionDigits: 0 });

function formatDateTime(iso: string) {
    const d = new Date(iso);
    return (
        d.toLocaleDateString("es-AR", {
            timeZone: "America/Argentina/Buenos_Aires",
            day: "2-digit",
            month: "2-digit",
        }) +
        " · " +
        d.toLocaleTimeString("es-AR", {
            timeZone: "America/Argentina/Buenos_Aires",
            hour: "2-digit",
            minute: "2-digit",
        })
    );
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

export default function QuinteroClient({ initialData }: QuinteroClientProps) {
    const [data, setData] = useState<QuinteroDashboardData>(initialData);
    const [activeTab, setActiveTab] = useState<"stock" | "history">("stock");
    const [search, setSearch] = useState("");
    const [stockFilter, setStockFilter] = useState<"all" | "in_stock" | "low" | "out">("all");
    const [isPending, startTransition] = useTransition();

    // Inline editing state for cost or stock
    const [editingCostId, setEditingCostId] = useState<string | null>(null);
    const [editingCostVal, setEditingCostVal] = useState("");
    const [editingStockId, setEditingStockId] = useState<string | null>(null);
    const [editingStockVal, setEditingStockVal] = useState("");

    // Modals
    const [restockTarget, setRestockTarget] = useState<QuinteroProductRow | null>(null);
    const [restockQty, setRestockQty] = useState("");
    const [restockCost, setRestockCost] = useState("");
    const [restockNote, setRestockNote] = useState("");
    const [isSubmittingRestock, setIsSubmittingRestock] = useState(false);

    // New Product + Income modal state
    const [isNewProductOpen, setIsNewProductOpen] = useState(false);
    const [newProdName, setNewProdName] = useState("");
    const [newProdCategory, setNewProdCategory] = useState("Quintero");
    const [newProdPkgType, setNewProdPkgType] = useState("Display");
    const [newProdPkgQty, setNewProdPkgQty] = useState("1");
    const [newProdStock, setNewProdStock] = useState("");
    const [newProdCost, setNewProdCost] = useState("");
    const [newProdSalePrice, setNewProdSalePrice] = useState("");
    const [newProdNote, setNewProdNote] = useState("");
    const [isCreatingProduct, setIsCreatingProduct] = useState(false);

    const refreshData = () => {
        startTransition(async () => {
            const fresh = await getQuinteroDashboardData();
            setData(fresh);
        });
    };

    const filteredProducts = useMemo(() => {
        const q = search.trim().toLowerCase();
        return data.products.filter((p) => {
            if (stockFilter === "in_stock" && p.stock <= 0) return false;
            if (stockFilter === "low" && (p.stock <= 0 || p.stock > 5)) return false;
            if (stockFilter === "out" && p.stock > 0) return false;
            if (!q) return true;
            return (
                p.name.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q)
            );
        });
    }, [data.products, search, stockFilter]);

    const filteredCapital = useMemo(
        () => filteredProducts.reduce((sum, p) => sum + p.totalValue, 0),
        [filteredProducts]
    );

    const openRestockModal = (product: QuinteroProductRow) => {
        setRestockTarget(product);
        setRestockQty("");
        setRestockCost(product.costPrice > 0 ? String(product.costPrice) : "");
        setRestockNote("");
    };

    const handleConfirmRestock = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!restockTarget) return;
        const qty = parseInt(restockQty, 10);
        if (!qty || qty <= 0) return;

        setIsSubmittingRestock(true);
        const res = await registerQuinteroRestock({
            productId: restockTarget.id,
            addedQuantity: qty,
            newCostPrice: restockCost !== "" ? Number(restockCost) : undefined,
            note: restockNote,
        });
        setIsSubmittingRestock(false);

        if (res.success) {
            setRestockTarget(null);
            refreshData();
        } else {
            alert(res.error || "Error al registrar ingreso");
        }
    };

    const saveInlineCost = async (productId: string) => {
        const parsed = Math.max(0, Number(editingCostVal) || 0);
        setEditingCostId(null);
        await updateQuinteroProductInline({ productId, costPrice: parsed });
        refreshData();
    };

    const saveInlineStock = async (productId: string) => {
        const parsed = Math.floor(Number(editingStockVal));
        setEditingStockId(null);
        if (Number.isNaN(parsed)) return;
        await updateQuinteroProductInline({ productId, stock: parsed });
        refreshData();
    };

    const handleRemoveFromQuintero = async (product: QuinteroProductRow) => {
        const ok = window.confirm(
            `¿Quitar "${product.name}" del seguimiento de stock de Quintero? (No borra el producto del catálogo).`
        );
        if (!ok) return;
        await updateQuinteroProductInline({
            productId: product.id,
            isStockTracked: false,
        });
        refreshData();
    };

    const openNewProductModal = () => {
        setNewProdName("");
        setNewProdCategory("Quintero");
        setNewProdPkgType("Display");
        setNewProdPkgQty("1");
        setNewProdStock("");
        setNewProdCost("");
        setNewProdSalePrice("");
        setNewProdNote("");
        setIsNewProductOpen(true);
    };

    const handleCreateProductWithIncome = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newProdName.trim()) return;

        setIsCreatingProduct(true);
        const res = await createQuinteroProductWithIncome({
            name: newProdName.trim(),
            category: newProdCategory.trim() || "Quintero",
            packageType: newProdPkgType,
            packageQuantity: parseInt(newProdPkgQty, 10) || 1,
            initialStock: parseInt(newProdStock, 10) || 0,
            costPrice: Number(newProdCost) || 0,
            salePrice: newProdSalePrice ? Number(newProdSalePrice) : undefined,
            note: newProdNote,
        });
        setIsCreatingProduct(false);

        if (res.success) {
            setIsNewProductOpen(false);
            refreshData();
        } else {
            alert(res.error || "Error al crear el producto");
        }
    };

    const handleExportCSV = () => {
        const rows: string[][] = [
            ["Producto", "Unidad Stock", "Stock Actual", "Salidas Ciclo", "Costo Unitario", "Total Capital ($)"],
            ...filteredProducts.map((p) => [
                p.name,
                getStockUnitShortLabel(p.packageType, p.packageQuantity),
                String(p.stock),
                String(p.cycleSoldUnits),
                String(p.costPrice),
                String(p.totalValue),
            ]),
        ];
        downloadCSV("stock-quintero.csv", rows);
    };

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
            <PageHeader
                title="Gestión Quintero"
                subtitle="Control de stock propio, ingresos de mercadería, salidas automáticas por comunitaria y capital inmovilizado"
            />

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                <div className="premium-card animate-fade-up stagger-1 rounded-2xl p-4 md:p-5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                            Capital en Stock
                        </p>
                        <p className="font-mono tabular-nums text-2xl md:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 truncate">
                            ${formatARS(data.kpis.totalCapital)}
                        </p>
                        <p className="text-[11px] text-zinc-400 mt-1">
                            Valuado a precio de costo
                        </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0 hidden sm:block">
                        <Wallet className="w-5 h-5" />
                    </div>
                </div>

                <div className="premium-card animate-fade-up stagger-2 rounded-2xl p-4 md:p-5 flex items-start justify-between gap-2">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Con Stock
                        </p>
                        <p className="font-mono tabular-nums text-2xl md:text-3xl font-bold text-zinc-900 dark:text-white mt-1">
                            {data.kpis.inStockCount}
                            <span className="text-sm font-medium text-zinc-400 ml-1">
                                / {data.kpis.totalProducts}
                            </span>
                        </p>
                        <p className="text-[11px] text-zinc-400 mt-1">
                            Productos activos en depósito
                        </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0 hidden sm:block">
                        <PackageCheck className="w-5 h-5" />
                    </div>
                </div>

                <div className="premium-card animate-fade-up stagger-3 rounded-2xl p-4 md:p-5 flex items-start justify-between gap-2">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-amber-600 dark:text-amber-400">
                            Alertas Reposición
                        </p>
                        <p className="font-mono tabular-nums text-2xl md:text-3xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                            {data.kpis.lowStockCount + data.kpis.outOfStockCount}
                        </p>
                        <p className="text-[11px] text-zinc-400 mt-1">
                            {data.kpis.outOfStockCount} en 0 · {data.kpis.lowStockCount} stock bajo
                        </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0 hidden sm:block">
                        <AlertTriangle className="w-5 h-5" />
                    </div>
                </div>

                <div className="premium-card animate-fade-up stagger-4 rounded-2xl p-4 md:p-5 flex items-start justify-between gap-2">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-sky-600 dark:text-sky-400">
                            Salidas Ciclo Actual
                        </p>
                        <p className="font-mono tabular-nums text-2xl md:text-3xl font-bold text-sky-600 dark:text-sky-400 mt-1">
                            {data.kpis.cycleTotalSoldUnits}
                        </p>
                        <p className="text-[11px] text-zinc-400 mt-1 truncate">
                            {data.activeCycleName || "Sin ciclo abierto"}
                        </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 shrink-0 hidden sm:block">
                        <TrendingDown className="w-5 h-5" />
                    </div>
                </div>
            </div>

            {/* Toolbar */}
            <div className="premium-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                    {/* View Tabs */}
                    <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-100/70 p-1 dark:border-white/[0.07] dark:bg-white/[0.03]">
                        <button
                            type="button"
                            onClick={() => setActiveTab("stock")}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                activeTab === "stock"
                                    ? "bg-white text-zinc-900 shadow-xs dark:bg-indigo-500/20 dark:text-indigo-200"
                                    : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
                            }`}
                        >
                            <Package className="w-3.5 h-3.5" />
                            Stock ({data.products.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab("history")}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                activeTab === "history"
                                    ? "bg-white text-zinc-900 shadow-xs dark:bg-indigo-500/20 dark:text-indigo-200"
                                    : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
                            }`}
                        >
                            <History className="w-3.5 h-3.5" />
                            Historial
                        </button>
                    </div>

                    {activeTab === "stock" && (
                        <>
                            <div className="relative flex-1 min-w-[200px] sm:w-64">
                                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5 pointer-events-none" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Buscar producto..."
                                    className="w-full pl-9 pr-3 py-1.5 text-sm rounded-xl border border-zinc-200/80 bg-white text-zinc-900 outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                                />
                            </div>

                            <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-100/70 p-1 dark:border-white/[0.07] dark:bg-white/[0.03]">
                                {(
                                    [
                                        { id: "all", label: "Todos" },
                                        { id: "in_stock", label: "Con stock" },
                                        { id: "low", label: "Bajo (≤5)" },
                                        { id: "out", label: "Agotados" },
                                    ] as const
                                ).map((f) => (
                                    <button
                                        key={f.id}
                                        type="button"
                                        onClick={() => setStockFilter(f.id)}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                                            stockFilter === f.id
                                                ? "bg-white text-zinc-900 shadow-xs dark:bg-indigo-500/20 dark:text-indigo-200"
                                                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
                                        }`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                {/* Right Actions */}
                <div className="flex flex-wrap items-center gap-2">
                    {isPending && <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />}

                    <button
                        type="button"
                        onClick={openNewProductModal}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-all"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        Nuevo producto / ingreso
                    </button>

                    <button
                        type="button"
                        onClick={handleExportCSV}
                        disabled={filteredProducts.length === 0}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200/80 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:text-indigo-600 disabled:opacity-40 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200"
                    >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                    </button>
                </div>
            </div>

            {/* TAB 1: STOCK TABLE + MOBILE CARDS */}
            {activeTab === "stock" && (
                <div className="rounded-2xl border border-zinc-200/80 bg-white/85 backdrop-blur-xl shadow-sm overflow-hidden dark:border-white/[0.07] dark:bg-[#0f111a]/80">
                    {filteredProducts.length === 0 ? (
                        <div className="p-12 text-center">
                            <Package className="w-10 h-10 text-zinc-400 mx-auto mb-3 opacity-60" />
                            <p className="font-display text-base font-bold text-zinc-800 dark:text-zinc-200">
                                No hay productos en esta vista
                            </p>
                            <p className="text-xs text-zinc-500 mt-1">
                                Usá <strong>Nuevo producto / ingreso</strong> para cargar mercadería nueva en Quintero.
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Desktop Table */}
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/80 dark:bg-white/[0.02] font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                                            <th className="px-5 py-3 font-semibold">Producto</th>
                                            <th className="px-4 py-3 font-semibold text-center">Stock Actual</th>
                                            <th className="px-4 py-3 font-semibold text-center">Salidas Ciclo</th>
                                            <th className="px-4 py-3 font-semibold text-right">Costo Unit.</th>
                                            <th className="px-4 py-3 font-semibold text-right">Total en Stock</th>
                                            <th className="px-5 py-3 font-semibold text-right">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-zinc-100/90 dark:divide-white/[0.05]">
                                        {filteredProducts.map((p) => {
                                            const unitBadge = getStockUnitShortLabel(
                                                p.packageType,
                                                p.packageQuantity
                                            );
                                            const stockBadgeClass =
                                                p.stock <= 0
                                                    ? "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20"
                                                    : p.stock <= 5
                                                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
                                                    : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20";

                                            return (
                                                <tr
                                                    key={p.id}
                                                    className="transition-colors hover:bg-indigo-50/40 dark:hover:bg-indigo-500/[0.05]"
                                                >
                                                    <td className="px-5 py-3">
                                                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                                            {p.name}
                                                        </div>
                                                        <div className="flex items-center gap-2 mt-0.5">
                                                            <span className="inline-flex items-center rounded-md bg-zinc-100 dark:bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-600 dark:text-zinc-300">
                                                                {unitBadge}
                                                            </span>
                                                            <span className="text-[11px] text-zinc-400">
                                                                {p.category}
                                                            </span>
                                                        </div>
                                                    </td>

                                                    <td className="px-4 py-3 text-center">
                                                        {editingStockId === p.id ? (
                                                            <div className="inline-flex items-center gap-1">
                                                                <input
                                                                    type="number"
                                                                    autoFocus
                                                                    value={editingStockVal}
                                                                    onChange={(e) => setEditingStockVal(e.target.value)}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === "Enter") saveInlineStock(p.id);
                                                                        if (e.key === "Escape") setEditingStockId(null);
                                                                    }}
                                                                    className="w-20 text-center font-mono font-bold text-sm px-2 py-1 rounded-lg border border-indigo-500 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white outline-none"
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() => saveInlineStock(p.id)}
                                                                    className="p-1 rounded-lg bg-indigo-600 text-white"
                                                                >
                                                                    <Check className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                title="Click para ajustar stock manualmente"
                                                                onClick={() => {
                                                                    setEditingStockId(p.id);
                                                                    setEditingStockVal(String(p.stock));
                                                                }}
                                                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-mono text-sm font-bold transition-transform hover:scale-105 ${stockBadgeClass}`}
                                                            >
                                                                {p.stock}
                                                                <SlidersHorizontal className="w-3 h-3 opacity-50" />
                                                            </button>
                                                        )}
                                                    </td>

                                                    <td className="px-4 py-3 text-center font-mono text-sm">
                                                        {p.cycleSoldUnits > 0 ? (
                                                            <span className="inline-flex items-center rounded-full bg-sky-500/10 px-2.5 py-0.5 font-bold text-sky-700 dark:text-sky-300">
                                                                -{p.cycleSoldUnits}
                                                            </span>
                                                        ) : (
                                                            <span className="text-zinc-300 dark:text-zinc-600">—</span>
                                                        )}
                                                    </td>

                                                    <td className="px-4 py-3 text-right">
                                                        {editingCostId === p.id ? (
                                                            <div className="inline-flex items-center gap-1 justify-end">
                                                                <input
                                                                    type="number"
                                                                    autoFocus
                                                                    min={0}
                                                                    value={editingCostVal}
                                                                    onChange={(e) => setEditingCostVal(e.target.value)}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === "Enter") saveInlineCost(p.id);
                                                                        if (e.key === "Escape") setEditingCostId(null);
                                                                    }}
                                                                    className="w-28 text-right font-mono font-bold text-sm px-2 py-1 rounded-lg border border-indigo-500 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white outline-none"
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() => saveInlineCost(p.id)}
                                                                    className="p-1 rounded-lg bg-indigo-600 text-white"
                                                                >
                                                                    <Check className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                title="Click para editar precio de costo"
                                                                onClick={() => {
                                                                    setEditingCostId(p.id);
                                                                    setEditingCostVal(String(p.costPrice));
                                                                }}
                                                                className="font-mono text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-indigo-600 dark:hover:text-indigo-400 underline decoration-dotted underline-offset-4"
                                                            >
                                                                {p.costPrice > 0
                                                                    ? `$${formatARS(p.costPrice)}`
                                                                    : "Sin costo"}
                                                            </button>
                                                        )}
                                                    </td>

                                                    <td className="px-4 py-3 text-right font-mono tabular-nums text-sm font-bold text-emerald-700 dark:text-emerald-400">
                                                        ${formatARS(p.totalValue)}
                                                    </td>

                                                    <td className="px-5 py-3 text-right">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => openRestockModal(p)}
                                                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1.5 text-xs font-bold text-white shadow-xs transition-colors"
                                                            >
                                                                <Plus className="w-3.5 h-3.5" />
                                                                Ingreso
                                                            </button>
                                                            <button
                                                                type="button"
                                                                title="Quitar de Quintero"
                                                                onClick={() => handleRemoveFromQuintero(p)}
                                                                className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot>
                                        <tr className="border-t-2 border-zinc-200 dark:border-white/10 bg-zinc-50/90 dark:bg-white/[0.03]">
                                            <td
                                                colSpan={4}
                                                className="px-5 py-3.5 text-right font-mono text-xs uppercase tracking-widest font-bold text-zinc-500"
                                            >
                                                Total Capital Filtrado ({filteredProducts.length} productos)
                                            </td>
                                            <td className="px-4 py-3.5 text-right font-mono text-base font-black text-emerald-600 dark:text-emerald-400">
                                                ${formatARS(filteredCapital)}
                                            </td>
                                            <td />
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            {/* Mobile Cards */}
                            <div className="md:hidden divide-y divide-zinc-100 dark:divide-white/[0.06]">
                                {filteredProducts.map((p) => {
                                    const unitBadge = getStockUnitShortLabel(
                                        p.packageType,
                                        p.packageQuantity
                                    );
                                    return (
                                        <div key={p.id} className="p-4 space-y-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="font-bold text-zinc-900 dark:text-white text-sm">
                                                        {p.name}
                                                    </p>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <span className="rounded bg-zinc-100 dark:bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-600 dark:text-zinc-300">
                                                            {unitBadge}
                                                        </span>
                                                        {p.cycleSoldUnits > 0 && (
                                                            <span className="rounded-full bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-600 dark:text-sky-300">
                                                                Salidas: -{p.cycleSoldUnits}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <span
                                                    className={`font-mono text-base font-black px-2.5 py-0.5 rounded-full ${
                                                        p.stock <= 0
                                                            ? "bg-red-500/10 text-red-600"
                                                            : p.stock <= 5
                                                            ? "bg-amber-500/10 text-amber-700"
                                                            : "bg-emerald-500/10 text-emerald-700"
                                                    }`}
                                                >
                                                    {p.stock}
                                                </span>
                                            </div>

                                            <div className="flex items-center justify-between text-xs pt-2 border-t border-zinc-100 dark:border-white/[0.05]">
                                                <div className="space-y-0.5">
                                                    <span className="text-zinc-400 block">
                                                        Costo:{" "}
                                                        <strong className="font-mono text-zinc-700 dark:text-zinc-200">
                                                            {p.costPrice > 0
                                                                ? `$${formatARS(p.costPrice)}`
                                                                : "Sin costo"}
                                                        </strong>
                                                    </span>
                                                    <span className="text-zinc-400 block">
                                                        Capital:{" "}
                                                        <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                                                            ${formatARS(p.totalValue)}
                                                        </strong>
                                                    </span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => openRestockModal(p)}
                                                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs touch-manipulation"
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                    Ingreso
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* TAB 2: HISTORY */}
            {activeTab === "history" && (
                <div className="rounded-2xl border border-zinc-200/80 bg-white/85 backdrop-blur-xl shadow-sm overflow-hidden dark:border-white/[0.07] dark:bg-[#0f111a]/80">
                    {data.history.length === 0 ? (
                        <div className="p-12 text-center text-sm text-zinc-500">
                            Todavía no hay movimientos registrados.
                        </div>
                    ) : (
                        <div className="divide-y divide-zinc-100 dark:divide-white/[0.06]">
                            {data.history.map((h) => {
                                const isPositive = h.change > 0;
                                return (
                                    <div
                                        key={h.id}
                                        className="px-5 py-3.5 flex items-center justify-between gap-3"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div
                                                className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                                                    isPositive
                                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                                        : "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                                                }`}
                                            >
                                                {isPositive ? (
                                                    <ArrowUpRight className="w-4 h-4" />
                                                ) : (
                                                    <ArrowDownRight className="w-4 h-4" />
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-semibold text-sm text-zinc-900 dark:text-white truncate">
                                                    {h.productName}
                                                </p>
                                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                                    {h.username || "Sistema"}
                                                    {h.referenceId ? ` · ${h.referenceId}` : ""}
                                                    {" · "}
                                                    {formatDateTime(h.createdAt)}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="text-right shrink-0">
                                            <span
                                                className={`font-mono text-sm font-bold ${
                                                    isPositive
                                                        ? "text-emerald-600 dark:text-emerald-400"
                                                        : "text-sky-600 dark:text-sky-400"
                                                }`}
                                            >
                                                {isPositive ? `+${h.change}` : h.change}
                                            </span>
                                            <p className="font-mono text-[11px] text-zinc-400">
                                                {h.oldStock} → {h.newStock}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* RESTOCK (+ INGRESO) PORTAL MODAL */}
            {restockTarget &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-sm"
                        onClick={() => setRestockTarget(null)}
                    >
                        <form
                            onSubmit={handleConfirmRestock}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-[#11131d] border border-zinc-200 dark:border-white/10 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
                        >
                            <div className="px-5 py-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
                                <div>
                                    <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                                        Registrar Ingreso / Compra
                                    </h3>
                                    <p className="text-xs text-zinc-500 mt-0.5">
                                        {restockTarget.name} (Stock actual:{" "}
                                        <strong>{restockTarget.stock}</strong>)
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setRestockTarget(null)}
                                    className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="p-5 space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5">
                                        Cantidad que ingresó (
                                        {getStockUnitShortLabel(
                                            restockTarget.packageType,
                                            restockTarget.packageQuantity
                                        )}
                                        )
                                    </label>
                                    <input
                                        type="number"
                                        required
                                        min={1}
                                        autoFocus
                                        value={restockQty}
                                        onChange={(e) => setRestockQty(e.target.value)}
                                        placeholder="Ej. 60"
                                        className="w-full px-3.5 py-2.5 font-mono text-lg font-bold rounded-xl border border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                                    />
                                    {parseInt(restockQty, 10) > 0 && (
                                        <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                                            Nuevo stock:{" "}
                                            {restockTarget.stock + parseInt(restockQty, 10)}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5">
                                        Precio de costo unitario ($) — opcional
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={restockCost}
                                        onChange={(e) => setRestockCost(e.target.value)}
                                        placeholder="Ej. 10900"
                                        className="w-full px-3.5 py-2 font-mono text-sm font-semibold rounded-xl border border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5">
                                        Referencia / nota (opcional)
                                    </label>
                                    <input
                                        type="text"
                                        value={restockNote}
                                        onChange={(e) => setRestockNote(e.target.value)}
                                        placeholder="Ej. Compra martes mayorista"
                                        className="w-full px-3.5 py-2 text-sm rounded-xl border border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                    />
                                </div>
                            </div>

                            <div className="px-5 py-4 border-t border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.02] flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setRestockTarget(null)}
                                    className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-bold text-zinc-600 dark:text-zinc-300"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingRestock}
                                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white shadow-sm inline-flex items-center gap-1.5"
                                >
                                    {isSubmittingRestock && (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    )}
                                    Guardar Ingreso
                                </button>
                            </div>
                        </form>
                    </div>,
                    document.body
                )}

            {/* NEW PRODUCT + INCOME PORTAL MODAL */}
            {isNewProductOpen &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-sm"
                        onClick={() => setIsNewProductOpen(false)}
                    >
                        <form
                            onSubmit={handleCreateProductWithIncome}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-[#11131d] border border-zinc-200 dark:border-white/10 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden"
                        >
                            <div className="px-5 py-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
                                <div>
                                    <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                                        Nuevo producto e ingreso
                                    </h3>
                                    <p className="text-xs text-zinc-500 mt-0.5">
                                        Crea el producto en Quintero y registra su stock inicial como compra/ingreso.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsNewProductOpen(false)}
                                    className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="p-5 space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5">
                                        Nombre del producto *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        autoFocus
                                        value={newProdName}
                                        onChange={(e) => setNewProdName(e.target.value)}
                                        placeholder="Ej. HALLS NEGRO o PRIME TACHAS"
                                        className="w-full px-3.5 py-2.5 text-sm font-semibold rounded-xl border border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5">
                                            Tipo de empaque
                                        </label>
                                        <PremiumSelect
                                            fullWidth
                                            value={newProdPkgType}
                                            onChange={setNewProdPkgType}
                                            options={[
                                                { value: "Display", label: "Display" },
                                                { value: "Fraccion", label: "Fracción", badge: "x Uni" },
                                                { value: "Unidad", label: "Unidad" },
                                                { value: "Tira", label: "Tira" },
                                                { value: "Bolsa", label: "Bolsa" },
                                                { value: "Caja", label: "Caja" },
                                                { value: "Carton", label: "Cartón" },
                                            ]}
                                        />
                                    </div>

                                    {newProdPkgType === "Fraccion" ? (
                                        <div>
                                            <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5">
                                                Unidades por fracción
                                            </label>
                                            <input
                                                type="number"
                                                min={1}
                                                value={newProdPkgQty}
                                                onChange={(e) => setNewProdPkgQty(e.target.value)}
                                                placeholder="Ej. 6"
                                                className="w-full px-3 py-2 font-mono text-sm font-bold rounded-xl border border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                            />
                                        </div>
                                    ) : (
                                        <div>
                                            <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5">
                                                Categoría
                                            </label>
                                            <input
                                                type="text"
                                                value={newProdCategory}
                                                onChange={(e) => setNewProdCategory(e.target.value)}
                                                placeholder="Quintero"
                                                className="w-full px-3 py-2 text-sm rounded-xl border border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5">
                                            Cantidad que ingresa *
                                        </label>
                                        <input
                                            type="number"
                                            required
                                            min={0}
                                            value={newProdStock}
                                            onChange={(e) => setNewProdStock(e.target.value)}
                                            placeholder="Ej. 24"
                                            className="w-full px-3.5 py-2.5 font-mono text-base font-bold rounded-xl border border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5">
                                            Precio de costo ($) *
                                        </label>
                                        <input
                                            type="number"
                                            required
                                            min={0}
                                            value={newProdCost}
                                            onChange={(e) => setNewProdCost(e.target.value)}
                                            placeholder="Ej. 10900"
                                            className="w-full px-3.5 py-2.5 font-mono text-base font-bold rounded-xl border border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5">
                                            Precio de venta ($) — opcional
                                        </label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={newProdSalePrice}
                                            onChange={(e) => setNewProdSalePrice(e.target.value)}
                                            placeholder="Se puede definir después"
                                            className="w-full px-3 py-2 font-mono text-sm rounded-xl border border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300 mb-1.5">
                                            Nota / referencia (opcional)
                                        </label>
                                        <input
                                            type="text"
                                            value={newProdNote}
                                            onChange={(e) => setNewProdNote(e.target.value)}
                                            placeholder="Ej. Compra mayorista"
                                            className="w-full px-3 py-2 text-sm rounded-xl border border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                        />
                                    </div>
                                </div>

                                {parseInt(newProdStock, 10) > 0 && Number(newProdCost) > 0 && (
                                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5 flex items-center justify-between text-xs">
                                        <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                                            Capital que ingresa al stock:
                                        </span>
                                        <span className="font-mono font-black text-emerald-700 dark:text-emerald-300 text-sm">
                                            ${formatARS((parseInt(newProdStock, 10) || 0) * (Number(newProdCost) || 0))}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="px-5 py-4 border-t border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.02] flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setIsNewProductOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-bold text-zinc-600 dark:text-zinc-300"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isCreatingProduct}
                                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white shadow-sm inline-flex items-center gap-1.5"
                                >
                                    {isCreatingProduct && (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    )}
                                    Crear y Registrar Ingreso
                                </button>
                            </div>
                        </form>
                    </div>,
                    document.body
                )}
        </div>
    );
}
