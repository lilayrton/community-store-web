"use client";

import { useState, useEffect, useTransition, Fragment } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ChevronDown,
    Eye,
    Copy,
    Check,
    Package,
    Loader2,
    Calendar,
    Trash2,
    AlertTriangle,
    X,
} from "lucide-react";
import OrderStatusSelect from "@/components/admin/OrderStatusSelect";
import DeleteOrderButton from "@/components/admin/DeleteOrderButton";
import {
    getOrderItemsPreview,
    removeOrderItem,
    OrderItemPreview,
} from "@/actions/admin/order-actions";

export interface SerializedOrderRow {
    id: string;
    createdAt: string;
    status: string;
    total: number;
    store: string;
    customerName: string;
    customerEmail: string | null;
    itemsCount: number;
}

interface OrdersTableClientProps {
    orders: SerializedOrderRow[];
}

type CachedPreview = {
    items: OrderItemPreview[];
    total: number;
};

function formatShortPackage(type: string | null, qty: number | null) {
    if (!type) return "";
    const short =
        type === "Display"
            ? "Disp"
            : type === "Fraccion"
            ? "Frac"
            : type === "Unidad"
            ? "Uni"
            : type === "Bolsa"
            ? "Bol"
            : type === "Carton"
            ? "Cart"
            : type;
    return qty && qty > 1 ? `${short} ×${qty}` : short;
}

export default function OrdersTableClient({ orders: initialOrders }: OrdersTableClientProps) {
    const router = useRouter();
    const [orders, setOrders] = useState<SerializedOrderRow[]>(initialOrders);

    useEffect(() => {
        setOrders(initialOrders);
    }, [initialOrders]);
    const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
    const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());
    const [cache, setCache] = useState<Record<string, CachedPreview>>({});
    const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
    const [itemToDelete, setItemToDelete] = useState<{
        order: SerializedOrderRow;
        item: OrderItemPreview;
    } | null>(null);
    const [isDeletingItem, startDeleteTransition] = useTransition();

    const handleConfirmDeleteItem = () => {
        if (!itemToDelete) return;
        const { order, item } = itemToDelete;

        startDeleteTransition(async () => {
            const res = await removeOrderItem(order.id, item.id);
            if (!res.success) {
                alert(res.error || "No se pudo eliminar el producto del pedido.");
                return;
            }

            // Update local cache and order row totals immediately
            setCache((prev) => {
                const current = prev[order.id];
                if (!current) return prev;
                const nextItems = current.items.filter((i) => i.id !== item.id);
                const nextTotal = nextItems.reduce((sum, i) => sum + i.subtotal, 0);
                return {
                    ...prev,
                    [order.id]: { items: nextItems, total: nextTotal },
                };
            });

            setOrders((prev) =>
                prev.map((o) => {
                    if (o.id !== order.id) return o;
                    return {
                        ...o,
                        total: Math.max(0, o.total - item.subtotal),
                        itemsCount: Math.max(0, o.itemsCount - 1),
                    };
                })
            );

            setItemToDelete(null);
            router.refresh();
        });
    };

    const handleToggleExpand = async (orderId: string) => {
        const isCurrentlyExpanded = expandedIds.has(orderId);

        if (isCurrentlyExpanded) {
            setExpandedIds((prev) => {
                const next = new Set(prev);
                next.delete(orderId);
                return next;
            });
            return;
        }

        // Open immediately
        setExpandedIds((prev) => new Set(prev).add(orderId));

        // If already cached in memory, return instantaneously (0ms)
        if (cache[orderId]) return;

        // Otherwise lazy-load just this order's items
        setLoadingIds((prev) => new Set(prev).add(orderId));
        try {
            const res = await getOrderItemsPreview(orderId);
            if (res.success && res.items) {
                setCache((prev) => ({
                    ...prev,
                    [orderId]: {
                        items: res.items!,
                        total: res.total ?? 0,
                    },
                }));
            }
        } finally {
            setLoadingIds((prev) => {
                const next = new Set(prev);
                next.delete(orderId);
                return next;
            });
        }
    };

    const handleCopySummary = async (order: SerializedOrderRow, preview: CachedPreview) => {
        const lines = preview.items.map(
            (i) =>
                `• ${i.quantity}x ${i.productName} — $${i.subtotal.toLocaleString("es-AR", {
                    maximumFractionDigits: 0,
                })}`
        );
        const text = `*Resumen Pedido #${order.id.slice(-6).toUpperCase()}* (${order.customerName})\n\n${lines.join(
            "\n"
        )}\n\n*Total: $${order.total.toLocaleString("es-AR", { maximumFractionDigits: 0 })}*`;

        try {
            await navigator.clipboard.writeText(text);
            setCopiedOrderId(order.id);
            setTimeout(() => setCopiedOrderId(null), 2000);
        } catch {
            alert("No se pudo copiar el resumen.");
        }
    };

    const renderStoreBadge = (store: string) => {
        if (store === "alsina") {
            return (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-semibold text-orange-700 dark:text-orange-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                    Alsina
                </span>
            );
        }
        if (store === "malabia") {
            return (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
                    Malabia
                </span>
            );
        }
        return <span className="text-xs text-zinc-400 capitalize">{store}</span>;
    };

    const renderExpandedContent = (order: SerializedOrderRow) => {
        const isLoading = loadingIds.has(order.id);
        const preview = cache[order.id];

        if (isLoading || !preview) {
            return (
                <div className="space-y-2.5 py-2 animate-pulse">
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                        Cargando productos del pedido...
                    </div>
                    <div className="h-8 w-full rounded-lg bg-zinc-200/60 dark:bg-white/[0.04]" />
                    <div className="h-8 w-5/6 rounded-lg bg-zinc-200/50 dark:bg-white/[0.03]" />
                </div>
            );
        }

        if (preview.items.length === 0) {
            return (
                <p className="text-xs text-zinc-500 py-2">
                    Este pedido no tiene productos cargados.
                </p>
            );
        }

        return (
            <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400 flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-indigo-500" />
                        Productos pedidos ({preview.items.length})
                    </span>
                    <button
                        type="button"
                        onClick={() => handleCopySummary(order, preview)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-600 hover:border-indigo-500/30 hover:text-indigo-600 transition-colors dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
                    >
                        {copiedOrderId === order.id ? (
                            <>
                                <Check className="w-3 h-3 text-emerald-500" />
                                ¡Copiado!
                            </>
                        ) : (
                            <>
                                <Copy className="w-3 h-3" />
                                Copiar resumen
                            </>
                        )}
                    </button>
                </div>

                <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.06] rounded-xl border border-zinc-200/70 bg-white/80 dark:border-white/[0.07] dark:bg-[#0b0d14]/70 overflow-hidden">
                    {preview.items.map((item) => {
                        const pkg = formatShortPackage(item.packageType, item.packageQuantity);
                        return (
                            <div
                                key={item.id}
                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                            >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    <span className="inline-flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded-md bg-indigo-500/10 px-1.5 font-mono font-bold text-indigo-600 dark:text-indigo-300">
                                        {item.quantity}×
                                    </span>
                                    <div className="min-w-0">
                                        <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                            {item.productName}
                                        </p>
                                        <p className="text-[11px] text-zinc-400 font-mono">
                                            ${item.price.toLocaleString("es-AR", { maximumFractionDigits: 0 })} c/u
                                            {pkg ? ` · ${pkg}` : ""}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                    <div className="font-mono tabular-nums font-bold text-zinc-900 dark:text-white text-sm">
                                        ${item.subtotal.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setItemToDelete({ order, item })}
                                        title="Quitar producto del pedido"
                                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}

                    {/* Sum Total Footer */}
                    <div className="flex items-center justify-between bg-zinc-50/90 dark:bg-white/[0.03] px-3.5 py-2.5">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                            Suma productos
                        </span>
                        <span className="font-mono tabular-nums text-sm font-bold text-indigo-600 dark:text-indigo-400">
                            ${preview.total.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                        </span>
                    </div>
                </div>
            </div>
        );
    };

    if (orders.length === 0) {
        return (
            <div className="rounded-2xl border border-zinc-200/80 bg-white/85 p-14 text-center text-zinc-500 dark:border-white/[0.07] dark:bg-[#0f111a]/80 dark:text-zinc-400">
                No hay pedidos registrados para este filtro.
            </div>
        );
    }

    return (
        <div className="animate-fade-up stagger-2 rounded-2xl border border-zinc-200/80 bg-white/85 backdrop-blur-xl shadow-sm overflow-hidden dark:border-white/[0.07] dark:bg-[#0f111a]/80">
            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead>
                        <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-white/[0.02] font-mono text-[10px] uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                            <th className="px-5 py-3.5 font-semibold">Pedido</th>
                            <th className="px-5 py-3.5 font-semibold">Cliente</th>
                            <th className="px-5 py-3.5 font-semibold">Fecha</th>
                            <th className="px-5 py-3.5 font-semibold text-right">Total</th>
                            <th className="px-5 py-3.5 font-semibold">Estado</th>
                            <th className="px-5 py-3.5 font-semibold text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100/90 dark:divide-white/[0.05]">
                        {orders.map((order) => {
                            const isExpanded = expandedIds.has(order.id);
                            return (
                                <Fragment key={order.id}>
                                    <tr
                                        className={`group transition-colors hover:bg-indigo-50/40 dark:hover:bg-indigo-500/[0.06] ${
                                            order.status === "CANCELLED" ? "opacity-55" : ""
                                        } ${isExpanded ? "bg-indigo-50/30 dark:bg-indigo-500/[0.05]" : ""}`}
                                    >
                                        <td className="px-5 py-3.5">
                                            <div className="font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                                #{order.id.slice(-6).toUpperCase()}
                                            </div>
                                            <div className="mt-1">{renderStoreBadge(order.store)}</div>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                                {order.customerName}
                                            </div>
                                            <div className="text-xs text-zinc-400 mt-0.5">
                                                {order.customerEmail || "Sin email"}
                                            </div>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <div className="font-mono text-xs text-zinc-700 dark:text-zinc-300">
                                                {new Date(order.createdAt).toLocaleDateString("es-AR", {
                                                    timeZone: "America/Argentina/Buenos_Aires",
                                                })}
                                            </div>
                                            <div className="font-mono text-[11px] text-zinc-400 mt-0.5">
                                                {new Date(order.createdAt).toLocaleTimeString("es-AR", {
                                                    timeZone: "America/Argentina/Buenos_Aires",
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                })}
                                            </div>
                                        </td>
                                        <td className="px-5 py-3.5 text-right">
                                            <div className="font-mono tabular-nums font-bold text-zinc-900 dark:text-white text-[15px]">
                                                ${order.total.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                                            </div>
                                            <div className="font-mono text-[10px] text-zinc-400 mt-0.5">
                                                {order.itemsCount} {order.itemsCount === 1 ? "ítem" : "ítems"}
                                            </div>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <OrderStatusSelect
                                                orderId={order.id}
                                                initialStatus={order.status}
                                            />
                                        </td>
                                        <td className="px-5 py-3.5 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleExpand(order.id)}
                                                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                                                        isExpanded
                                                            ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                                                            : "border-zinc-200/80 bg-white/80 text-zinc-600 hover:border-indigo-500/40 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-300"
                                                    }`}
                                                >
                                                    Productos
                                                    <ChevronDown
                                                        size={13}
                                                        className={`transition-transform duration-200 ${
                                                            isExpanded ? "rotate-180" : ""
                                                        }`}
                                                    />
                                                </button>
                                                <Link
                                                    href={`/admin/orders/${order.id}`}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold text-zinc-600 transition-all hover:border-indigo-500/40 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:border-indigo-400/40 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-200"
                                                >
                                                    <Eye size={13} />
                                                    Detalle
                                                </Link>
                                                <DeleteOrderButton orderId={order.id} />
                                            </div>
                                        </td>
                                    </tr>

                                    {isExpanded && (
                                        <tr className="bg-zinc-50/70 dark:bg-white/[0.015]">
                                            <td colSpan={6} className="px-6 py-4 whitespace-normal">
                                                {renderExpandedContent(order)}
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Mobile Cards (< md): Zero horizontal scroll, thumb-friendly */}
            <div className="md:hidden divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                {orders.map((order) => {
                    const isExpanded = expandedIds.has(order.id);
                    return (
                        <div
                            key={`mobile-${order.id}`}
                            className={`p-4 space-y-3 ${order.status === "CANCELLED" ? "opacity-60" : ""}`}
                        >
                            {/* Top Row: Customer + Total */}
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-semibold text-zinc-900 dark:text-white text-sm truncate">
                                            {order.customerName}
                                        </span>
                                        {renderStoreBadge(order.store)}
                                    </div>
                                    <div className="flex items-center gap-2 mt-1 font-mono text-[11px] text-zinc-400">
                                        <span>#{order.id.slice(-6).toUpperCase()}</span>
                                        <span>·</span>
                                        <span className="inline-flex items-center gap-1">
                                            <Calendar className="w-3 h-3" />
                                            {new Date(order.createdAt).toLocaleDateString("es-AR", {
                                                timeZone: "America/Argentina/Buenos_Aires",
                                            })}{" "}
                                            {new Date(order.createdAt).toLocaleTimeString("es-AR", {
                                                timeZone: "America/Argentina/Buenos_Aires",
                                                hour: "2-digit",
                                                minute: "2-digit",
                                            })}
                                        </span>
                                    </div>
                                </div>

                                <div className="text-right shrink-0">
                                    <div className="font-mono tabular-nums text-base font-bold text-zinc-900 dark:text-white">
                                        ${order.total.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                                    </div>
                                    <div className="font-mono text-[10px] text-zinc-400">
                                        {order.itemsCount} {order.itemsCount === 1 ? "ítem" : "ítems"}
                                    </div>
                                </div>
                            </div>

                            {/* Status + Quick Actions Row */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <OrderStatusSelect orderId={order.id} initialStatus={order.status} />

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleToggleExpand(order.id)}
                                        className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                            isExpanded
                                                ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                                                : "border-zinc-200/80 bg-white text-zinc-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200"
                                        }`}
                                    >
                                        Productos
                                        <ChevronDown
                                            size={13}
                                            className={`transition-transform duration-200 ${
                                                isExpanded ? "rotate-180" : ""
                                            }`}
                                        />
                                    </button>
                                    <Link
                                        href={`/admin/orders/${order.id}`}
                                        className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200"
                                    >
                                        <Eye size={13} />
                                        Detalle
                                    </Link>
                                    <DeleteOrderButton orderId={order.id} />
                                </div>
                            </div>

                            {/* Inline Expanded Products Preview */}
                            {isExpanded && (
                                <div className="pt-2 border-t border-zinc-200/60 dark:border-white/[0.06]">
                                    {renderExpandedContent(order)}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            <div className="px-5 py-3 border-t border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-white/[0.02] font-mono text-xs text-zinc-500 dark:text-zinc-400">
                Mostrando {orders.length} {orders.length === 1 ? "pedido" : "pedidos"}
            </div>

            {/* Pretty Confirmation Modal rendered via Portal into document.body so it's always centered in the viewport */}
            {itemToDelete &&
                typeof document !== "undefined" &&
                createPortal(
                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                        <div className="animate-fade-up w-full max-w-md rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#11131d]">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex items-start gap-3.5">
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 ring-1 ring-inset ring-rose-500/25 dark:text-rose-400">
                                        <AlertTriangle className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                                            ¿Eliminar producto del pedido?
                                        </h3>
                                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                                            Pedido #{itemToDelete.order.id.slice(-6).toUpperCase()} · {itemToDelete.order.customerName}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => !isDeletingItem && setItemToDelete(null)}
                                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/[0.06] dark:hover:text-white"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="mt-5 rounded-xl border border-rose-200/70 bg-rose-50/60 p-4 dark:border-rose-500/20 dark:bg-rose-500/10">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                                            {itemToDelete.item.quantity}× {itemToDelete.item.productName}
                                        </p>
                                        <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                                            ${itemToDelete.item.price.toLocaleString("es-AR", { maximumFractionDigits: 0 })} c/u
                                        </p>
                                    </div>
                                    <span className="font-mono tabular-nums text-base font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                        -${itemToDelete.item.subtotal.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                                    </span>
                                </div>
                            </div>

                            <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                                Se va a descontar del total del pedido y, si el producto tiene stock controlado (Quintero), las unidades vuelven automáticamente al inventario.
                            </p>

                            <div className="mt-6 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setItemToDelete(null)}
                                    disabled={isDeletingItem}
                                    className="rounded-xl px-4 py-2.5 text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/[0.06] transition-colors disabled:opacity-50"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmDeleteItem}
                                    disabled={isDeletingItem}
                                    className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-rose-500/25 transition-all active:scale-[0.98] disabled:opacity-50"
                                >
                                    {isDeletingItem ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <Trash2 className="w-4 h-4" />
                                    )}
                                    Sí, eliminar
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
}
