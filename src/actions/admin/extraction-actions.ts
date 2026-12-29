"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";

export interface ExtractedProductRow {
    productId: string;
    name: string;
    provider: string;
    orderQuantity: number;
    unitLabel: string;
    rawQuantity: number;
    isFraction: boolean;
    packageQuantity: number;
    displayOrder: number;
    byStore: {
        alsina: number;
        malabia: number;
        other: number;
    };
}

export interface ProviderExtractionGroup {
    provider: string;
    items: ExtractedProductRow[];
    totalLines: number;
    totalOrderUnits: number;
}

export interface ExtractionCycleOption {
    id: string;
    name: string;
    status: string;
    startDate: string;
    endDate: string | null;
}

export interface ExtractionOrderOption {
    id: string;
    shortId: string;
    customerName: string;
    store: string;
    total: number;
    itemsCount: number;
    createdAt: string;
}

export interface ExtractionResponse {
    cycles: ExtractionCycleOption[];
    selectedCycleId: string | null;
    selectedCycleName: string | null;
    totalOrdersCount: number;
    cycleOrdersCount: number;
    orders: ExtractionOrderOption[];
    selectedOrderIds: string[] | null;
    groups: ProviderExtractionGroup[];
}

function normalizeText(value?: string | null): string {
    return (value || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function getUnitLabel(packageType?: string | null): { label: string; isFraction: boolean } {
    const norm = normalizeText(packageType);
    if (norm === "fraccion") {
        // After multiplying by packageQuantity, fractions are ordered as individual units ("Uni")
        return { label: "Uni", isFraction: true };
    }
    if (norm === "display") return { label: "Disp", isFraction: false };
    if (norm === "tira") return { label: "Tira", isFraction: false };
    if (norm === "bolsa") return { label: "Bol", isFraction: false };
    if (norm === "caja") return { label: "Caja", isFraction: false };
    if (norm === "carton") return { label: "Cart", isFraction: false };
    return { label: "Uni", isFraction: false };
}

export async function getExtractionData(
    requestedCycleId?: string,
    storeFilter: string = "all",
    selectedOrderIds?: string[] | null
): Promise<ExtractionResponse> {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
        throw new Error("No autorizado");
    }

    const cycles = await prisma.communityCycle.findMany({
        orderBy: { createdAt: "desc" },
        take: 15,
        select: {
            id: true,
            name: true,
            status: true,
            startDate: true,
            endDate: true,
        },
    });

    const serializedCycles: ExtractionCycleOption[] = cycles.map((c) => ({
        id: c.id,
        name: c.name,
        status: c.status,
        startDate: c.startDate.toISOString(),
        endDate: c.endDate ? c.endDate.toISOString() : null,
    }));

    const selectedCycle =
        (requestedCycleId ? cycles.find((c) => c.id === requestedCycleId) : null) ||
        cycles.find((c) => c.status === "OPEN") ||
        cycles[0] ||
        null;

    if (!selectedCycle) {
        return {
            cycles: serializedCycles,
            selectedCycleId: null,
            selectedCycleName: null,
            totalOrdersCount: 0,
            cycleOrdersCount: 0,
            orders: [],
            selectedOrderIds: null,
            groups: [],
        };
    }

    const baseOrderWhere: Record<string, unknown> = {
        status: { not: "CANCELLED" },
        OR: [
            { cycleId: selectedCycle.id },
            {
                cycleId: null,
                createdAt: {
                    gte: selectedCycle.startDate,
                    ...(selectedCycle.endDate ? { lte: selectedCycle.endDate } : {}),
                },
            },
        ],
    };

    if (storeFilter && storeFilter !== "all") {
        baseOrderWhere.store = storeFilter;
    }

    const cleanSelectedIds =
        Array.isArray(selectedOrderIds) && selectedOrderIds.length > 0
            ? Array.from(new Set(selectedOrderIds))
            : null;

    const itemOrderWhere: Record<string, unknown> = cleanSelectedIds
        ? { ...baseOrderWhere, id: { in: cleanSelectedIds } }
        : baseOrderWhere;

    const [cycleOrders, orderItems] = await Promise.all([
        prisma.order.findMany({
            where: baseOrderWhere,
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                store: true,
                total: true,
                createdAt: true,
                user: { select: { name: true } },
                _count: { select: { items: true } },
            },
        }),
        prisma.orderItem.findMany({
            where: { order: itemOrderWhere },
            select: {
                quantity: true,
                order: {
                    select: { store: true },
                },
                product: {
                    select: {
                        id: true,
                        name: true,
                        provider: true,
                        packageType: true,
                        packageQuantity: true,
                        displayOrder: true,
                    },
                },
            },
        }),
    ]);

    const serializedOrders: ExtractionOrderOption[] = cycleOrders.map((o) => ({
        id: o.id,
        shortId: o.id.slice(-6).toUpperCase(),
        customerName: o.user?.name?.trim() || "Cliente sin nombre",
        store: o.store || "alsina",
        total: Number(o.total),
        itemsCount: o._count.items,
        createdAt: o.createdAt.toISOString(),
    }));

    const validOrderIdSet = new Set(cycleOrders.map((o) => o.id));
    const effectiveSelectedIds = cleanSelectedIds
        ? cleanSelectedIds.filter((id) => validOrderIdSet.has(id))
        : null;
    const totalOrdersCount = effectiveSelectedIds
        ? effectiveSelectedIds.length
        : cycleOrders.length;

    const productMap = new Map<string, ExtractedProductRow>();

    for (const item of orderItems) {
        const p = item.product;
        if (!p) continue;

        const existing = productMap.get(p.id);
        const storeKey = (item.order.store || "").toLowerCase();

        if (existing) {
            existing.rawQuantity += item.quantity;
            if (storeKey === "alsina") existing.byStore.alsina += item.quantity;
            else if (storeKey === "malabia") existing.byStore.malabia += item.quantity;
            else existing.byStore.other += item.quantity;
        } else {
            const { label, isFraction } = getUnitLabel(p.packageType);
            const pkgQty = p.packageQuantity && p.packageQuantity > 0 ? p.packageQuantity : 1;

            productMap.set(p.id, {
                productId: p.id,
                name: p.name,
                provider: p.provider?.trim() || "Sin Asignar",
                orderQuantity: 0, // computed below
                unitLabel: label,
                rawQuantity: item.quantity,
                isFraction,
                packageQuantity: pkgQty,
                displayOrder: p.displayOrder ?? 0,
                byStore: {
                    alsina: storeKey === "alsina" ? item.quantity : 0,
                    malabia: storeKey === "malabia" ? item.quantity : 0,
                    other: storeKey !== "alsina" && storeKey !== "malabia" ? item.quantity : 0,
                },
            });
        }
    }

    // Finalize fraction multiplication & group by provider
    const providerMap = new Map<string, ExtractedProductRow[]>();

    for (const row of productMap.values()) {
        row.orderQuantity = row.isFraction
            ? row.rawQuantity * row.packageQuantity
            : row.rawQuantity;

        const list = providerMap.get(row.provider) || [];
        list.push(row);
        providerMap.set(row.provider, list);
    }

    const groups: ProviderExtractionGroup[] = Array.from(providerMap.entries())
        .map(([provider, items]) => {
            items.sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
            return {
                provider,
                items,
                totalLines: items.length,
                totalOrderUnits: items.reduce((sum, i) => sum + i.orderQuantity, 0),
            };
        })
        .sort((a, b) => {
            // Put "Sin Asignar" last, otherwise alphabetical
            if (a.provider === "Sin Asignar") return 1;
            if (b.provider === "Sin Asignar") return -1;
            return a.provider.localeCompare(b.provider);
        });

    return {
        cycles: serializedCycles,
        selectedCycleId: selectedCycle.id,
        selectedCycleName: selectedCycle.name,
        totalOrdersCount,
        cycleOrdersCount: cycleOrders.length,
        orders: serializedOrders,
        selectedOrderIds:
            effectiveSelectedIds && effectiveSelectedIds.length > 0
                ? effectiveSelectedIds
                : null,
        groups,
    };
}
