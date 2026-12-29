import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft,
    User,
    MapPin,
    CreditCard,
    Phone,
    Mail,
    Calendar,
    Clock,
    Truck,
    ShoppingBag,
    MessageSquare,
    ExternalLink,
    Hash,
} from "lucide-react";
import DeleteOrderButton from "@/components/admin/DeleteOrderButton";
import EditableOrderItems from "@/components/admin/EditableOrderItems";
import StoreSwitcher from "@/components/admin/StoreSwitcher";
import OrderStatusSelect from "@/components/admin/OrderStatusSelect";

export const dynamic = "force-dynamic";

export default async function OrderDetailsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const order = await prisma.order.findUnique({
        where: { id },
        include: {
            user: true,
            items: {
                orderBy: { id: "asc" },
                include: {
                    product: true,
                },
            },
        },
    });

    if (!order) {
        notFound();
    }

    const total = Number(order.total);
    const totalUnits = order.items.reduce((acc, item) => acc + item.quantity, 0);
    const isDelivery = order.deliveryMethod === "delivery";
    const customerAddress = order.user?.formattedAddress || order.user?.address || null;

    const formattedDate = new Date(order.createdAt).toLocaleDateString("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
    });
    const formattedTime = new Date(order.createdAt).toLocaleTimeString("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        hour: "2-digit",
        minute: "2-digit",
    });

    return (
        <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5 sm:space-y-6">
            {/* Top Bar: Back Link + Delete */}
            <div className="flex flex-wrap items-center justify-between gap-3 animate-fade-up">
                <Link
                    href="/admin/orders"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold text-zinc-600 hover:text-zinc-900 bg-white/80 hover:bg-white border border-zinc-200/80 shadow-2xs transition-all dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:border-white/[0.08] dark:text-zinc-300 dark:hover:text-white"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Volver a Pedidos
                </Link>

                <DeleteOrderButton orderId={order.id} redirectTo="/admin/orders" />
            </div>

            {/* Hero Summary Card */}
            <section className="premium-card rounded-2xl p-5 sm:p-6 animate-fade-up stagger-1">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-3 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                                Pedido #{order.id.slice(-6).toUpperCase()}
                            </h1>
                            <OrderStatusSelect orderId={order.id} initialStatus={order.status} />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                            <span className="inline-flex items-center gap-1.5 capitalize font-medium text-zinc-700 dark:text-zinc-300">
                                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                                {formattedDate}
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300">
                                <Clock className="w-3.5 h-3.5 text-zinc-400" />
                                {formattedTime} hs
                            </span>
                            <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold border ${
                                    isDelivery
                                        ? "bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/25"
                                        : "bg-zinc-100 text-zinc-700 border-zinc-200/80 dark:bg-white/[0.06] dark:text-zinc-300 dark:border-white/[0.1]"
                                }`}
                            >
                                {isDelivery ? (
                                    <>
                                        <Truck className="w-3.5 h-3.5" />
                                        Envío a domicilio
                                    </>
                                ) : (
                                    <>
                                        <ShoppingBag className="w-3.5 h-3.5" />
                                        Retiro en local
                                    </>
                                )}
                            </span>
                            <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                                <Hash className="w-3 h-3" />
                                {order.id}
                            </span>
                        </div>
                    </div>

                    {/* Prominent Total Pill */}
                    <div className="flex items-center justify-between lg:block lg:text-right rounded-2xl bg-zinc-950 dark:bg-white/[0.05] dark:border dark:border-white/[0.08] text-white px-5 py-4 lg:min-w-[210px]">
                        <div>
                            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                                Total del pedido
                            </p>
                            <p className="text-xs text-zinc-400 mt-0.5 lg:hidden">
                                {order.items.length}{" "}
                                {order.items.length === 1 ? "ítem" : "ítems"} · {totalUnits} u.
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="font-display text-3xl sm:text-4xl font-black tracking-tight tabular-nums">
                                ${total.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                            </p>
                            <p className="hidden lg:block text-xs text-zinc-400 mt-0.5">
                                {order.items.length}{" "}
                                {order.items.length === 1 ? "producto" : "productos"} ·{" "}
                                {totalUnits} {totalUnits === 1 ? "unidad" : "unidades"}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Customer Note Banner */}
                {order.note && (
                    <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-white/[0.06]">
                        <div className="flex items-start gap-3 rounded-xl bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-400/20 px-4 py-3">
                            <MessageSquare className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                                <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400 mb-0.5">
                                    Nota del cliente
                                </span>
                                <p className="text-sm font-medium text-amber-950 dark:text-amber-100 whitespace-pre-wrap">
                                    {order.note}
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </section>

            {/* 2. Sucursal & Modalidad */}
            <section className="premium-card rounded-2xl p-5 animate-fade-up stagger-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <StoreSwitcher orderId={order.id} currentStore={order.store} />

                    <div className="sm:text-right pt-3 sm:pt-0 border-t sm:border-t-0 border-zinc-100 dark:border-white/[0.06] space-y-1 text-sm">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
                            Modalidad de entrega
                        </span>
                        <p className="font-semibold text-zinc-900 dark:text-white flex items-center sm:justify-end gap-2">
                            {isDelivery ? (
                                <>
                                    <Truck className="w-4 h-4 text-indigo-500" />
                                    Envío a domicilio
                                </>
                            ) : (
                                <>
                                    <ShoppingBag className="w-4 h-4 text-zinc-500" />
                                    Retiro en sucursal
                                </>
                            )}
                        </p>
                    </div>
                </div>
            </section>

            {/* 3. Listado de Productos */}
            <div className="animate-fade-up stagger-3">
                <EditableOrderItems
                    orderId={order.id}
                    items={order.items.map((item) => ({
                        ...item,
                        price: item.price.toNumber(),
                        product: {
                            ...item.product,
                            price: item.product.price.toNumber(),
                            costPrice: item.product.costPrice
                                ? item.product.costPrice.toNumber()
                                : null,
                            unitPrice: item.product.unitPrice
                                ? item.product.unitPrice.toNumber()
                                : null,
                        },
                    }))}
                    initialTotal={total}
                />
            </div>

            {/* 4. Cliente & Pago */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 animate-fade-up stagger-4">
                {/* Card: Customer Details */}
                <div className="premium-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-zinc-900 dark:text-white font-semibold text-sm">
                                <span className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                                    <User className="w-4 h-4" />
                                </span>
                                <span>Cliente</span>
                            </div>
                            {order.user?.id && (
                                <Link
                                    href={`/admin/customers/${order.user.id}`}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                                >
                                    Ver perfil
                                    <ExternalLink className="w-3 h-3" />
                                </Link>
                            )}
                        </div>

                        <div>
                            <p className="font-display text-lg font-bold text-zinc-900 dark:text-white leading-snug">
                                {order.user?.name || "Cliente Invitado"}
                            </p>
                            {order.user?.username && (
                                <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                                    @{order.user.username}
                                </p>
                            )}
                        </div>

                        <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-white/[0.06] text-sm">
                            {order.user?.phone ? (
                                <a
                                    href={`tel:${order.user.phone}`}
                                    className="flex items-center gap-2 text-zinc-700 hover:text-indigo-600 dark:text-zinc-300 dark:hover:text-indigo-400 font-medium transition-colors"
                                >
                                    <Phone className="w-4 h-4 text-zinc-400 shrink-0" />
                                    <span className="truncate">{order.user.phone}</span>
                                </a>
                            ) : (
                                <div className="flex items-center gap-2 text-zinc-400 dark:text-zinc-500 text-xs">
                                    <Phone className="w-3.5 h-3.5 shrink-0" />
                                    <span>Sin teléfono registrado</span>
                                </div>
                            )}

                            {customerAddress ? (
                                <div className="flex items-start gap-2 text-zinc-700 dark:text-zinc-300 font-medium">
                                    <MapPin className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                                    <span className="leading-snug">{customerAddress}</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 text-zinc-400 dark:text-zinc-500 text-xs">
                                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                                    <span>Sin dirección registrada</span>
                                </div>
                            )}

                            {order.user?.email && (
                                <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400 text-xs">
                                    <Mail className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                    <span className="truncate">{order.user.email}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Card: Payment */}
                <div className="premium-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 text-zinc-900 dark:text-white font-semibold text-sm">
                            <span className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                <CreditCard className="w-4 h-4" />
                            </span>
                            <span>Pago</span>
                        </div>

                        <div className="space-y-2.5 text-sm">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-zinc-500 dark:text-zinc-400">Método</span>
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                    Al recibir / retirar
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-zinc-500 dark:text-zinc-400">Subtotal</span>
                                <span className="font-mono font-bold text-zinc-900 dark:text-white tabular-nums">
                                    ${total.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        El cliente abona al momento de retirar por sucursal o recibir el pedido.
                    </div>
                </div>
            </div>
        </div>
    );
}
