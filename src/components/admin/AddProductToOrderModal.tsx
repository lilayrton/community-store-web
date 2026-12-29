"use client";

import { useState, useEffect } from "react";
import { getProductsForOrder, addOrderItemToOrder } from "@/actions/admin/order-actions";
import { X, Search, Loader2, Plus } from "lucide-react";

export default function AddProductToOrderModal({
    orderId,
    onClose,
    onWarning,
}: {
    orderId: string;
    onClose: () => void;
    onWarning: (msg: string) => void;
}) {
    const [query, setQuery] = useState("");
    const [products, setProducts] = useState<any[]>([]);
    const [loadingSearch, setLoadingSearch] = useState(false);
    const [addingId, setAddingId] = useState<string | null>(null);

    useEffect(() => {
        const fetchProducts = async () => {
            setLoadingSearch(true);
            const res = await getProductsForOrder(query);
            if (res.success) {
                setProducts(res.products || []);
            }
            setLoadingSearch(false);
        };

        const debounce = setTimeout(fetchProducts, 300);
        return () => clearTimeout(debounce);
    }, [query]);

    const handleAdd = async (productId: string) => {
        setAddingId(productId);
        const res = await addOrderItemToOrder(orderId, productId, 1);

        if (!res.success) {
            alert(res.error);
        } else {
            const warningMsg = "warning" in res ? (res as { warning?: string }).warning : undefined;
            if (warningMsg) onWarning(warningMsg);
            onClose();
        }
        setAddingId(null);
    };

    return (
        <div
            className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-xs"
            onClick={onClose}
        >
            <div
                className="bg-white dark:bg-[#11131c] border border-zinc-200 dark:border-white/[0.08] rounded-t-3xl sm:rounded-2xl shadow-2xl max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-white/[0.07] flex justify-between items-center">
                    <div>
                        <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                            Agregar producto al pedido
                        </h2>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            Buscá y sumá ítems al catálogo del pedido
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06] rounded-xl transition-colors cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="px-5 py-3.5 border-b border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-white/[0.02]">
                    <div className="relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                        <input
                            type="text"
                            placeholder="Buscar productos por nombre..."
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-[#0b0d14] border border-zinc-200 dark:border-white/[0.1] rounded-xl outline-none focus:border-indigo-500 text-zinc-900 dark:text-white"
                        />
                    </div>
                </div>

                <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-2.5">
                    {loadingSearch ? (
                        <div className="flex justify-center items-center py-12">
                            <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
                        </div>
                    ) : products.length === 0 ? (
                        <div className="text-center py-12 text-sm text-zinc-500 dark:text-zinc-400">
                            No se encontraron productos.
                        </div>
                    ) : (
                        products.map((p) => (
                            <div
                                key={p.id}
                                className="flex items-center justify-between gap-3 p-3.5 border border-zinc-200/80 dark:border-white/[0.07] rounded-xl hover:border-indigo-400/50 transition-colors bg-white dark:bg-white/[0.02]"
                            >
                                <div className="min-w-0">
                                    <p className="font-semibold text-sm text-zinc-900 dark:text-white truncate">
                                        {p.name}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                                        <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                            $
                                            {Number(p.price).toLocaleString("es-AR", {
                                                maximumFractionDigits: 0,
                                            })}
                                        </span>
                                        {p.isStockTracked ? (
                                            <span
                                                className={`px-2 py-0.5 rounded-md font-medium ${
                                                    p.stock > 0
                                                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                                        : "bg-rose-500/10 text-rose-700 dark:text-rose-400"
                                                }`}
                                            >
                                                Stock: {p.stock}
                                            </span>
                                        ) : (
                                            <span className="px-2 py-0.5 bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400 rounded-md">
                                                Sin control de stock
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleAdd(p.id)}
                                    disabled={addingId === p.id}
                                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                    {addingId === p.id ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <Plus className="w-4 h-4" />
                                    )}
                                    Agregar
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
