import Link from "next/link";
import { prisma } from "@/lib/prisma";
import OrdersFilter from "@/components/admin/OrdersFilter";
import OrdersTableClient, { SerializedOrderRow } from "@/components/admin/OrdersTableClient";
import { ShoppingBag, DollarSign, Clock, Plus, FileSpreadsheet } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function OrdersPage({
    searchParams,
}: {
    searchParams: Promise<{ cycle?: string; store?: string }>;
}) {
    const resolvedParams = await searchParams;
    const { cycle = "current" } = resolvedParams;

    // Resolve manual cycles from database
    const [activeCycle, recentCycles] = await Promise.all([
        prisma.communityCycle.findFirst({
            where: { status: "OPEN" },
            orderBy: { createdAt: "desc" },
        }),
        prisma.communityCycle.findMany({
            orderBy: { createdAt: "desc" },
            take: 2,
        }),
    ]);

    const currentCycle = activeCycle ?? recentCycles[0] ?? null;
    const pastCycle = recentCycles.find((c) => c.id !== currentCycle?.id) ?? null;

    let cycleFilter: Record<string, unknown> = {};
    let activeFilterLabel = "Historial completo";

    if (cycle === "current") {
        activeFilterLabel = currentCycle ? `Ciclo actual: ${currentCycle.name}` : "Sin ciclo activo";
        if (currentCycle) {
            cycleFilter = {
                OR: [
                    { cycleId: currentCycle.id },
                    {
                        cycleId: null,
                        createdAt: {
                            gte: currentCycle.startDate,
                            ...(currentCycle.endDate ? { lte: currentCycle.endDate } : {}),
                        },
                    },
                ],
            };
        } else {
            cycleFilter = { id: "__no_cycle__" };
        }
    } else if (cycle === "past") {
        activeFilterLabel = pastCycle ? `Ciclo anterior: ${pastCycle.name}` : "Sin ciclo anterior";
        if (pastCycle) {
            cycleFilter = {
                OR: [
                    { cycleId: pastCycle.id },
                    {
                        cycleId: null,
                        createdAt: {
                            gte: pastCycle.startDate,
                            ...(pastCycle.endDate ? { lte: pastCycle.endDate } : {}),
                        },
                    },
                ],
            };
        } else {
            cycleFilter = { id: "__no_cycle__" };
        }
    }

    let storeFilter: Record<string, unknown> = {};
    if (resolvedParams.store) {
        storeFilter = {
            store: resolvedParams.store,
        };
    }

    const where = {
        ...cycleFilter,
        ...storeFilter,
    };

    // Lightweight query: only order headers + item count (items lazy-loaded on expand!)
    const orders = await prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        select: {
            id: true,
            createdAt: true,
            status: true,
            total: true,
            store: true,
            user: {
                select: {
                    name: true,
                    email: true,
                },
            },
            _count: {
                select: { items: true },
            },
        },
    });

    const totalRevenue = orders
        .filter((o) => o.status !== "CANCELLED")
        .reduce((sum, o) => sum + o.total.toNumber(), 0);
    const pendingCount = orders.filter(
        (o) => o.status === "PENDING" || o.status === "PREPARING" || o.status === "READY"
    ).length;

    const serializedOrders: SerializedOrderRow[] = orders.map((o) => ({
        id: o.id,
        createdAt: o.createdAt.toISOString(),
        status: o.status,
        total: o.total.toNumber(),
        store: o.store,
        customerName: o.user?.name || "Invitado",
        customerEmail: o.user?.email || null,
        itemsCount: o._count.items,
    }));

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto">
            <div className="mb-8 flex flex-col items-start justify-between gap-4 border-b border-zinc-200/70 pb-6 md:flex-row md:items-center dark:border-white/[0.06] animate-fade-up">
                <div>
                    <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
                        Pedidos
                    </h1>
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                        {activeFilterLabel}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                        href="/admin/orders/extraction"
                        className="inline-flex items-center gap-2 rounded-xl border border-zinc-200/80 bg-white/90 px-4 py-2.5 text-sm font-semibold text-zinc-700 shadow-xs transition-all hover:border-indigo-500/30 hover:text-indigo-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200"
                    >
                        <FileSpreadsheet className="w-4 h-4" />
                        Extracción
                    </Link>
                    <Link
                        href="/admin/orders/new"
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-500 hover:to-violet-500 hover:shadow-lg hover:shadow-indigo-500/30 active:translate-y-0 active:scale-[0.98]"
                    >
                        <Plus className="w-4 h-4" />
                        Nuevo Pedido
                    </Link>
                </div>
            </div>

            {/* Compact KPI Strip */}
            <div className="grid grid-cols-3 gap-3 md:gap-4 mb-6">
                <div className="premium-card animate-fade-up stagger-1 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Pedidos
                        </p>
                        <p className="font-mono tabular-nums text-xl md:text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {orders.length}
                        </p>
                    </div>
                    <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                        <ShoppingBag className="w-5 h-5" />
                    </div>
                </div>

                <div className="premium-card animate-fade-up stagger-2 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                            Total Activo
                        </p>
                        <p className="font-mono tabular-nums text-xl md:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                            ${totalRevenue.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                        </p>
                    </div>
                    <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <DollarSign className="w-5 h-5" />
                    </div>
                </div>

                <div className="premium-card animate-fade-up stagger-3 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-amber-600 dark:text-amber-400">
                            En Curso
                        </p>
                        <p className="font-mono tabular-nums text-xl md:text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {pendingCount}
                        </p>
                    </div>
                    <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <Clock className="w-5 h-5" />
                    </div>
                </div>
            </div>

            <OrdersFilter />

            <OrdersTableClient orders={serializedOrders} />
        </div>
    );
}
