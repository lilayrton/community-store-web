"use server";

import { prisma } from "@/lib/prisma";
import { getDashboardStats } from "@/actions/get-dashboard-stats";
import { requireAdmin } from "@/lib/session";

/**
 * Captures and persists frozen analytics snapshots for a given cycle
 * across "all" stores and each individual store so no historical data is ever lost.
 */
export async function captureCycleSnapshots(cycleId: string) {
    try {
        await requireAdmin();
        const cycle = await prisma.communityCycle.findUnique({
            where: { id: cycleId },
        });
        if (!cycle) {
            return { success: false, error: "Ciclo no encontrado" };
        }

        const stores = await prisma.store.findMany({
            select: { slug: true },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });

        // Capture global ("all") + every configured store
        const storeScopes: Array<{ key: string; filter?: string }> = [
            { key: "all", filter: undefined },
            ...stores.map((s) => ({ key: s.slug, filter: s.slug })),
        ];

        for (const scope of storeScopes) {
            const stats = await getDashboardStats(scope.filter, cycleId);
            const returningEntry = stats.customerRetention.find((r) => r.name === "Recurrentes");
            const returningCount = returningEntry?.value ?? 0;

            await prisma.cycleSnapshot.upsert({
                where: {
                    cycleId_store: {
                        cycleId,
                        store: scope.key,
                    },
                },
                update: {
                    totalOrders: stats.totalOrders,
                    totalSales: stats.totalSales,
                    totalUnits: stats.totalUnits,
                    averageTicket: stats.averageTicket,
                    newCustomersCount: stats.newCustomers.length,
                    returningCustomersCount: returningCount,
                    inactiveCustomersCount: stats.inactiveCustomers.length,
                    stagnantProductsCount: stats.stagnantProducts.length,
                    metrics: {
                        salesByCategory: stats.salesByCategory,
                        ordersByHour: stats.ordersByHour,
                        topProducts: stats.topProducts,
                        topCustomers: stats.topCustomers,
                        customerRetention: stats.customerRetention,
                        stagnantProducts: stats.stagnantProducts,
                        inactiveCustomers: stats.inactiveCustomers,
                        newCustomers: stats.newCustomers,
                    },
                    capturedAt: new Date(),
                },
                create: {
                    cycleId,
                    store: scope.key,
                    totalOrders: stats.totalOrders,
                    totalSales: stats.totalSales,
                    totalUnits: stats.totalUnits,
                    averageTicket: stats.averageTicket,
                    newCustomersCount: stats.newCustomers.length,
                    returningCustomersCount: returningCount,
                    inactiveCustomersCount: stats.inactiveCustomers.length,
                    stagnantProductsCount: stats.stagnantProducts.length,
                    metrics: {
                        salesByCategory: stats.salesByCategory,
                        ordersByHour: stats.ordersByHour,
                        topProducts: stats.topProducts,
                        topCustomers: stats.topCustomers,
                        customerRetention: stats.customerRetention,
                        stagnantProducts: stats.stagnantProducts,
                        inactiveCustomers: stats.inactiveCustomers,
                        newCustomers: stats.newCustomers,
                    },
                },
            });
        }

        return { success: true, scopesCaptured: storeScopes.length };
    } catch (error) {
        console.error("Error capturing cycle snapshots:", error);
        return { success: false, error: "Error al guardar el snapshot del ciclo" };
    }
}

export async function getCycleSnapshots(store = "all") {
    try {
        await requireAdmin();
        const snapshots = await prisma.cycleSnapshot.findMany({
            where: { store },
            include: {
                cycle: {
                    select: {
                        id: true,
                        name: true,
                        startDate: true,
                        endDate: true,
                        status: true,
                    },
                },
            },
            orderBy: {
                cycle: { startDate: "desc" },
            },
        });

        return snapshots.map((s) => ({
            ...s,
            totalSales: s.totalSales.toNumber(),
            averageTicket: s.averageTicket.toNumber(),
        }));
    } catch (error) {
        console.error("Error fetching cycle snapshots:", error);
        return [];
    }
}
