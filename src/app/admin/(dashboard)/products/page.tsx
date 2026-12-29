'use client';

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import PageHeader from "@/components/admin/PageHeader";
import {
    Search,
    Package,
    Pencil,
    X,
    ChevronLeft,
    ChevronRight,
    CheckCircle2,
    EyeOff,
    Layers,
    ImagePlus,
} from "lucide-react";
import {
    getAllSystemProducts,
    toggleProductActiveStatus,
    CatalogProduct,
} from "@/actions/admin/catalog-actions";
import EditProductModal from "@/components/admin/EditProductModal";

type StatusFilter = "all" | "active" | "inactive";

const PROVIDER_PALETTES = [
    {
        pill: "bg-indigo-500/10 text-indigo-700 ring-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-400/25",
        dot: "bg-indigo-500",
    },
    {
        pill: "bg-violet-500/10 text-violet-700 ring-violet-500/20 dark:text-violet-300 dark:ring-violet-400/25",
        dot: "bg-violet-500",
    },
    {
        pill: "bg-sky-500/10 text-sky-700 ring-sky-500/20 dark:text-sky-300 dark:ring-sky-400/25",
        dot: "bg-sky-500",
    },
    {
        pill: "bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-300 dark:ring-amber-400/25",
        dot: "bg-amber-500",
    },
    {
        pill: "bg-teal-500/10 text-teal-700 ring-teal-500/20 dark:text-teal-300 dark:ring-teal-400/25",
        dot: "bg-teal-500",
    },
    {
        pill: "bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:text-rose-300 dark:ring-rose-400/25",
        dot: "bg-rose-500",
    },
];

function getProviderStyle(provider?: string | null) {
    if (!provider) {
        return {
            pill: "bg-zinc-500/10 text-zinc-600 ring-zinc-500/20 dark:text-zinc-400 dark:ring-zinc-500/25",
            dot: "bg-zinc-400",
        };
    }
    let hash = 0;
    for (let i = 0; i < provider.length; i++) {
        hash = provider.charCodeAt(i) + ((hash << 5) - hash);
    }
    return PROVIDER_PALETTES[Math.abs(hash) % PROVIDER_PALETTES.length];
}

export default function ProductsPage() {
    const [products, setProducts] = useState<CatalogProduct[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
    const [toggling, setToggling] = useState<string | null>(null);
    const [editingProduct, setEditingProduct] = useState<CatalogProduct | null>(null);

    const [currentPage, setCurrentPage] = useState(1);
    const [totalProducts, setTotalProducts] = useState(0);
    const [activeCount, setActiveCount] = useState(0);
    const limit = 100;

    const isFirstLoad = useRef(true);

    useEffect(() => {
        if (isFirstLoad.current) {
            isFirstLoad.current = false;
            loadProducts(search, currentPage);
            return;
        }
        const timer = setTimeout(() => {
            loadProducts(search, currentPage);
        }, 250);
        return () => clearTimeout(timer);
    }, [search, currentPage]);

    const loadProducts = async (q: string, page: number) => {
        setLoading(true);
        try {
            const data = await getAllSystemProducts(q, page, limit);
            setProducts(data.products);
            setTotalProducts(data.total);
            setActiveCount(data.activeCount);
        } catch (error) {
            console.error("Error loading products:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleToggleStatus = async (id: string, currentStatus: boolean) => {
        setToggling(id);

        // Optimistic update
        setProducts((prev) =>
            prev.map((p) => (p.id === id ? { ...p, isActive: !currentStatus } : p))
        );
        setActiveCount((prev) => (currentStatus ? Math.max(0, prev - 1) : prev + 1));

        try {
            const result = await toggleProductActiveStatus(id, !currentStatus);
            if (!result.success) {
                setProducts((prev) =>
                    prev.map((p) => (p.id === id ? { ...p, isActive: currentStatus } : p))
                );
                setActiveCount((prev) => (currentStatus ? prev + 1 : Math.max(0, prev - 1)));
                alert("Error al actualizar el estado");
            }
        } catch {
            setProducts((prev) =>
                prev.map((p) => (p.id === id ? { ...p, isActive: currentStatus } : p))
            );
            setActiveCount((prev) => (currentStatus ? prev + 1 : Math.max(0, prev - 1)));
        } finally {
            setToggling(null);
        }
    };

    const visibleProducts = useMemo(() => {
        if (statusFilter === "active") return products.filter((p) => p.isActive);
        if (statusFilter === "inactive") return products.filter((p) => !p.isActive);
        return products;
    }, [products, statusFilter]);

    const inactiveCount = Math.max(0, totalProducts - activeCount);
    const totalPages = Math.max(1, Math.ceil(totalProducts / limit));
    const rangeStart = totalProducts === 0 ? 0 : (currentPage - 1) * limit + 1;
    const rangeEnd = Math.min(currentPage * limit, totalProducts);

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto">
            <PageHeader
                title="Catálogo de Productos"
                subtitle="Gestioná precios, proveedores y visibilidad de cada artículo en la tienda"
                actionLabel="Editor de Catálogo"
                actionHref="/admin/products/setup"
            />

            {/* Top Compact KPI Strip */}
            <div className="grid grid-cols-3 gap-3 md:gap-4 mb-6">
                <div className="premium-card animate-fade-up stagger-1 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
                            Total
                        </p>
                        <p className="font-mono tabular-nums text-xl md:text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {totalProducts.toLocaleString("es-AR")}
                        </p>
                    </div>
                    <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                        <Layers className="w-5 h-5" />
                    </div>
                </div>

                <div className="premium-card animate-fade-up stagger-2 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-600/80 dark:text-emerald-400/80">
                            Activos
                        </p>
                        <p className="font-mono tabular-nums text-xl md:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                            {activeCount.toLocaleString("es-AR")}
                        </p>
                    </div>
                    <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-5 h-5" />
                    </div>
                </div>

                <div className="premium-card animate-fade-up stagger-3 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
                            Ocultos
                        </p>
                        <p className="font-mono tabular-nums text-xl md:text-2xl font-bold text-zinc-600 dark:text-zinc-300 mt-0.5">
                            {inactiveCount.toLocaleString("es-AR")}
                        </p>
                    </div>
                    <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-500/10 text-zinc-500 dark:text-zinc-400">
                        <EyeOff className="w-5 h-5" />
                    </div>
                </div>
            </div>

            {/* Main Table Surface */}
            <div className="animate-fade-up stagger-2 rounded-2xl border border-zinc-200/80 bg-white/85 backdrop-blur-xl shadow-sm overflow-hidden flex flex-col dark:border-white/[0.07] dark:bg-[#0f111a]/80">
                {/* Sticky Glass Toolbar */}
                <div className="sticky top-0 z-10 p-4 border-b border-zinc-200/70 dark:border-white/[0.06] bg-white/90 dark:bg-[#0f111a]/90 backdrop-blur-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                    {/* Search Input */}
                    <div className="relative w-full md:max-w-md">
                        <Search
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
                            size={16}
                        />
                        <input
                            type="text"
                            placeholder="Buscar por nombre o proveedor..."
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full pl-10 pr-9 py-2 bg-zinc-50/80 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 text-sm transition-all"
                        />
                        {search && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch("");
                                    setCurrentPage(1);
                                }}
                                aria-label="Limpiar búsqueda"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/60 dark:hover:text-zinc-200 dark:hover:bg-white/10 transition-colors"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
                        {/* Status Filter Segmented Control */}
                        <div className="flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-100/70 p-1 dark:border-white/[0.07] dark:bg-white/[0.03]">
                            {(
                                [
                                    { id: "all", label: "Todos" },
                                    { id: "active", label: "Activos" },
                                    { id: "inactive", label: "Inactivos" },
                                ] as const
                            ).map((tab) => {
                                const selected = statusFilter === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setStatusFilter(tab.id)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                                            selected
                                                ? "bg-white text-zinc-900 shadow-xs dark:bg-indigo-500/20 dark:text-indigo-200"
                                                : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>

                        <Link
                            href="/admin/products/import-photos"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/25 bg-indigo-500/10 hover:bg-indigo-500/20 px-3 py-2 text-xs font-bold text-indigo-700 dark:text-indigo-300 transition-colors"
                        >
                            <ImagePlus className="w-3.5 h-3.5" />
                            Importar fotos (PDF)
                        </Link>
                    </div>
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                    {loading ? (
                        <div className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
                            {Array.from({ length: 7 }).map((_, idx) => (
                                <div
                                    key={idx}
                                    className="px-6 py-4 flex items-center justify-between gap-6 animate-pulse"
                                >
                                    <div className="flex items-center gap-3.5 flex-1">
                                        <div className="h-9 w-9 rounded-xl bg-zinc-200/70 dark:bg-white/[0.06]" />
                                        <div className="space-y-2 flex-1 max-w-xs">
                                            <div className="h-3.5 w-3/4 rounded bg-zinc-200/70 dark:bg-white/[0.06]" />
                                            <div className="h-2.5 w-1/2 rounded bg-zinc-100 dark:bg-white/[0.04]" />
                                        </div>
                                    </div>
                                    <div className="h-6 w-24 rounded-full bg-zinc-200/70 dark:bg-white/[0.06]" />
                                    <div className="h-5 w-20 rounded bg-zinc-200/70 dark:bg-white/[0.06]" />
                                    <div className="h-6 w-11 rounded-full bg-zinc-200/70 dark:bg-white/[0.06]" />
                                    <div className="h-8 w-16 rounded-lg bg-zinc-200/70 dark:bg-white/[0.06]" />
                                </div>
                            ))}
                        </div>
                    ) : visibleProducts.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 dark:bg-white/[0.05] text-zinc-400 mb-4">
                                <Package size={28} />
                            </div>
                            <p className="font-display font-semibold text-base text-zinc-800 dark:text-zinc-200">
                                No se encontraron productos
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                                Probá ajustar el texto de búsqueda o cambiar el filtro de estado.
                            </p>
                            {(search || statusFilter !== "all") && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch("");
                                        setStatusFilter("all");
                                        setCurrentPage(1);
                                    }}
                                    className="mt-4 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20 transition-colors"
                                >
                                    Limpiar filtros
                                </button>
                            )}
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm whitespace-nowrap border-collapse">
                            <thead>
                                <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-white/[0.02] font-mono text-[10px] uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                                    <th className="px-6 py-3.5 font-semibold">Producto</th>
                                    <th className="px-6 py-3.5 font-semibold">Proveedor</th>
                                    <th className="px-6 py-3.5 font-semibold text-right">Precio Venta</th>
                                    <th className="px-6 py-3.5 font-semibold text-center">Estado en Tienda</th>
                                    <th className="px-6 py-3.5 font-semibold text-right">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100/90 dark:divide-white/[0.05]">
                                {visibleProducts.map((product) => {
                                    const providerStyle = getProviderStyle(product.provider);
                                    return (
                                        <tr
                                            key={product.id}
                                            className={`group transition-colors duration-150 hover:bg-indigo-50/40 dark:hover:bg-indigo-500/[0.06] ${
                                                !product.isActive ? "opacity-60 hover:opacity-90" : ""
                                            }`}
                                        >
                                            {/* Product */}
                                            <td className="px-6 py-3.5">
                                                <div className="flex items-center gap-3.5">
                                                    <div
                                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                                                            product.isActive
                                                                ? "border-zinc-200/80 bg-zinc-50 text-zinc-500 group-hover:border-indigo-500/30 group-hover:bg-indigo-500/10 group-hover:text-indigo-600 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-400 dark:group-hover:text-indigo-300"
                                                                : "border-zinc-200/50 bg-zinc-100/60 text-zinc-400 dark:border-white/[0.05] dark:bg-white/[0.02]"
                                                        }`}
                                                    >
                                                        <Package size={16} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-indigo-700 dark:group-hover:text-white transition-colors">
                                                            {product.name}
                                                        </div>
                                                        <div className="flex items-center gap-2 mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                                            <span>
                                                                {product.packageType || "Unidad"}
                                                                {product.packageQuantity ? ` ×${product.packageQuantity}` : ""}
                                                            </span>
                                                            <span className="text-zinc-300 dark:text-zinc-700">·</span>
                                                            <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                                                                #{product.id.substring(0, 7)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Provider */}
                                            <td className="px-6 py-3.5">
                                                <span
                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ring-1 ring-inset ${providerStyle.pill}`}
                                                >
                                                    <span className={`h-1.5 w-1.5 rounded-full ${providerStyle.dot}`} />
                                                    {product.provider || "Sin Asignar"}
                                                </span>
                                            </td>

                                            {/* Price */}
                                            <td className="px-6 py-3.5 text-right">
                                                <div className="font-mono tabular-nums font-bold text-zinc-900 dark:text-white text-[15px]">
                                                    ${product.price.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                                                </div>
                                                {product.unitPrice ? (
                                                    <div className="font-mono tabular-nums text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                                                        ${product.unitPrice.toLocaleString("es-AR", { maximumFractionDigits: 0 })} c/u
                                                    </div>
                                                ) : (
                                                    <div className="font-mono text-[11px] text-zinc-300 dark:text-zinc-600 mt-0.5">
                                                        —
                                                    </div>
                                                )}
                                            </td>

                                            {/* Store Status */}
                                            <td className="px-6 py-3.5">
                                                <div className="flex items-center justify-center gap-2.5">
                                                    <button
                                                        type="button"
                                                        role="switch"
                                                        aria-checked={product.isActive}
                                                        onClick={() => handleToggleStatus(product.id, product.isActive)}
                                                        disabled={toggling === product.id}
                                                        className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-50 ${
                                                            product.isActive
                                                                ? "bg-emerald-500"
                                                                : "bg-zinc-300 dark:bg-zinc-700"
                                                        }`}
                                                    >
                                                        <span
                                                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                                                                product.isActive ? "translate-x-5" : "translate-x-1"
                                                            }`}
                                                        />
                                                    </button>
                                                    <span
                                                        className={`font-mono text-[10px] font-semibold uppercase tracking-wider w-14 text-left ${
                                                            product.isActive
                                                                ? "text-emerald-600 dark:text-emerald-400"
                                                                : "text-zinc-400 dark:text-zinc-500"
                                                        }`}
                                                    >
                                                        {product.isActive ? "Activo" : "Oculto"}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Actions */}
                                            <td className="px-6 py-3.5 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingProduct(product)}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold text-zinc-600 transition-all duration-150 hover:border-indigo-500/40 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:border-indigo-400/40 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-200"
                                                >
                                                    <Pencil size={12} />
                                                    Editar
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden flex flex-col divide-y divide-zinc-100 dark:divide-white/[0.06]">
                    {loading ? (
                        <div className="p-4 space-y-3 animate-pulse">
                            {Array.from({ length: 4 }).map((_, idx) => (
                                <div key={idx} className="h-24 rounded-xl bg-zinc-100 dark:bg-white/[0.04]" />
                            ))}
                        </div>
                    ) : visibleProducts.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-zinc-400 text-center">
                            <Package size={40} className="mb-3 opacity-40" />
                            <p className="font-medium text-zinc-600 dark:text-zinc-300">
                                No se encontraron productos.
                            </p>
                        </div>
                    ) : (
                        visibleProducts.map((product) => {
                            const providerStyle = getProviderStyle(product.provider);
                            return (
                                <div
                                    key={`mobile-${product.id}`}
                                    className={`p-4 transition-colors ${!product.isActive ? "opacity-65" : ""}`}
                                >
                                    <div className="flex justify-between items-start gap-3 mb-3">
                                        <div className="flex-1 min-w-0">
                                            <div className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                                                {product.name}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                                <span
                                                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ring-1 ring-inset ${providerStyle.pill}`}
                                                >
                                                    <span className={`h-1.5 w-1.5 rounded-full ${providerStyle.dot}`} />
                                                    {product.provider || "Sin Asignar"}
                                                </span>
                                                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                                    {product.packageType || "Unidad"}
                                                    {product.packageQuantity ? ` ×${product.packageQuantity}` : ""}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <div className="font-mono tabular-nums font-bold text-zinc-900 dark:text-white text-base">
                                                ${product.price.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                                            </div>
                                            <div className="font-mono tabular-nums text-[10px] text-zinc-400 mt-0.5">
                                                {product.unitPrice
                                                    ? `$${product.unitPrice.toLocaleString("es-AR", { maximumFractionDigits: 0 })} c/u`
                                                    : "—"}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between pt-3 border-t border-zinc-100 dark:border-white/[0.05]">
                                        <div className="flex items-center gap-2.5">
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={product.isActive}
                                                onClick={() => handleToggleStatus(product.id, product.isActive)}
                                                disabled={toggling === product.id}
                                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 ${
                                                    product.isActive
                                                        ? "bg-emerald-500"
                                                        : "bg-zinc-300 dark:bg-zinc-700"
                                                }`}
                                            >
                                                <span
                                                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                                        product.isActive ? "translate-x-5.5" : "translate-x-1"
                                                    }`}
                                                />
                                            </button>
                                            <span
                                                className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${
                                                    product.isActive
                                                        ? "text-emerald-600 dark:text-emerald-400"
                                                        : "text-zinc-400"
                                                }`}
                                            >
                                                {product.isActive ? "Activo" : "Oculto"}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setEditingProduct(product)}
                                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-200"
                                        >
                                            <Pencil size={12} />
                                            Editar
                                        </button>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Pagination Footer */}
                {totalProducts > 0 && (
                    <div className="px-5 py-3.5 border-t border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-white/[0.02] flex flex-col sm:flex-row justify-between items-center gap-3 text-xs">
                        <span className="font-mono text-zinc-500 dark:text-zinc-400">
                            Mostrando {rangeStart}–{rangeEnd} de {totalProducts.toLocaleString("es-AR")} productos
                        </span>

                        {totalProducts > limit && (
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                                    disabled={currentPage === 1 || loading}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-200/80 bg-white text-zinc-700 font-medium hover:border-indigo-500/30 hover:text-indigo-600 disabled:opacity-40 transition-colors dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300"
                                >
                                    <ChevronLeft size={14} />
                                    Anterior
                                </button>
                                <span className="font-mono text-zinc-500 dark:text-zinc-400 px-2">
                                    {currentPage} / {totalPages}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                                    disabled={currentPage >= totalPages || loading}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-200/80 bg-white text-zinc-700 font-medium hover:border-indigo-500/30 hover:text-indigo-600 disabled:opacity-40 transition-colors dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300"
                                >
                                    Siguiente
                                    <ChevronRight size={14} />
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {editingProduct && (
                <EditProductModal
                    product={editingProduct}
                    onClose={() => setEditingProduct(null)}
                    onSave={(updated) => {
                        setProducts((prev) =>
                            prev.map((p) => (p.id === updated.id ? updated : p))
                        );
                        setEditingProduct(null);
                    }}
                />
            )}
        </div>
    );
}
