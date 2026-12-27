"use client";

import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
    X,
    Search,
    Loader2,
    PackagePlus,
    History,
    CheckSquare,
    Square,
    ArrowLeft,
    Layers,
    ChevronRight,
} from "lucide-react";
import { CatalogProduct } from "@/actions/admin/catalog-actions";
import {
    getAvailableProvidersSummary,
    getProviderImportOptions,
    ProviderSummaryItem,
    ProviderSnapshotOption,
} from "@/actions/admin/provider-import-actions";

interface ImportProviderModalProps {
    existingProductIds: Set<string>;
    onImport: (productsToImport: CatalogProduct[]) => void;
    onClose: () => void;
}

export default function ImportProviderModal({
    existingProductIds,
    onImport,
    onClose,
}: ImportProviderModalProps) {
    const [providers, setProviders] = useState<ProviderSummaryItem[]>([]);
    const [loadingProviders, setLoadingProviders] = useState(true);
    const [providerSearch, setProviderSearch] = useState("");

    // Step 2: Selected Provider
    const [selectedProvider, setSelectedProvider] = useState<string | null>(null);
    const [loadingOptions, setLoadingOptions] = useState(false);
    const [snapshots, setSnapshots] = useState<ProviderSnapshotOption[]>([]);
    const [allProducts, setAllProducts] = useState<CatalogProduct[]>([]);
    const [selectedVersion, setSelectedVersion] = useState<string>("all"); // "all" or snapshot.id
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    useEffect(() => {
        getAvailableProvidersSummary()
            .then(setProviders)
            .finally(() => setLoadingProviders(false));
    }, []);

    const handlePickProvider = async (providerName: string) => {
        setSelectedProvider(providerName);
        setLoadingOptions(true);
        setSelectedVersion("all");
        try {
            const data = await getProviderImportOptions(providerName);
            setSnapshots(data.snapshots);
            setAllProducts(data.allProducts);

            // Default to latest snapshot if available, otherwise "all"
            if (data.snapshots.length > 0) {
                const latest = data.snapshots[0];
                setSelectedVersion(latest.id);
                const preselect = new Set(
                    latest.productIds.filter((id) => !existingProductIds.has(id))
                );
                setSelectedIds(preselect);
            } else {
                setSelectedVersion("all");
                const preselect = new Set(
                    data.allProducts
                        .filter((p) => !existingProductIds.has(p.id))
                        .map((p) => p.id)
                );
                setSelectedIds(preselect);
            }
        } finally {
            setLoadingOptions(false);
        }
    };

    // Products shown for the active version ("all" or specific historical snapshot)
    const versionProducts = useMemo(() => {
        if (selectedVersion === "all") return allProducts;
        const snap = snapshots.find((s) => s.id === selectedVersion);
        if (!snap) return allProducts;

        const map = new Map(allProducts.map((p) => [p.id, p]));
        return snap.productIds
            .map((id) => map.get(id))
            .filter((p): p is CatalogProduct => Boolean(p));
    }, [selectedVersion, snapshots, allProducts]);

    const handleVersionChange = (versionId: string) => {
        setSelectedVersion(versionId);
        let list: CatalogProduct[] = allProducts;
        if (versionId !== "all") {
            const snap = snapshots.find((s) => s.id === versionId);
            if (snap) {
                const map = new Map(allProducts.map((p) => [p.id, p]));
                list = snap.productIds
                    .map((id) => map.get(id))
                    .filter((p): p is CatalogProduct => Boolean(p));
            }
        }
        setSelectedIds(
            new Set(list.filter((p) => !existingProductIds.has(p.id)).map((p) => p.id))
        );
    };

    const toggleProduct = (id: string) => {
        if (existingProductIds.has(id)) return;
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const selectableInVersion = useMemo(
        () => versionProducts.filter((p) => !existingProductIds.has(p.id)),
        [versionProducts, existingProductIds]
    );

    const allSelected =
        selectableInVersion.length > 0 &&
        selectableInVersion.every((p) => selectedIds.has(p.id));

    const handleToggleAll = () => {
        if (allSelected) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(selectableInVersion.map((p) => p.id)));
        }
    };

    const handleConfirmImport = () => {
        const chosen = versionProducts.filter(
            (p) => selectedIds.has(p.id) && !existingProductIds.has(p.id)
        );
        if (chosen.length === 0) return;
        onImport(chosen);
        onClose();
    };

    const filteredProviders = useMemo(() => {
        const q = providerSearch.trim().toLowerCase();
        if (!q) return providers;
        return providers.filter((p) => p.provider.toLowerCase().includes(q));
    }, [providers, providerSearch]);

    if (typeof document === "undefined") return null;

    return createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="animate-fade-up flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-2xl dark:border-white/10 dark:bg-[#11131d]">
                {/* Header */}
                <div className="flex items-center justify-between gap-3 border-b border-zinc-200/70 bg-zinc-50/80 px-5 py-4 dark:border-white/[0.07] dark:bg-white/[0.02]">
                    <div className="flex items-center gap-3 min-w-0">
                        {selectedProvider && (
                            <button
                                type="button"
                                onClick={() => setSelectedProvider(null)}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200/80 bg-white text-zinc-600 hover:text-indigo-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
                            >
                                <ArrowLeft className="w-4 h-4" />
                            </button>
                        )}
                        <div className="min-w-0">
                            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2 truncate">
                                <PackagePlus className="w-5 h-5 text-indigo-500 shrink-0" />
                                {selectedProvider
                                    ? `Importar ${selectedProvider}`
                                    : "Importar Proveedor"}
                            </h2>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                {selectedProvider
                                    ? "Elegí una versión guardada o todos sus productos"
                                    : "Traé un bloque entero de productos de cualquier proveedor"}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                {!selectedProvider ? (
                    <div className="flex flex-1 flex-col overflow-hidden p-4 space-y-3">
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                            <input
                                type="text"
                                autoFocus
                                value={providerSearch}
                                onChange={(e) => setProviderSearch(e.target.value)}
                                placeholder="Buscar proveedor (ej. Arcor, Tabaco, Quintero)..."
                                className="w-full rounded-xl border border-zinc-200/80 bg-zinc-50/80 pl-10 pr-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                            />
                        </div>

                        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.05] rounded-xl border border-zinc-200/70 dark:border-white/[0.06]">
                            {loadingProviders ? (
                                <div className="flex items-center justify-center py-14 text-zinc-400 gap-2 text-sm">
                                    <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                                    Cargando proveedores...
                                </div>
                            ) : filteredProviders.length === 0 ? (
                                <div className="py-14 text-center text-xs text-zinc-500">
                                    No se encontraron proveedores guardados.
                                </div>
                            ) : (
                                filteredProviders.map((item) => (
                                    <button
                                        key={item.provider}
                                        type="button"
                                        onClick={() => handlePickProvider(item.provider)}
                                        className="group flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-indigo-50/50 dark:hover:bg-indigo-500/10"
                                    >
                                        <div className="min-w-0">
                                            <p className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 group-hover:text-indigo-700 dark:group-hover:text-indigo-200 truncate">
                                                {item.provider}
                                            </p>
                                            <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-400">
                                                <span className="inline-flex items-center gap-1">
                                                    <Layers className="w-3 h-3" />
                                                    {item.totalProducts} productos
                                                </span>
                                                {item.snapshotsCount > 0 && (
                                                    <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                                                        · <History className="w-3 h-3" />
                                                        {item.snapshotsCount}{" "}
                                                        {item.snapshotsCount === 1
                                                            ? "versión guardada"
                                                            : "versiones guardadas"}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="flex flex-1 flex-col overflow-hidden p-4 space-y-3">
                            {loadingOptions ? (
                                <div className="flex items-center justify-center py-16 text-zinc-400 gap-2 text-sm">
                                    <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                                    Cargando productos de {selectedProvider}...
                                </div>
                            ) : (
                                <>
                                    {/* Version Selector */}
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                                            <History className="w-4 h-4 text-indigo-500 shrink-0" />
                                            <select
                                                value={selectedVersion}
                                                onChange={(e) => handleVersionChange(e.target.value)}
                                                className="flex-1 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-900 outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                                            >
                                                {snapshots.map((s) => (
                                                    <option key={s.id} value={s.id} className="text-zinc-900">
                                                        Versión del{" "}
                                                        {new Date(s.createdAt).toLocaleDateString("es-AR")}
                                                        {s.cycleName ? ` (${s.cycleName})` : ""} · {s.itemCount}{" "}
                                                        prod.
                                                    </option>
                                                ))}
                                                <option value="all" className="text-zinc-900">
                                                    Todos los productos de {selectedProvider} ({allProducts.length})
                                                </option>
                                            </select>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={handleToggleAll}
                                            disabled={selectableInVersion.length === 0}
                                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white px-3 py-2 text-xs font-semibold text-zinc-600 hover:text-indigo-600 disabled:opacity-40 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
                                        >
                                            {allSelected ? (
                                                <CheckSquare className="w-3.5 h-3.5 text-indigo-500" />
                                            ) : (
                                                <Square className="w-3.5 h-3.5" />
                                            )}
                                            {allSelected ? "Deseleccionar" : "Seleccionar todos"}
                                        </button>
                                    </div>

                                    {/* Product Checklist */}
                                    <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.05] rounded-xl border border-zinc-200/70 dark:border-white/[0.06]">
                                        {versionProducts.map((p) => {
                                            const alreadyInCanvas = existingProductIds.has(p.id);
                                            const checked = selectedIds.has(p.id);

                                            return (
                                                <label
                                                    key={p.id}
                                                    onClick={() => toggleProduct(p.id)}
                                                    className={`flex items-center justify-between gap-3 px-4 py-2.5 text-xs transition-colors ${
                                                        alreadyInCanvas
                                                            ? "opacity-50 cursor-not-allowed bg-zinc-50/60 dark:bg-white/[0.01]"
                                                            : "cursor-pointer hover:bg-indigo-50/40 dark:hover:bg-indigo-500/[0.06]"
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        {alreadyInCanvas ? (
                                                            <CheckSquare className="w-4 h-4 text-zinc-400 shrink-0" />
                                                        ) : checked ? (
                                                            <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                                        ) : (
                                                            <Square className="w-4 h-4 text-zinc-300 dark:text-zinc-600 shrink-0" />
                                                        )}
                                                        <div className="min-w-0">
                                                            <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                                                {p.name}
                                                            </p>
                                                            <p className="font-mono text-[10px] text-zinc-400">
                                                                {p.packageType || "Unidad"}
                                                                {p.packageQuantity && p.packageQuantity > 1
                                                                    ? ` ×${p.packageQuantity}`
                                                                    : ""}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2 shrink-0">
                                                        {alreadyInCanvas && (
                                                            <span className="rounded-full bg-zinc-200/70 dark:bg-white/[0.08] px-2 py-0.5 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                                                                Ya en lienzo
                                                            </span>
                                                        )}
                                                        <span className="font-mono tabular-nums font-bold text-zinc-800 dark:text-zinc-200">
                                                            ${p.price.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                                                        </span>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="flex items-center justify-between gap-3 border-t border-zinc-200/70 bg-zinc-50/70 px-5 py-3.5 dark:border-white/[0.07] dark:bg-white/[0.02]">
                            <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                                {selectedIds.size} seleccionados para importar
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmImport}
                                    disabled={selectedIds.size === 0}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 px-4 py-2 text-xs font-bold text-white shadow-md shadow-indigo-500/20 disabled:opacity-40"
                                >
                                    <PackagePlus className="w-4 h-4" />
                                    Importar {selectedIds.size} productos
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>,
        document.body
    );
}
