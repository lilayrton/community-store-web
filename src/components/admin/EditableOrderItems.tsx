"use client";

import { useState } from "react";
import { updateOrderItemQuantity, removeOrderItem } from "@/actions/admin/order-actions";
import { Plus, Minus, Trash2, Loader2, PlusCircle, Package, AlertTriangle } from "lucide-react";
import AddProductToOrderModal from "./AddProductToOrderModal";

interface OrderItem {
    id: string;
    quantity: number;
    price: number | string;
    product: {
        id: string;
        name: string;
        isStockTracked: boolean;
        stock: number;
    };
}

const formatPrice = (value: number) =>
    value.toLocaleString("es-AR", { maximumFractionDigits: 0 });

export default function EditableOrderItems({
    orderId,
    items,
    initialTotal,
}: {
    orderId: string;
    items: OrderItem[];
    initialTotal: number;
}) {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loadingId, setLoadingId] = useState<string | null>(null);
    const [warning, setWarning] = useState<string | null>(null);

    const totalUnits = items.reduce((acc, item) => acc + item.quantity, 0);

    const handleQuantityChange = async (itemId: string, currentQty: number, delta: number) => {
        const newQty = currentQty + delta;
        if (newQty < 1) return;

        setLoadingId(itemId);
        setWarning(null);

        const result = await updateOrderItemQuantity(orderId, itemId, newQty);
        if (!result.success) {
            alert(result.error);
        } else {
            const warningMsg =
                "warning" in result ? (result as { warning?: string }).warning : undefined;
            if (warningMsg) setWarning(warningMsg);
        }

        setLoadingId(null);
    };

    const handleRemove = async (itemId: string) => {
        if (!confirm("¿Seguro que deseas eliminar este producto del pedido?")) return;

        setLoadingId(itemId);
        setWarning(null);

        const result = await removeOrderItem(orderId, itemId);
        if (!result.success) {
            alert(result.error);
        }

        setLoadingId(null);
    };

    return (
        <div className="premium-card rounded-2xl overflow-hidden">
            {/* Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.07] flex flex-wrap justify-between items-center gap-3">
                <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 flex items-center justify-center">
                        <Package className="w-4 h-4" />
                    </span>
                    <div>
                        <h2 className="font-display font-bold text-base sm:text-lg text-zinc-900 dark:text-zinc-50 leading-tight">
                            Detalle de Productos
                        </h2>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {items.length} {items.length === 1 ? "producto" : "productos"} ·{" "}
                            {totalUnits} {totalUnits === 1 ? "unidad" : "unidades"}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => setIsModalOpen(true)}
                    className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-indigo-500 dark:hover:bg-indigo-400 px-3.5 py-2 rounded-xl shadow-xs transition-all cursor-pointer"
                >
                    <PlusCircle className="w-4 h-4" />
                    Agregar producto
                </button>
            </div>

            {warning && (
                <div className="mx-4 sm:mx-6 mt-4 p-3 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-400/25 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{warning}</span>
                </div>
            )}

            {/* Mobile Card List (no horizontal overflow!) */}
            <div className="md:hidden divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                {items.map((item) => {
                    const unitPrice = Number(item.price);
                    const subtotal = item.quantity * unitPrice;
                    const isBusy = loadingId === item.id;

                    return (
                        <div key={item.id} className="p-4 space-y-3">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="font-semibold text-sm text-zinc-900 dark:text-white leading-snug">
                                        {item.product.name}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 mt-1">
                                        <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                                            ${formatPrice(unitPrice)} c/u
                                        </span>
                                        {item.product.isStockTracked && (
                                            <span
                                                className={`text-[11px] font-medium px-1.5 py-0.5 rounded-md ${
                                                    item.product.stock <= 0
                                                        ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                                                        : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400"
                                                }`}
                                            >
                                                Stock: {item.product.stock}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <span className="font-mono font-bold text-base text-zinc-900 dark:text-white tabular-nums shrink-0">
                                    ${formatPrice(subtotal)}
                                </span>
                            </div>

                            <div className="flex items-center justify-between gap-3 pt-1">
                                <div className="inline-flex items-center rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-white/[0.03] p-1">
                                    <button
                                        type="button"
                                        onClick={() => handleQuantityChange(item.id, item.quantity, -1)}
                                        disabled={item.quantity <= 1 || isBusy}
                                        className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-white/[0.08] disabled:opacity-40 transition-colors"
                                        aria-label="Restar cantidad"
                                    >
                                        <Minus className="w-4 h-4" />
                                    </button>
                                    <span className="w-9 text-center font-mono font-bold text-sm text-zinc-900 dark:text-white tabular-nums">
                                        {isBusy ? (
                                            <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                                        ) : (
                                            item.quantity
                                        )}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleQuantityChange(item.id, item.quantity, 1)}
                                        disabled={isBusy}
                                        className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-white/[0.08] disabled:opacity-40 transition-colors"
                                        aria-label="Sumar cantidad"
                                    >
                                        <Plus className="w-4 h-4" />
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => handleRemove(item.id)}
                                    disabled={isBusy}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 disabled:opacity-40 transition-colors"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Quitar
                                </button>
                            </div>
                        </div>
                    );
                })}
                {items.length === 0 && (
                    <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                        No hay productos en este pedido.
                    </div>
                )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm text-zinc-600 dark:text-zinc-400">
                    <thead className="bg-zinc-50/80 dark:bg-white/[0.02] text-zinc-500 dark:text-zinc-400 font-mono text-[11px] uppercase tracking-wider border-b border-zinc-200/70 dark:border-white/[0.06]">
                        <tr>
                            <th className="px-6 py-3.5">Producto</th>
                            <th className="px-6 py-3.5 w-44 text-center">Cantidad</th>
                            <th className="px-6 py-3.5 w-32 text-right">Unitario</th>
                            <th className="px-6 py-3.5 w-36 text-right">Subtotal</th>
                            <th className="px-6 py-3.5 w-16"></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                        {items.map((item) => {
                            const unitPrice = Number(item.price);
                            const subtotal = item.quantity * unitPrice;
                            const isBusy = loadingId === item.id;

                            return (
                                <tr
                                    key={item.id}
                                    className="hover:bg-zinc-50/70 dark:hover:bg-white/[0.02] transition-colors"
                                >
                                    <td className="px-6 py-4 font-semibold text-zinc-900 dark:text-white">
                                        <span>{item.product.name}</span>
                                        {item.product.isStockTracked && (
                                            <span
                                                className={`ml-2 inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                                    item.product.stock <= 0
                                                        ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                                                        : "bg-zinc-100 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400"
                                                }`}
                                            >
                                                Stock: {item.product.stock}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-center">
                                            <div className="inline-flex items-center rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-white/[0.03] p-0.5">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleQuantityChange(item.id, item.quantity, -1)
                                                    }
                                                    disabled={item.quantity <= 1 || isBusy}
                                                    className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-white/[0.08] text-zinc-500 dark:text-zinc-300 disabled:opacity-40 transition-colors cursor-pointer"
                                                >
                                                    <Minus className="w-3.5 h-3.5" />
                                                </button>
                                                <span className="w-8 text-center font-mono font-bold text-zinc-900 dark:text-white tabular-nums">
                                                    {isBusy ? (
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto" />
                                                    ) : (
                                                        item.quantity
                                                    )}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleQuantityChange(item.id, item.quantity, 1)
                                                    }
                                                    disabled={isBusy}
                                                    className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-white/[0.08] text-zinc-500 dark:text-zinc-300 disabled:opacity-40 transition-colors cursor-pointer"
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-right font-mono tabular-nums">
                                        ${formatPrice(unitPrice)}
                                    </td>
                                    <td className="px-6 py-4 text-right font-mono font-bold text-zinc-900 dark:text-white tabular-nums">
                                        ${formatPrice(subtotal)}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <button
                                            type="button"
                                            onClick={() => handleRemove(item.id)}
                                            disabled={isBusy}
                                            className="p-2 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-colors disabled:opacity-40 cursor-pointer"
                                            title="Eliminar producto"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                        {items.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-6 py-10 text-center text-zinc-500">
                                    No hay productos en este pedido.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Unified Total Footer */}
            <div className="px-4 sm:px-6 py-4 bg-zinc-50/90 dark:bg-white/[0.02] border-t border-zinc-200/80 dark:border-white/[0.07] flex items-center justify-between gap-4">
                <span className="font-mono text-xs font-semibold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                    Total Final
                </span>
                <span className="font-display text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white tabular-nums">
                    ${formatPrice(initialTotal)}
                </span>
            </div>

            {isModalOpen && (
                <AddProductToOrderModal
                    orderId={orderId}
                    onClose={() => setIsModalOpen(false)}
                    onWarning={(msg) => setWarning(msg)}
                />
            )}
        </div>
    );
}
