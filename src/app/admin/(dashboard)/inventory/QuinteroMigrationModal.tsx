"use client";

import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import {
    getQuinteroMigrationPreview,
    applyQuinteroMigration,
    QuinteroMigrationRow,
    MigrationCatalogOption,
} from "@/actions/admin/quintero-actions";
import {
    X,
    Loader2,
    CheckSquare,
    Square,
    Search,
    FileSpreadsheet,
    CheckCircle2,
    Sparkles,
    PlusCircle,
    AlertTriangle,
} from "lucide-react";

interface QuinteroMigrationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

const formatARS = (val: number) =>
    Math.round(val).toLocaleString("es-AR", { maximumFractionDigits: 0 });

export default function QuinteroMigrationModal({
    isOpen,
    onClose,
    onSuccess,
}: QuinteroMigrationModalProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [isApplying, setIsApplying] = useState(false);
    const [rows, setRows] = useState<QuinteroMigrationRow[]>([]);
    const [catalogOptions, setCatalogOptions] = useState<MigrationCatalogOption[]>([]);
    const [filterText, setFilterText] = useState("");
    const [onlyWithStock, setOnlyWithStock] = useState(false);
    const [activePickerRow, setActivePickerRow] = useState<number | null>(null);
    const [pickerSearch, setPickerSearch] = useState("");
    const [resultBanner, setResultBanner] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        setIsLoading(true);
        setErrorMsg(null);
        setResultBanner(null);
        getQuinteroMigrationPreview()
            .then((preview) => {
                setRows(preview.rows);
                setCatalogOptions(preview.catalogOptions);
            })
            .catch(() => {
                setErrorMsg("No se pudo cargar la vista previa del Excel.");
            })
            .finally(() => setIsLoading(false));
    }, [isOpen]);

    const visibleRows = useMemo(() => {
        const q = filterText.trim().toLowerCase();
        return rows.filter((r) => {
            if (onlyWithStock && r.stock <= 0) return false;
            if (!q) return true;
            return (
                r.excelName.toLowerCase().includes(q) ||
                (r.matchedProductName || "").toLowerCase().includes(q) ||
                r.createName.toLowerCase().includes(q)
            );
        });
    }, [rows, filterText, onlyWithStock]);

    const pickerFilteredOptions = useMemo(() => {
        const q = pickerSearch.trim().toLowerCase();
        if (!q) return catalogOptions.slice(0, 60);
        return catalogOptions
            .filter(
                (o) =>
                    o.name.toLowerCase().includes(q) ||
                    o.category.toLowerCase().includes(q)
            )
            .slice(0, 60);
    }, [catalogOptions, pickerSearch]);

    const stats = useMemo(() => {
        const included = rows.filter((r) => r.included);
        const matched = included.filter((r) => Boolean(r.matchedProductId)).length;
        const toCreate = included.length - matched;
        const totalCapital = included.reduce(
            (sum, r) => sum + Math.max(0, r.stock) * Math.max(0, r.costPrice),
            0
        );
        return {
            includedCount: included.length,
            matched,
            toCreate,
            totalCapital,
        };
    }, [rows]);

    const updateRow = (
        rowIndex: number,
        patch: Partial<QuinteroMigrationRow>
    ) => {
        setRows((prev) =>
            prev.map((r) => (r.rowIndex === rowIndex ? { ...r, ...patch } : r))
        );
    };

    const handleApply = async () => {
        setIsApplying(true);
        setErrorMsg(null);
        const res = await applyQuinteroMigration(rows);
        setIsApplying(false);
        if (res.success) {
            setResultBanner(
                `¡Migración aplicada! ${res.updatedCount} productos vinculados y ${res.createdCount} nuevos creados.`
            );
            onSuccess();
            setTimeout(() => {
                onClose();
            }, 1100);
        } else {
            setErrorMsg(res.error || "Error al aplicar la migración.");
        }
    };

    if (!isOpen || typeof document === "undefined") return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-zinc-950/65 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="bg-white dark:bg-[#10121c] border border-zinc-200 dark:border-white/10 rounded-3xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="h-10 w-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <FileSpreadsheet className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white truncate">
                                Migración: STOCK QUINTERO 12 OCT
                            </h2>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                Revisá cada producto del Excel, vinculalo con su nombre real de la comunitaria (o editalo para crearlo) y confirmá.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Controls Bar */}
                <div className="px-5 py-3 border-b border-zinc-200/70 dark:border-white/10 bg-zinc-50/80 dark:bg-white/[0.02] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[220px]">
                        <div className="relative flex-1 max-w-xs">
                            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5 pointer-events-none" />
                            <input
                                type="text"
                                value={filterText}
                                onChange={(e) => setFilterText(e.target.value)}
                                placeholder="Filtrar fila del Excel..."
                                className="w-full pl-9 pr-3 py-1.5 text-sm rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => setOnlyWithStock((prev) => !prev)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                onlyWithStock
                                    ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                                    : "border-zinc-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-zinc-600 dark:text-zinc-300"
                            }`}
                        >
                            {onlyWithStock ? (
                                <CheckSquare className="w-3.5 h-3.5" />
                            ) : (
                                <Square className="w-3.5 h-3.5" />
                            )}
                            Solo con stock &gt; 0
                        </button>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-semibold">
                        <span className="text-zinc-500 dark:text-zinc-400">
                            Vinculados:{" "}
                            <strong className="text-emerald-600 dark:text-emerald-400">
                                {stats.matched}
                            </strong>
                        </span>
                        <span className="text-zinc-500 dark:text-zinc-400">
                            Nuevos:{" "}
                            <strong className="text-amber-600 dark:text-amber-400">
                                {stats.toCreate}
                            </strong>
                        </span>
                        <span className="font-mono text-zinc-700 dark:text-zinc-200 bg-white dark:bg-white/5 border border-zinc-200 dark:border-white/10 px-2.5 py-1 rounded-lg">
                            Capital: ${formatARS(stats.totalCapital)}
                        </span>
                    </div>
                </div>

                {/* Alerts */}
                {errorMsg && (
                    <div className="mx-5 mt-3 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        {errorMsg}
                    </div>
                )}
                {resultBanner && (
                    <div className="mx-5 mt-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        {resultBanner}
                    </div>
                )}

                {/* Body Table */}
                <div className="flex-1 overflow-y-auto">
                    {isLoading ? (
                        <div className="py-20 flex flex-col items-center justify-center gap-3 text-zinc-500">
                            <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
                            <p className="text-sm font-medium">
                                Cruzando los 67 productos del Excel con tu catálogo...
                            </p>
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm">
                            <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-[#161926] border-b border-zinc-200/80 dark:border-white/10 font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                                <tr>
                                    <th className="px-4 py-2.5 w-10">Inc.</th>
                                    <th className="px-3 py-2.5">Nombre en Excel</th>
                                    <th className="px-3 py-2.5">Producto en la Comunitaria</th>
                                    <th className="px-3 py-2.5 w-24 text-right">Stock</th>
                                    <th className="px-3 py-2.5 w-32 text-right">Costo ($)</th>
                                    <th className="px-4 py-2.5 w-32 text-right">Subtotal</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.06]">
                                {visibleRows.map((row) => {
                                    const rowTotal = Math.max(0, row.stock) * Math.max(0, row.costPrice);
                                    return (
                                        <tr
                                            key={row.rowIndex}
                                            className={`transition-colors ${
                                                row.included
                                                    ? "hover:bg-indigo-50/30 dark:hover:bg-indigo-500/[0.04]"
                                                    : "opacity-45 bg-zinc-50/50 dark:bg-white/[0.01]"
                                            }`}
                                        >
                                            <td className="px-4 py-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        updateRow(row.rowIndex, {
                                                            included: !row.included,
                                                        })
                                                    }
                                                    className={
                                                        row.included
                                                            ? "text-indigo-600 dark:text-indigo-400"
                                                            : "text-zinc-300 dark:text-zinc-600"
                                                    }
                                                >
                                                    {row.included ? (
                                                        <CheckSquare className="w-4 h-4" />
                                                    ) : (
                                                        <Square className="w-4 h-4" />
                                                    )}
                                                </button>
                                            </td>

                                            <td className="px-3 py-2.5 font-medium text-zinc-700 dark:text-zinc-300">
                                                {row.excelName}
                                            </td>

                                            <td className="px-3 py-2.5">
                                                {row.matchedProductId ? (
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                                            <Sparkles className="w-3 h-3 shrink-0" />
                                                            {row.matchedProductName}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setActivePickerRow(row.rowIndex);
                                                                setPickerSearch(row.excelName.split(" ")[0] || "");
                                                            }}
                                                            className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                                                        >
                                                            Cambiar
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                updateRow(row.rowIndex, {
                                                                    matchedProductId: null,
                                                                    matchedProductName: null,
                                                                })
                                                            }
                                                            className="text-[11px] font-semibold text-zinc-400 hover:text-amber-600"
                                                        >
                                                            Crear nuevo
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center gap-2">
                                                        <input
                                                            type="text"
                                                            value={row.createName}
                                                            onChange={(e) =>
                                                                updateRow(row.rowIndex, {
                                                                    createName: e.target.value,
                                                                })
                                                            }
                                                            placeholder="Nombre nuevo en comunitaria..."
                                                            className="flex-1 min-w-[160px] px-2.5 py-1 text-xs font-semibold rounded-lg border border-amber-400/50 bg-amber-50/40 dark:bg-amber-500/10 text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setActivePickerRow(row.rowIndex);
                                                                setPickerSearch(row.excelName.split(" ")[0] || "");
                                                            }}
                                                            className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20"
                                                        >
                                                            <Search className="w-3 h-3" />
                                                            Vincular
                                                        </button>
                                                    </div>
                                                )}
                                            </td>

                                            <td className="px-3 py-2.5 text-right">
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={row.stock}
                                                    onChange={(e) =>
                                                        updateRow(row.rowIndex, {
                                                            stock: Math.max(0, parseInt(e.target.value) || 0),
                                                        })
                                                    }
                                                    className="w-20 text-right font-mono font-bold text-sm px-2 py-1 rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                                />
                                            </td>

                                            <td className="px-3 py-2.5 text-right">
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={row.costPrice}
                                                    onChange={(e) =>
                                                        updateRow(row.rowIndex, {
                                                            costPrice: Math.max(0, parseFloat(e.target.value) || 0),
                                                        })
                                                    }
                                                    className="w-28 text-right font-mono font-semibold text-sm px-2 py-1 rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                                />
                                            </td>

                                            <td className="px-4 py-2.5 text-right font-mono text-xs font-bold text-zinc-700 dark:text-zinc-200">
                                                ${formatARS(rowTotal)}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Footer */}
                <div className="px-5 py-4 border-t border-zinc-200/80 dark:border-white/10 bg-zinc-50/80 dark:bg-white/[0.02] flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Los productos vinculados pasarán a tener seguimiento de stock en Quintero y se actualizarán con este stock y costo.
                    </p>
                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs font-bold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 transition-colors"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            disabled={isLoading || isApplying || stats.includedCount === 0}
                            onClick={handleApply}
                            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-xs sm:text-sm font-bold text-white shadow-md shadow-emerald-500/25 disabled:opacity-40 transition-all inline-flex items-center gap-2"
                        >
                            {isApplying ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Aplicando...
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 className="w-4 h-4" />
                                    Aplicar Migración ({stats.includedCount})
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* Secondary Catalog Product Picker Sub-Modal */}
            {activePickerRow !== null && (
                <div
                    className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-zinc-950/60"
                    onClick={() => setActivePickerRow(null)}
                >
                    <div
                        className="bg-white dark:bg-[#141724] border border-zinc-200 dark:border-white/15 rounded-2xl shadow-2xl w-full max-w-lg max-h-[75vh] flex flex-col overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-4 py-3 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
                            <div>
                                <h4 className="font-bold text-sm text-zinc-900 dark:text-white">
                                    Vincular producto del catálogo
                                </h4>
                                <p className="text-xs text-zinc-500">
                                    Fila Excel:{" "}
                                    <strong>
                                        {rows.find((r) => r.rowIndex === activePickerRow)?.excelName}
                                    </strong>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActivePickerRow(null)}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-3 border-b border-zinc-200 dark:border-white/10">
                            <div className="relative">
                                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
                                <input
                                    type="text"
                                    autoFocus
                                    value={pickerSearch}
                                    onChange={(e) => setPickerSearch(e.target.value)}
                                    placeholder="Buscá el nombre real en la comunitaria..."
                                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.06]">
                            <button
                                type="button"
                                onClick={() => {
                                    updateRow(activePickerRow, {
                                        matchedProductId: null,
                                        matchedProductName: null,
                                    });
                                    setActivePickerRow(null);
                                }}
                                className="w-full px-4 py-3 text-left flex items-center gap-2.5 text-xs font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-50/70 dark:hover:bg-amber-500/10"
                            >
                                <PlusCircle className="w-4 h-4" />
                                No vincular — crear producto nuevo con nombre personalizado
                            </button>

                            {pickerFilteredOptions.map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => {
                                        updateRow(activePickerRow, {
                                            matchedProductId: opt.id,
                                            matchedProductName: opt.name,
                                            included: true,
                                        });
                                        setActivePickerRow(null);
                                    }}
                                    className="w-full px-4 py-2.5 text-left hover:bg-indigo-50/60 dark:hover:bg-indigo-500/10 flex items-center justify-between gap-2"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                                            {opt.name}
                                        </p>
                                        <p className="text-[11px] text-zinc-500">
                                            {opt.category}
                                            {opt.packageType ? ` · ${opt.packageType}` : ""}
                                            {opt.packageQuantity && opt.packageQuantity > 1
                                                ? ` ×${opt.packageQuantity}`
                                                : ""}
                                        </p>
                                    </div>
                                    <span className="font-mono text-xs text-zinc-400 shrink-0">
                                        Stock: {opt.currentStock}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>,
        document.body
    );
}
