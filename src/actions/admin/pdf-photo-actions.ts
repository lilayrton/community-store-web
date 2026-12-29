"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { revalidatePath } from "next/cache";

export interface PdfMatchCatalogProduct {
    id: string;
    name: string;
    category: string;
    provider: string | null;
    image: string | null;
    isArchived: boolean;
    inCurrentCatalog: boolean;
}

export interface PdfCatalogContext {
    products: PdfMatchCatalogProduct[];
    hasDraft: boolean;
    currentCatalogCount: number;
}

export async function getCatalogForPdfMatching(): Promise<PdfCatalogContext> {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
        throw new Error("No autorizado");
    }

    const [products, draft] = await Promise.all([
        prisma.product.findMany({
            orderBy: [{ isArchived: "asc" }, { name: "asc" }],
            select: {
                id: true,
                name: true,
                category: true,
                provider: true,
                image: true,
                isArchived: true,
            },
        }),
        prisma.catalogDraft.findUnique({
            where: { id: "default" },
            select: { data: true },
        }),
    ]);

    const draftIdSet = new Set<string>();
    if (draft && Array.isArray(draft.data)) {
        for (const item of draft.data as Array<{ id?: string; isActive?: boolean }>) {
            if (item?.id && item.isActive !== false) {
                draftIdSet.add(item.id);
            }
        }
    }

    const hasDraft = draftIdSet.size > 0;

    const mapped: PdfMatchCatalogProduct[] = products.map((p) => ({
        ...p,
        inCurrentCatalog: hasDraft ? draftIdSet.has(p.id) : !p.isArchived,
    }));

    const currentCatalogCount = mapped.filter((p) => p.inCurrentCatalog).length;

    return {
        products: mapped,
        hasDraft,
        currentCatalogCount,
    };
}

export async function revalidateAfterPhotoImport() {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") return;
    revalidatePath("/admin/products");
    revalidatePath("/store/malabia");
    revalidatePath("/store/alsina");
}
