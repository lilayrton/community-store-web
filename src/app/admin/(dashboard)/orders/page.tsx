import { prisma } from "@/lib/prisma";
import PageHeader from "@/components/admin/PageHeader";
import Link from 'next/link';
import OrdersFilter from "@/components/admin/OrdersFilter";
import DeleteOrderButton from "@/components/admin/DeleteOrderButton";

export const dynamic = "force-dynamic";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ cycle?: string, store?: string }> }) {
    const resolvedParams = await searchParams;
    const { cycle = 'current' } = resolvedParams;

    // Resolve manual cycles from database instead of fixed weekly Sunday dates
    const [activeCycle, recentCycles] = await Promise.all([
        prisma.communityCycle.findFirst({
            where: { status: "OPEN" },
            orderBy: { createdAt: "desc" }
        }),
        prisma.communityCycle.findMany({
            orderBy: { createdAt: "desc" },
            take: 2
        })
    ]);

    const currentCycle = activeCycle ?? recentCycles[0] ?? null;
    const pastCycle = recentCycles.find((c) => c.id !== currentCycle?.id) ?? null;

    let cycleFilter: Record<string, unknown> = {};

    if (cycle === 'current') {
        if (currentCycle) {
            cycleFilter = {
                OR: [
                    { cycleId: currentCycle.id },
                    {
                        cycleId: null,
                        createdAt: {
                            gte: currentCycle.startDate,
                            ...(currentCycle.endDate ? { lte: currentCycle.endDate } : {})
                        }
                    }
                ]
            };
        } else {
            cycleFilter = { id: "__no_cycle__" };
        }
    } else if (cycle === 'past') {
        if (pastCycle) {
            cycleFilter = {
                OR: [
                    { cycleId: pastCycle.id },
                    {
                        cycleId: null,
                        createdAt: {
                            gte: pastCycle.startDate,
                            ...(pastCycle.endDate ? { lte: pastCycle.endDate } : {})
                        }
                    }
                ]
            };
        } else {
            cycleFilter = { id: "__no_cycle__" };
        }
    }
    // if cycle === 'all', no cycle filter

    let storeFilter: Record<string, unknown> = {};
    if (resolvedParams.store) {
        storeFilter = {
            store: resolvedParams.store
        };
    }

    // Construct Where Clause
    const where = {
        ...cycleFilter,
        ...storeFilter
    };

    // Fetch orders from database (select only rendered fields)
    const orders = await prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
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
        },
    });

    return (
        <div className="p-8">
            <PageHeader
                title="Pedidos"
                // No action button for Orders usually, but adding for consistency in template
                actionLabel="Crear Pedido"
                actionHref="/admin/orders/new"
            />

            <OrdersFilter />

            <div className="bg-white dark:bg-zinc-900 rounded-lg shadow-sm border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <table className="w-full text-left text-sm text-zinc-600 dark:text-zinc-400">
                    <thead className="bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-50 font-medium border-b border-zinc-200 dark:border-zinc-800">
                        <tr>
                            <th className="px-6 py-4">ID Pedido</th>
                            <th className="px-6 py-4">Cliente</th>
                            <th className="px-6 py-4">Fecha</th>
                            <th className="px-6 py-4">Total</th>
                            <th className="px-6 py-4">Estado</th>
                            <th className="px-6 py-4 text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                        {orders.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-6 py-12 text-center text-zinc-500">
                                    No hay pedidos registrados para este filtro.
                                </td>
                            </tr>
                        ) : (
                            orders.map((order) => (
                                <tr key={order.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                                    <td className="px-6 py-4 font-medium text-zinc-900 dark:text-white">
                                        #{order.id.slice(0, 8).toUpperCase()}
                                        <div className="text-xs text-zinc-400 font-mono mt-0.5">
                                            {order.store === 'alsina' ? (
                                                <span className="text-blue-600 dark:text-blue-400">Alsina</span>
                                            ) : order.store === 'malabia' ? (
                                                <span className="text-purple-600 dark:text-purple-400">Malabia</span>
                                            ) : '-'}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        {order.user?.name || "Invitado"}
                                        <div className="text-xs text-zinc-400">{order.user?.email}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        {new Date(order.createdAt).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}
                                        <div className="text-xs text-zinc-400">
                                            {new Date(order.createdAt).toLocaleTimeString("es-AR", {
                                                timeZone: "America/Argentina/Buenos_Aires",
                                                hour: '2-digit',
                                                minute: '2-digit'
                                            })}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 font-medium">
                                        ${order.total.toNumber().toLocaleString('es-AR', { maximumFractionDigits: 0 })}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium 
                                            ${order.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' : ''}
                                            ${order.status === 'COMPLETED' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : ''}
                                            ${order.status === 'CANCELLED' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : ''}
                                        `}>
                                            {order.status === 'PENDING' ? 'Pendiente' : order.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-3">
                                            <Link href={`/admin/orders/${order.id}`} className="text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors text-xs font-medium border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800">
                                                Ver Detalles
                                            </Link>
                                            <DeleteOrderButton orderId={order.id} />
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div >
    );
}
