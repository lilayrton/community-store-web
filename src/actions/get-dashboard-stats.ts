"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export async function getDashboardStats(store?: string, targetCycleId?: string) {
    try {
        await requireAdmin();
        const storeWhere: any = store ? { store } : {};

        // Wave 1: Resolve cycle (1-2 fast queries)
        const [explicitCycle, activeCycle] = await Promise.all([
            targetCycleId
                ? prisma.communityCycle.findUnique({ where: { id: targetCycleId } })
                : Promise.resolve(null),
            targetCycleId
                ? Promise.resolve(null)
                : prisma.communityCycle.findFirst({
                      where: { status: "OPEN" },
                      orderBy: { createdAt: "desc" },
                  }),
        ]);

        let resolvedCycle = explicitCycle ?? activeCycle;
        if (!resolvedCycle) {
            resolvedCycle = await prisma.communityCycle.findFirst({
                where: { status: "CLOSED" },
                orderBy: { endDate: "desc" },
            });
        }

        let cycleFilterWhere: any = {};
        let cycleStartDate: Date;
        let cycleEndDate: Date = new Date();
        let currentCycleId: string | null = null;

        if (resolvedCycle) {
            currentCycleId = resolvedCycle.id;
            cycleStartDate = resolvedCycle.startDate;
            cycleEndDate = resolvedCycle.endDate || new Date();
            cycleFilterWhere = {
                OR: [
                    { cycleId: resolvedCycle.id },
                    {
                        cycleId: null,
                        createdAt: {
                            gte: cycleStartDate,
                            ...(resolvedCycle.endDate ? { lte: resolvedCycle.endDate } : {}),
                        },
                    },
                ],
            };
        } else {
            cycleStartDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
            cycleFilterWhere = {
                createdAt: { gte: cycleStartDate },
            };
        }

        const salesRangeWhere = {
            ...cycleFilterWhere,
            ...storeWhere,
        };

        const userWhere: any = {
            isActive: true,
            role: { not: "ADMIN" },
        };
        if (store) {
            userWhere.assignedStore = store;
        }

        // Wave 2: Fetch ALL cycle data in ONE parallel batch (no sequential waterfalls!)
        const [cycleOrders, cycleOrderItems, activeUsers, allActiveProducts, previousCycle] =
            await Promise.all([
                prisma.order.findMany({
                    where: salesRangeWhere,
                    select: {
                        id: true,
                        userId: true,
                        total: true,
                        status: true,
                        createdAt: true,
                        user: {
                            select: {
                                id: true,
                                name: true,
                                email: true,
                                phone: true,
                            },
                        },
                    },
                    orderBy: { createdAt: "desc" },
                }),
                prisma.orderItem.findMany({
                    where: { order: salesRangeWhere },
                    select: {
                        productId: true,
                        quantity: true,
                        product: {
                            select: {
                                id: true,
                                name: true,
                                category: true,
                            },
                        },
                    },
                }),
                prisma.user.findMany({
                    where: userWhere,
                    select: { id: true, name: true, phone: true, email: true },
                }),
                prisma.product.findMany({
                    where: { isArchived: false },
                    select: { id: true, name: true, price: true, category: true },
                }),
                currentCycleId
                    ? prisma.communityCycle.findFirst({
                          where: {
                              id: { not: currentCycleId },
                              startDate: { lt: cycleStartDate },
                          },
                          orderBy: { startDate: "desc" },
                      })
                    : Promise.resolve(null),
            ]);

        // Compute KPIs in memory from cycleOrders (0 extra DB round trips!)
        const totalOrders = cycleOrders.length;
        let totalSales = 0;
        const ordersByUser = new Map<
            string,
            {
                id: string;
                name: string;
                email: string | null;
                phone: string | null;
                orders: typeof cycleOrders;
                totalSpent: number;
            }
        >();
        const hoursSum: Record<string, number> = {};

        for (const order of cycleOrders) {
            const amount = Number(order.total);
            totalSales += amount;

            if (order.userId) {
                const existing = ordersByUser.get(order.userId);
                if (existing) {
                    existing.orders.push(order);
                    existing.totalSpent += amount;
                } else {
                    ordersByUser.set(order.userId, {
                        id: order.userId,
                        name: order.user?.name || order.user?.email || "Usuario Desconocido",
                        email: order.user?.email || null,
                        phone: order.user?.phone || null,
                        orders: [order],
                        totalSpent: amount,
                    });
                }
            }

            const date = new Date(order.createdAt);
            const argentinaDate = new Date(
                date.toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires" })
            );
            const hourLabel = `${argentinaDate.getHours().toString().padStart(2, "0")}:00`;
            hoursSum[hourLabel] = (hoursSum[hourLabel] || 0) + 1;
        }

        const averageTicket = totalOrders > 0 ? totalSales / totalOrders : 0;

        // Top Customers (top 10 by spend)
        const topCustomers = Array.from(ordersByUser.values())
            .sort((a, b) => b.totalSpent - a.totalSpent)
            .slice(0, 10)
            .map((u) => ({
                id: u.id,
                name: u.name,
                totalOrders: u.orders.length,
                totalSpent: u.totalSpent,
                lastOrderDate: cycleEndDate.toISOString(),
            }));

        // Inactive Customers
        const buyingUserIds = new Set(ordersByUser.keys());
        const inactiveCustomers = activeUsers
            .filter((u) => !buyingUserIds.has(u.id))
            .map((u) => ({
                id: u.id,
                name: u.name || u.email || "Sin Nombre",
                phone: u.phone || "-",
            }));

        // Duplicate Orders (users with > 1 order in this cycle)
        const duplicateOrders = Array.from(ordersByUser.values())
            .filter((u) => u.orders.length > 1)
            .flatMap((u) =>
                u.orders.map((order) => ({
                    id: order.id,
                    customerName: u.name,
                    value: Number(order.total),
                    time: new Date(order.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                    }),
                }))
            );

        // Order items aggregations (totalUnits, topProducts, salesByCategory, stagnantProducts)
        let totalUnits = 0;
        const productQtyMap = new Map<string, { id: string; name: string; count: number }>();
        const categorySum: Record<string, number> = {};
        const soldProductIds = new Set<string>();

        for (const item of cycleOrderItems) {
            totalUnits += item.quantity;
            soldProductIds.add(item.productId);

            const cat = item.product?.category || "Otros";
            categorySum[cat] = (categorySum[cat] || 0) + item.quantity;

            const existingProd = productQtyMap.get(item.productId);
            if (existingProd) {
                existingProd.count += item.quantity;
            } else if (item.product) {
                productQtyMap.set(item.productId, {
                    id: item.product.id,
                    name: item.product.name,
                    count: item.quantity,
                });
            }
        }

        const topProducts = Array.from(productQtyMap.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);

        const salesByCategory = Object.entries(categorySum)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);

        const stagnantProducts = allActiveProducts
            .filter((p) => !soldProductIds.has(p.id))
            .slice(0, 10)
            .map((p) => ({
                id: p.id,
                name: p.name,
                price: Number(p.price),
                categoryName: p.category,
            }));

        const ordersByHour = [];
        for (let i = 8; i <= 21; i++) {
            const label = `${i.toString().padStart(2, "0")}:00`;
            ordersByHour.push({
                time: label,
                orders: hoursSum[label] || 0,
            });
        }

        // Wave 3: New vs Returning (single batch query, NO N+1 loop!) + Previous cycle comparison in parallel
        const orderingUserIds = Array.from(ordersByUser.keys());

        const prevCycleRangeWhere: any = previousCycle
            ? {
                  OR: [
                      { cycleId: previousCycle.id },
                      {
                          cycleId: null,
                          createdAt: {
                              gte: previousCycle.startDate,
                              ...(previousCycle.endDate ? { lte: previousCycle.endDate } : {}),
                          },
                      },
                  ],
                  ...storeWhere,
              }
            : null;

        const [returningOrderUsers, prevOrdersCount, prevSalesAgg] = await Promise.all([
            orderingUserIds.length > 0
                ? prisma.order.findMany({
                      where: {
                          userId: { in: orderingUserIds },
                          createdAt: { lt: cycleStartDate },
                      },
                      select: { userId: true },
                      distinct: ["userId"],
                  })
                : Promise.resolve([]),
            prevCycleRangeWhere
                ? prisma.order.count({ where: prevCycleRangeWhere })
                : Promise.resolve(0),
            prevCycleRangeWhere
                ? prisma.order.aggregate({
                      _sum: { total: true },
                      where: { ...prevCycleRangeWhere, status: { not: "CANCELLED" } },
                  })
                : Promise.resolve({ _sum: { total: null } }),
        ]);

        const returningSet = new Set(
            returningOrderUsers.map((r) => r.userId).filter((id): id is string => Boolean(id))
        );

        const newCustomers = orderingUserIds
            .filter((id) => !returningSet.has(id))
            .map((id) => {
                const u = ordersByUser.get(id)!;
                return {
                    id: u.id,
                    name: u.name,
                    email: u.email,
                    phone: u.phone,
                };
            });

        const recurringCustomersCount = orderingUserIds.length - newCustomers.length;
        const customerRetention = [
            { name: "Nuevos", value: newCustomers.length, fill: "#ec4899" },
            { name: "Recurrentes", value: recurringCustomersCount, fill: "#3b82f6" },
        ].filter((item) => item.value > 0);

        let salesGrowthPct: number | null = null;
        let ordersGrowthPct: number | null = null;
        const previousCycleName = previousCycle?.name || null;

        if (previousCycle) {
            const prevTotalSales = prevSalesAgg._sum.total?.toNumber() || 0;
            if (prevTotalSales > 0) {
                salesGrowthPct = Number(
                    (((totalSales - prevTotalSales) / prevTotalSales) * 100).toFixed(1)
                );
            }
            if (prevOrdersCount > 0) {
                ordersGrowthPct = Number(
                    (((totalOrders - prevOrdersCount) / prevOrdersCount) * 100).toFixed(1)
                );
            }
        }

        return {
            totalOrders,
            totalSales,
            salesGrowthPct,
            ordersGrowthPct,
            previousCycleName,
            averageTicket,
            topCustomers,
            inactiveCustomers,
            duplicateOrders,
            stagnantProducts,
            newCustomers,
            cycleEndTime: cycleEndDate.toISOString(),
            topProducts,
            totalUnits,
            salesByCategory,
            ordersByHour,
            customerRetention,
        };
    } catch (error) {
        console.error("Error fetching dashboard stats:", error);
        return {
            totalOrders: 0,
            totalSales: 0,
            salesGrowthPct: null,
            ordersGrowthPct: null,
            previousCycleName: null,
            topCustomers: [],
            inactiveCustomers: [],
            duplicateOrders: [],
            averageTicket: 0,
            stagnantProducts: [],
            newCustomers: [],
            cycleEndTime: null,
            topProducts: [],
            totalUnits: 0,
            salesByCategory: [],
            ordersByHour: [],
            customerRetention: [],
        };
    }
}
