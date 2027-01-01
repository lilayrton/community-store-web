"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
    ShoppingBag,
    Calendar,
    ChevronRight,
    CheckCircle2,
    Clock,
    XCircle,
    Package,
    Sparkles,
    Store,
    Truck,
    ArrowRight,
} from "lucide-react";

export interface CustomerOrderSummary {
    id: string;
    createdAt: Date | string;
    status: string;
    total: number | string;
    store: string;
    deliveryMethod?: string;
    cycleName?: string | null;
    itemCount?: number;
    totalUnits?: number;
}

interface OrdersListProps {
    orders: CustomerOrderSummary[];
}

type FilterTab = "all" | "active" | "completed";

function getStatusInfo(status: string, deliveryMethod?: string) {
    switch (status) {
        case "PENDING":
            return {
                label: "Pendiente",
                pill: "bg-amber-50 text-amber-800 border-amber-200/90",
                dot: "bg-amber-500",
                bar: "bg-amber-400",
                iconBg: "bg-amber-50 text-amber-600 border-amber-200/70",
                icon: Clock,
            };
        case "PREPARING":
            return {
                label: "Preparando",
                pill: "bg-sky-50 text-sky-800 border-sky-200/90",
                dot: "bg-sky-500 animate-pulse",
                bar: "bg-sky-500",
                iconBg: "bg-sky-50 text-sky-600 border-sky-200/70",
                icon: Package,
            };
        case "READY":
            return {
                label: deliveryMethod === "delivery" ? "Listo para enviar" : "Listo para retirar",
                pill: "bg-indigo-50 text-indigo-800 border-indigo-200/90",
                dot: "bg-indigo-500 animate-pulse",
                bar: "bg-indigo-500",
                iconBg: "bg-indigo-50 text-indigo-600 border-indigo-200/70",
                icon: Sparkles,
            };
        case "COMPLETED":
            return {
                label: "Entregado",
                pill: "bg-emerald-50 text-emerald-800 border-emerald-200/90",
                dot: "bg-emerald-500",
                bar: "bg-emerald-500",
                iconBg: "bg-emerald-50 text-emerald-600 border-emerald-200/70",
                icon: CheckCircle2,
            };
        case "CANCELLED":
            return {
                label: "Cancelado",
                pill: "bg-rose-50 text-rose-800 border-rose-200/90",
                dot: "bg-rose-500",
                bar: "bg-rose-400",
                iconBg: "bg-rose-50 text-rose-600 border-rose-200/70",
                icon: XCircle,
            };
        default:
            return {
                label: status,
                pill: "bg-slate-100 text-slate-700 border-slate-200",
                dot: "bg-slate-400",
                bar: "bg-slate-300",
                iconBg: "bg-slate-100 text-slate-600 border-slate-200",
                icon: Clock,
            };
    }
}

function getStoreBadge(store: string) {
    const slug = store.toLowerCase();
    if (slug === "malabia") {
        return "bg-indigo-50 text-indigo-700 border-indigo-200/70";
    }
    if (slug === "alsina") {
        return "bg-orange-50 text-orange-700 border-orange-200/70";
    }
    return "bg-slate-100 text-slate-700 border-slate-200";
}

export function OrdersList({ orders }: OrdersListProps) {
    const [filter, setFilter] = useState<FilterTab>("all");

    const counts = useMemo(() => {
        const active = orders.filter((o) =>
            ["PENDING", "PREPARING", "READY"].includes(o.status)
        ).length;
        const completed = orders.filter((o) => o.status === "COMPLETED").length;
        return { all: orders.length, active, completed };
    }, [orders]);

    const filteredOrders = useMemo(() => {
        if (filter === "active") {
            return orders.filter((o) => ["PENDING", "PREPARING", "READY"].includes(o.status));
        }
        if (filter === "completed") {
            return orders.filter((o) => o.status === "COMPLETED");
        }
        return orders;
    }, [orders, filter]);

    if (orders.length === 0) {
        return (
            <div className="animate-fade-up bg-white/90 backdrop-blur-md p-10 sm:p-14 text-center rounded-3xl shadow-sm border border-slate-200/80">
                <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-slate-100 border border-slate-200/80 flex items-center justify-center">
                    <ShoppingBag className="w-8 h-8 text-slate-400" />
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-2">
                    Todavía no tenés pedidos
                </h2>
                <p className="text-slate-600 text-base sm:text-lg max-w-md mx-auto">
                    Cuando hagas tu primera compra en alguna sucursal, vas a poder seguir todo desde acá.
                </p>
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 mt-7 px-7 py-3.5 bg-orange-500 hover:bg-orange-600 text-white font-bold text-base rounded-2xl transition-all shadow-sm shadow-orange-500/25 hover:-translate-y-0.5 active:scale-[0.99]"
                >
                    Ir a elegir sucursal
                    <ArrowRight className="w-5 h-5" />
                </Link>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Clean Filter Pills */}
            {orders.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 animate-fade-up stagger-1">
                    {(
                        [
                            { id: "all", label: "Todos", count: counts.all },
                            { id: "active", label: "En curso", count: counts.active },
                            { id: "completed", label: "Entregados", count: counts.completed },
                        ] as const
                    ).map((tab) => {
                        const isActive = filter === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFilter(tab.id)}
                                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer border ${
                                    isActive
                                        ? "bg-orange-500 text-white border-orange-500 shadow-xs"
                                        : "bg-white/85 text-slate-600 border-slate-200/80 hover:bg-white hover:text-slate-900"
                                }`}
                            >
                                <span>{tab.label}</span>
                                <span
                                    className={`font-mono text-xs px-1.5 py-0.5 rounded-md ${
                                        isActive
                                            ? "bg-white/15 text-white"
                                            : "bg-slate-100 text-slate-500"
                                    }`}
                                >
                                    {tab.count}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            {filteredOrders.length === 0 ? (
                <div className="bg-white/85 backdrop-blur-md rounded-2xl border border-slate-200/80 p-10 text-center">
                    <p className="font-display text-lg font-bold text-slate-800">
                        No hay pedidos en esta categoría
                    </p>
                    <button
                        type="button"
                        onClick={() => setFilter("all")}
                        className="mt-3 text-sm font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                    >
                        Ver todos los pedidos
                    </button>
                </div>
            ) : (
                <div className="space-y-4">
                    {filteredOrders.map((order, idx) => {
                        const statusInfo = getStatusInfo(order.status, order.deliveryMethod);
                        const StatusIcon = statusInfo.icon;
                        const isDelivery = order.deliveryMethod === "delivery";
                        const formattedDate = new Date(order.createdAt).toLocaleDateString("es-AR", {
                            weekday: "short",
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                        });

                        return (
                            <Link
                                href={`/orders/${order.id}`}
                                key={order.id}
                                className="block group animate-fade-up"
                                style={{ animationDelay: `${Math.min(idx * 50, 250)}ms` }}
                            >
                                <article className="relative overflow-hidden bg-white/95 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-slate-200/85 shadow-xs hover:shadow-lg hover:shadow-slate-900/[0.06] hover:border-slate-300 transition-all duration-250 hover:-translate-y-0.5">
                                    {/* Status Accent Bar */}
                                    <span
                                        className={`absolute left-0 top-0 bottom-0 w-1.5 ${statusInfo.bar}`}
                                    />

                                    <div className="p-5 sm:p-7 pl-6 sm:pl-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                                        {/* Left: Order ID, Status & Context */}
                                        <div className="flex items-start gap-4 min-w-0">
                                            <div
                                                className={`hidden sm:flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border ${statusInfo.iconBg}`}
                                            >
                                                <StatusIcon className="w-6 h-6" />
                                            </div>

                                            <div className="min-w-0 space-y-2.5">
                                                <div className="flex flex-wrap items-center gap-2.5">
                                                    <span className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
                                                        Pedido #{order.id.slice(-6).toUpperCase()}
                                                    </span>
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${statusInfo.pill}`}
                                                    >
                                                        <span
                                                            className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`}
                                                        />
                                                        {statusInfo.label}
                                                    </span>
                                                </div>

                                                {/* Date */}
                                                <div className="flex items-center gap-2 text-slate-600 text-sm sm:text-base font-medium">
                                                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                                                    <span className="capitalize">{formattedDate}</span>
                                                </div>

                                                {/* Compact Metadata Pills */}
                                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold capitalize border ${getStoreBadge(
                                                            order.store
                                                        )}`}
                                                    >
                                                        <Store className="w-3.5 h-3.5" />
                                                        {order.store}
                                                    </span>

                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200/70">
                                                        {isDelivery ? (
                                                            <>
                                                                <Truck className="w-3.5 h-3.5 text-slate-500" />
                                                                Envío a domicilio
                                                            </>
                                                        ) : (
                                                            <>
                                                                <ShoppingBag className="w-3.5 h-3.5 text-slate-500" />
                                                                Retiro en sucursal
                                                            </>
                                                        )}
                                                    </span>

                                                    {typeof order.itemCount === "number" && (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100/80 text-slate-600">
                                                            {order.itemCount}{" "}
                                                            {order.itemCount === 1
                                                                ? "producto"
                                                                : "productos"}
                                                            {order.totalUnits &&
                                                            order.totalUnits > order.itemCount
                                                                ? ` · ${order.totalUnits} u.`
                                                                : ""}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Right: Prominent Total & Arrow */}
                                        <div className="flex items-center justify-between sm:justify-end gap-5 sm:pl-6 sm:border-l border-slate-100 pt-4 sm:pt-0 border-t sm:border-t-0">
                                            <div className="text-left sm:text-right">
                                                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-400 mb-0.5">
                                                    Total
                                                </p>
                                                <p className="font-display text-3xl sm:text-4xl font-black tracking-tight text-slate-900 tabular-nums">
                                                    $
                                                    {Number(order.total).toLocaleString("es-AR", {
                                                        maximumFractionDigits: 0,
                                                    })}
                                                </p>
                                            </div>

                                            <div className="w-11 h-11 rounded-2xl bg-orange-50 group-hover:bg-orange-500 text-orange-600 group-hover:text-white flex items-center justify-center transition-all duration-200 shrink-0">
                                                <ChevronRight className="w-6 h-6 transition-transform duration-200 group-hover:translate-x-0.5" />
                                            </div>
                                        </div>
                                    </div>
                                </article>
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
