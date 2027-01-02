"use server";

import { prisma } from "@/lib/prisma";
import { CatalogProduct } from "./catalog-actions";
import { requireAdmin } from "@/lib/session";

export interface ProviderSummaryItem {
    provider: string;
    totalProducts: number;
    lastUpdatedAt: string | null;
    snapshotsCount: number;
}

export interface ProviderSnapshotOption {
    id: string;
    provider: string;
    cycleName: string | null;
    itemCount: number;
    productIds: string[];
    createdAt: string;
}

export async function getAvailableProvidersSummary(): Promise<ProviderSummaryItem[]> {
    try {
        await requireAdmin();
        const [groupedProducts, groupedSnapshots] = await Promise.all([
            prisma.product.groupBy({
                by: ["provider"],
                where: { provider: { not: null } },
                _count: { id: true },
                _max: { updatedAt: true },
            }),
            prisma.providerCatalogSnapshot.groupBy({
                by: ["provider"],
                _count: { id: true },
            }),
        ]);

        const snapshotMap = new Map(
            groupedSnapshots.map((s) => [s.provider, s._count.id])
        );

        return groupedProducts
            .filter((g) => g.provider && g.provider.trim().length > 0)
            .map((g) => {
                const prov = g.provider!.trim();
                return {
                    provider: prov,
                    totalProducts: g._count.id,
                    lastUpdatedAt: g._max.updatedAt ? g._max.updatedAt.toISOString() : null,
                    snapshotsCount: snapshotMap.get(prov) || 0,
                };
            })
            .sort((a, b) => a.provider.localeCompare(b.provider));
    } catch (error) {
        console.error("Error fetching providers summary:", error);
        return [];
    }
}

export async function getProviderImportOptions(provider: string): Promise<{
    snapshots: ProviderSnapshotOption[];
    allProducts: CatalogProduct[];
}> {
    try {
        await requireAdmin();
        const [snapshots, products] = await Promise.all([
            prisma.providerCatalogSnapshot.findMany({
                where: { provider },
                orderBy: { createdAt: "desc" },
                take: 10,
            }),
            prisma.product.findMany({
                where: { provider },
                orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
            }),
        ]);

        const mappedProducts: CatalogProduct[] = products.map((p) => ({
            id: p.id,
            name: p.name,
            price: Number(p.price),
            category: p.category,
            format: p.format,
            unitPrice: p.unitPrice ? Number(p.unitPrice) : null,
            stock: p.stock,
            packageType: p.packageType,
            packageQuantity: p.packageQuantity,
            isActive: true,
            isStockTracked: p.isStockTracked || false,
            provider: p.provider,
        }));

        const mappedSnapshots: ProviderSnapshotOption[] = snapshots.map((s) => ({
            id: s.id,
            provider: s.provider,
            cycleName: s.cycleName,
            itemCount: s.itemCount,
            productIds: Array.isArray(s.productIds) ? (s.productIds as string[]) : [],
            createdAt: s.createdAt.toISOString(),
        }));

        return {
            snapshots: mappedSnapshots,
            allProducts: mappedProducts,
        };
    } catch (error) {
        console.error("Error fetching provider import options:", error);
        return { snapshots: [], allProducts: [] };
    }
}
