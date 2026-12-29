"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { getStockUnitsForOrderItem, isFractionPackage } from "@/lib/stock-utils";
import quinteroOct12Seed from "@/data/quintero-oct12-seed.json";

export interface QuinteroProductRow {
    id: string;
    name: string;
    category: string;
    price: number;
    costPrice: number;
    stock: number;
    totalValue: number;
    cycleSoldUnits: number;
    packageType: string | null;
    packageQuantity: number | null;
    isFraction: boolean;
    provider: string | null;
}

export interface QuinteroHistoryEntry {
    id: string;
    productId: string;
    productName: string;
    oldStock: number;
    newStock: number;
    change: number;
    username: string | null;
    referenceId: string | null;
    createdAt: string;
}

export interface QuinteroDashboardData {
    activeCycleName: string | null;
    products: QuinteroProductRow[];
    history: QuinteroHistoryEntry[];
    kpis: {
        totalCapital: number;
        totalProducts: number;
        inStockCount: number;
        lowStockCount: number;
        outOfStockCount: number;
        cycleTotalSoldUnits: number;
    };
}

export interface MigrationCatalogOption {
    id: string;
    name: string;
    category: string;
    packageType: string | null;
    packageQuantity: number | null;
    currentStock: number;
    currentCostPrice: number;
    isStockTracked: boolean;
}

export interface QuinteroMigrationRow {
    rowIndex: number;
    excelName: string;
    stock: number;
    costPrice: number;
    matchedProductId: string | null;
    matchedProductName: string | null;
    matchScore: number;
    createName: string;
    included: boolean;
}

export interface QuinteroMigrationPreview {
    rows: QuinteroMigrationRow[];
    catalogOptions: MigrationCatalogOption[];
}

async function requireAdmin() {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
        throw new Error("No autorizado");
    }
    return user;
}

function normalizeForMatch(str: string): string {
    return str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function scoreMatch(excelName: string, dbName: string): number {
    const a = normalizeForMatch(excelName);
    const b = normalizeForMatch(dbName);
    if (!a || !b) return 0;
    if (a === b) return 100;
    if (b.includes(a) || a.includes(b)) return 85;

    const tokensA = a.split(" ").filter((t) => t.length >= 2);
    const tokensB = b.split(" ").filter((t) => t.length >= 2);
    if (tokensA.length === 0 || tokensB.length === 0) return 0;

    let hits = 0;
    for (const ta of tokensA) {
        if (tokensB.some((tb) => tb === ta || tb.startsWith(ta) || ta.startsWith(tb))) {
            hits++;
        }
    }
    const recall = hits / tokensA.length;
    const precision = hits / tokensB.length;
    return Math.round((recall * 0.7 + precision * 0.3) * 80);
}

export async function getQuinteroDashboardData(): Promise<QuinteroDashboardData> {
    await requireAdmin();

    const [products, activeCycle, historyRows] = await Promise.all([
        prisma.product.findMany({
            where: { isStockTracked: true },
            orderBy: { name: "asc" },
            select: {
                id: true,
                name: true,
                category: true,
                price: true,
                costPrice: true,
                stock: true,
                packageType: true,
                packageQuantity: true,
                provider: true,
            },
        }),
        prisma.communityCycle.findFirst({
            where: { status: "OPEN" },
            select: { id: true, name: true, startDate: true },
        }),
        prisma.stockLog.findMany({
            orderBy: { createdAt: "desc" },
            take: 60,
        }),
    ]);

    const soldMap = new Map<string, number>();

    if (activeCycle && products.length > 0) {
        const trackedIds = products.map((p) => p.id);
        const orderItems = await prisma.orderItem.findMany({
            where: {
                productId: { in: trackedIds },
                order: {
                    status: { not: "CANCELLED" },
                    OR: [
                        { cycleId: activeCycle.id },
                        { cycleId: null, createdAt: { gte: activeCycle.startDate } },
                    ],
                },
            },
            select: {
                productId: true,
                quantity: true,
                product: {
                    select: { packageType: true, packageQuantity: true },
                },
            },
        });

        for (const item of orderItems) {
            const units = getStockUnitsForOrderItem(item.product, item.quantity);
            soldMap.set(item.productId, (soldMap.get(item.productId) || 0) + units);
        }
    }

    let totalCapital = 0;
    let inStockCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let cycleTotalSoldUnits = 0;

    const rows: QuinteroProductRow[] = products.map((p) => {
        const costPrice = p.costPrice ? Number(p.costPrice) : 0;
        const stock = p.stock;
        const totalValue = Math.max(0, stock) * costPrice;
        const cycleSoldUnits = soldMap.get(p.id) || 0;

        totalCapital += totalValue;
        cycleTotalSoldUnits += cycleSoldUnits;
        if (stock <= 0) outOfStockCount++;
        else {
            inStockCount++;
            if (stock <= 5) lowStockCount++;
        }

        return {
            id: p.id,
            name: p.name,
            category: p.category,
            price: Number(p.price),
            costPrice,
            stock,
            totalValue,
            cycleSoldUnits,
            packageType: p.packageType,
            packageQuantity: p.packageQuantity,
            isFraction: isFractionPackage(p.packageType),
            provider: p.provider,
        };
    });

    const history: QuinteroHistoryEntry[] = historyRows.map((h) => ({
        id: h.id,
        productId: h.productId,
        productName: h.productName,
        oldStock: h.oldStock,
        newStock: h.newStock,
        change: h.change,
        username: h.username,
        referenceId: h.referenceId,
        createdAt: h.createdAt.toISOString(),
    }));

    return {
        activeCycleName: activeCycle?.name ?? null,
        products: rows,
        history,
        kpis: {
            totalCapital,
            totalProducts: rows.length,
            inStockCount,
            lowStockCount,
            outOfStockCount,
            cycleTotalSoldUnits,
        },
    };
}

export async function registerQuinteroRestock(input: {
    productId: string;
    addedQuantity: number;
    newCostPrice?: number | null;
    note?: string;
}) {
    await requireAdmin();

    const qty = Math.floor(Number(input.addedQuantity));
    if (!qty || qty <= 0) {
        return { success: false, error: "La cantidad a ingresar debe ser mayor a 0." };
    }

    try {
        await prisma.$transaction(async (tx) => {
            const product = await tx.product.findUnique({
                where: { id: input.productId },
            });
            if (!product) throw new Error("Producto no encontrado");

            const newStock = product.stock + qty;
            const updateData: { stock: number; costPrice?: number } = { stock: newStock };
            if (
                input.newCostPrice !== undefined &&
                input.newCostPrice !== null &&
                !Number.isNaN(Number(input.newCostPrice)) &&
                Number(input.newCostPrice) >= 0
            ) {
                updateData.costPrice = Number(input.newCostPrice);
            }

            await tx.product.update({
                where: { id: product.id },
                data: updateData,
            });

            await tx.stockLog.create({
                data: {
                    productId: product.id,
                    productName: product.name,
                    oldStock: product.stock,
                    newStock,
                    change: qty,
                    username: "Compra / Ingreso",
                    referenceId: input.note?.trim() || null,
                },
            });
        });

        revalidatePath("/admin/inventory");
        return { success: true };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Error al registrar ingreso";
        return { success: false, error: message };
    }
}

export async function updateQuinteroProductInline(input: {
    productId: string;
    stock?: number;
    costPrice?: number;
    isStockTracked?: boolean;
}) {
    await requireAdmin();

    try {
        await prisma.$transaction(async (tx) => {
            const product = await tx.product.findUnique({
                where: { id: input.productId },
            });
            if (!product) throw new Error("Producto no encontrado");

            const updateData: {
                stock?: number;
                costPrice?: number;
                isStockTracked?: boolean;
                provider?: string;
            } = {};

            if (input.costPrice !== undefined && !Number.isNaN(Number(input.costPrice))) {
                updateData.costPrice = Math.max(0, Number(input.costPrice));
            }
            if (input.isStockTracked !== undefined) {
                updateData.isStockTracked = input.isStockTracked;
                if (input.isStockTracked && !product.provider) {
                    updateData.provider = "Quintero";
                }
            }
            if (input.stock !== undefined && !Number.isNaN(Number(input.stock))) {
                const nextStock = Math.floor(Number(input.stock));
                if (nextStock !== product.stock) {
                    updateData.stock = nextStock;
                    await tx.stockLog.create({
                        data: {
                            productId: product.id,
                            productName: product.name,
                            oldStock: product.stock,
                            newStock: nextStock,
                            change: nextStock - product.stock,
                            username: "Ajuste Manual",
                        },
                    });
                }
            }

            if (Object.keys(updateData).length > 0) {
                await tx.product.update({
                    where: { id: product.id },
                    data: updateData,
                });
            }
        });

        revalidatePath("/admin/inventory");
        return { success: true };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Error al actualizar producto";
        return { success: false, error: message };
    }
}

export async function createQuinteroProductWithIncome(input: {
    name: string;
    category?: string;
    packageType?: string;
    packageQuantity?: number;
    initialStock: number;
    costPrice: number;
    salePrice?: number;
    note?: string;
}) {
    await requireAdmin();

    const name = input.name.trim();
    if (!name) {
        return { success: false, error: "Ingresá el nombre del producto." };
    }

    const stock = Math.max(0, Math.floor(Number(input.initialStock) || 0));
    const costPrice = Math.max(0, Number(input.costPrice) || 0);
    const salePrice =
        input.salePrice !== undefined && input.salePrice > 0
            ? Number(input.salePrice)
            : costPrice;
    const packageType = input.packageType?.trim() || "Display";
    const packageQuantity =
        packageType === "Fraccion"
            ? Math.max(1, Math.floor(Number(input.packageQuantity) || 1))
            : Math.max(1, Math.floor(Number(input.packageQuantity) || 1));

    try {
        await prisma.$transaction(async (tx) => {
            const created = await tx.product.create({
                data: {
                    name,
                    category: input.category?.trim() || "Quintero",
                    price: salePrice,
                    costPrice,
                    stock,
                    isStockTracked: true,
                    isArchived: false,
                    provider: "Quintero",
                    packageType,
                    packageQuantity,
                },
            });

            if (stock > 0) {
                await tx.stockLog.create({
                    data: {
                        productId: created.id,
                        productName: created.name,
                        oldStock: 0,
                        newStock: stock,
                        change: stock,
                        username: "Compra / Ingreso",
                        referenceId: input.note?.trim() || "Alta de producto",
                    },
                });
            }
        });

        revalidatePath("/admin/inventory");
        revalidatePath("/admin/products");
        return { success: true };
    } catch (error: unknown) {
        const message =
            error instanceof Error ? error.message : "Error al crear el producto";
        return { success: false, error: message };
    }
}

export async function searchCatalogForQuintero(query: string) {
    await requireAdmin();

    const products = await prisma.product.findMany({
        where: {
            isStockTracked: false,
            ...(query.trim()
                ? { name: { contains: query.trim(), mode: "insensitive" } }
                : {}),
        },
        orderBy: { name: "asc" },
        take: 40,
        select: {
            id: true,
            name: true,
            category: true,
            price: true,
            costPrice: true,
            packageType: true,
            packageQuantity: true,
        },
    });

    return products.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        price: Number(p.price),
        costPrice: p.costPrice ? Number(p.costPrice) : 0,
        packageType: p.packageType,
        packageQuantity: p.packageQuantity,
    }));
}

export async function getQuinteroMigrationPreview(): Promise<QuinteroMigrationPreview> {
    await requireAdmin();

    const allProducts = await prisma.product.findMany({
        orderBy: { name: "asc" },
        select: {
            id: true,
            name: true,
            category: true,
            packageType: true,
            packageQuantity: true,
            stock: true,
            costPrice: true,
            isStockTracked: true,
        },
    });

    const catalogOptions: MigrationCatalogOption[] = allProducts.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        packageType: p.packageType,
        packageQuantity: p.packageQuantity,
        currentStock: p.stock,
        currentCostPrice: p.costPrice ? Number(p.costPrice) : 0,
        isStockTracked: p.isStockTracked,
    }));

    const rows: QuinteroMigrationRow[] = quinteroOct12Seed.map((seed, idx) => {
        let best: MigrationCatalogOption | null = null;
        let bestScore = 0;

        for (const opt of catalogOptions) {
            const s = scoreMatch(seed.excelName, opt.name);
            if (s > bestScore) {
                bestScore = s;
                best = opt;
            }
        }

        const matched = bestScore >= 45 ? best : null;

        return {
            rowIndex: idx,
            excelName: seed.excelName,
            stock: seed.stock,
            costPrice: seed.costPrice,
            matchedProductId: matched ? matched.id : null,
            matchedProductName: matched ? matched.name : null,
            matchScore: matched ? bestScore : 0,
            createName: seed.excelName,
            included: seed.stock > 0 || matched !== null,
        };
    });

    return { rows, catalogOptions };
}

export async function applyQuinteroMigration(
    rows: Array<{
        excelName: string;
        stock: number;
        costPrice: number;
        matchedProductId: string | null;
        createName: string;
        included: boolean;
    }>
) {
    await requireAdmin();

    const activeRows = rows.filter((r) => r.included);
    if (activeRows.length === 0) {
        return { success: false, error: "No seleccionaste ningún producto para migrar." };
    }

    try {
        let updatedCount = 0;
        let createdCount = 0;

        const matchedIds = Array.from(
            new Set(
                activeRows
                    .map((r) => r.matchedProductId)
                    .filter((id): id is string => Boolean(id))
            )
        );

        // Fetch all matched products in ONE query instead of 65 sequential findUnique calls
        const existingProducts = matchedIds.length > 0
            ? await prisma.product.findMany({
                  where: { id: { in: matchedIds } },
                  select: { id: true, name: true, stock: true },
              })
            : [];
        const existingMap = new Map(existingProducts.map((p) => [p.id, p]));

        const logsToCreate: Array<{
            productId: string;
            productName: string;
            oldStock: number;
            newStock: number;
            change: number;
            username: string;
            referenceId: string;
        }> = [];

        // Process in parallel chunks of 10 (fast and avoids 5s interactive transaction timeout)
        const CHUNK_SIZE = 10;
        for (let i = 0; i < activeRows.length; i += CHUNK_SIZE) {
            const chunk = activeRows.slice(i, i + CHUNK_SIZE);
            await Promise.all(
                chunk.map(async (row) => {
                    const cleanStock = Math.max(0, Math.floor(Number(row.stock) || 0));
                    const cleanCost = Math.max(0, Number(row.costPrice) || 0);

                    if (row.matchedProductId) {
                        const existing = existingMap.get(row.matchedProductId);
                        if (!existing) return;

                        await prisma.product.update({
                            where: { id: existing.id },
                            data: {
                                isStockTracked: true,
                                provider: "Quintero",
                                stock: cleanStock,
                                costPrice: cleanCost,
                            },
                        });

                        logsToCreate.push({
                            productId: existing.id,
                            productName: existing.name,
                            oldStock: existing.stock,
                            newStock: cleanStock,
                            change: cleanStock - existing.stock,
                            username: "Migración Excel Quintero",
                            referenceId: "STOCK QUINTERO 12 OCT",
                        });
                        updatedCount++;
                    } else {
                        const name = (row.createName || row.excelName).trim();
                        if (!name) return;

                        const created = await prisma.product.create({
                            data: {
                                name,
                                category: "Quintero",
                                price: cleanCost > 0 ? cleanCost : 0,
                                costPrice: cleanCost,
                                stock: cleanStock,
                                isStockTracked: true,
                                isArchived: false,
                                provider: "Quintero",
                                packageType: "Display",
                                packageQuantity: 1,
                            },
                        });

                        logsToCreate.push({
                            productId: created.id,
                            productName: created.name,
                            oldStock: 0,
                            newStock: cleanStock,
                            change: cleanStock,
                            username: "Migración Excel Quintero",
                            referenceId: "STOCK QUINTERO 12 OCT",
                        });
                        createdCount++;
                    }
                })
            );
        }

        if (logsToCreate.length > 0) {
            await prisma.stockLog.createMany({ data: logsToCreate });
        }

        revalidatePath("/admin/inventory");
        revalidatePath("/admin/products");
        return { success: true, updatedCount, createdCount };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Error al aplicar la migración";
        return { success: false, error: message };
    }
}
