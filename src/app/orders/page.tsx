import { getCurrentUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { ArrowLeft, Store } from "lucide-react";
import { OrdersList } from "@/components/orders-list";
import { UserMenu } from "@/components/user-menu";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
    const sessionUser = await getCurrentUser();

    if (!sessionUser) {
        redirect("/login");
    }

    const orders = await prisma.order.findMany({
        where: { userId: sessionUser.id },
        orderBy: { createdAt: "desc" },
        include: {
            items: {
                select: {
                    quantity: true,
                },
            },
            cycle: {
                select: {
                    name: true,
                },
            },
        },
    });

    // Serialize Decimal & dates for Client Component
    const serializedOrders = orders.map((order) => ({
        id: order.id,
        createdAt: order.createdAt.toISOString(),
        status: order.status,
        total: order.total.toNumber(),
        store: order.store,
        deliveryMethod: order.deliveryMethod,
        cycleName: order.cycle?.name ?? null,
        itemCount: order.items.length,
        totalUnits: order.items.reduce((acc, item) => acc + item.quantity, 0),
    }));

    return (
        <div className="min-h-screen bg-[#f6f7fb] text-slate-900 relative overflow-hidden flex flex-col font-sans">
            {/* Ambient Background Mesh matching storefront */}
            <div
                className="pointer-events-none fixed inset-0 z-0"
                style={{
                    backgroundImage:
                        "radial-gradient(at 10% 0%, rgba(99, 102, 241, 0.09) 0px, transparent 50%), radial-gradient(at 90% 10%, rgba(249, 115, 22, 0.07) 0px, transparent 45%)",
                }}
            />

            {/* Sticky Glass Header */}
            <header className="w-full h-16 px-4 md:px-8 flex justify-between items-center z-50 sticky top-0 bg-white/85 backdrop-blur-xl border-b border-slate-200/80">
                <Link href="/" className="flex items-center gap-3 group">
                    <div className="w-9 h-9 bg-gradient-to-br from-orange-500 to-amber-500 rounded-xl flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105">
                        <Store className="w-4.5 h-4.5 text-white" />
                    </div>
                    <span className="font-display font-bold text-lg md:text-xl tracking-tight text-slate-900">
                        ComunitariasCaba
                    </span>
                </Link>
                <UserMenu user={sessionUser} />
            </header>

            <main className="relative z-10 flex-1 w-full max-w-4xl mx-auto px-4 md:px-8 py-8 md:py-10">
                {/* Back Link & Page Title */}
                <div className="mb-8 animate-fade-up">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 bg-white/80 hover:bg-white border border-slate-200/80 px-3.5 py-2 rounded-xl shadow-2xs transition-all mb-5"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Volver a las tiendas
                    </Link>

                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div>
                            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-500 mb-1">
                                Tu historial
                            </p>
                            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                                Mis Pedidos
                            </h1>
                        </div>

                        {serializedOrders.length > 0 && (
                            <div className="inline-flex items-center gap-2 rounded-2xl bg-white/90 border border-slate-200/80 px-4 py-2.5 shadow-2xs w-fit">
                                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                    Total
                                </span>
                                <span className="font-display text-xl font-extrabold text-slate-900 tabular-nums">
                                    {serializedOrders.length}
                                </span>
                                <span className="text-sm font-medium text-slate-500">
                                    {serializedOrders.length === 1 ? "pedido" : "pedidos"}
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                <OrdersList orders={serializedOrders} />
            </main>
        </div>
    );
}
