"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { revalidatePath } from "next/cache";

export type SavedCartItem = {
    productId: string;
    quantity: number;
};

export async function saveUserCart(
    storeSlug: string,
    items: SavedCartItem[],
    deliveryMethod: string
) {
    try {
        const user = await getCurrentUser();
        if (!user) {
            return { success: false };
        }

        const [activeCycle, store] = await Promise.all([
            prisma.communityCycle.findFirst({ where: { status: "OPEN" } }),
            prisma.store.findUnique({ where: { slug: storeSlug } }),
        ]);

        // Do not save cart if cycle is closed or store is disabled
        if (!activeCycle || !store || !store.isActive) {
            return { success: false };
        }

        const cleanItems = items
            .filter((item) => item.productId && item.quantity > 0)
            .map((item) => ({
                productId: item.productId,
                quantity: Math.floor(item.quantity),
            }));

        if (cleanItems.length === 0) {
            await prisma.cart.deleteMany({
                where: { userId: user.id },
            });
            revalidatePath("/");
            return { success: true, cleared: true };
        }

        await prisma.cart.upsert({
            where: { userId: user.id },
            update: {
                storeSlug,
                cycleId: activeCycle.id,
                deliveryMethod,
                items: cleanItems,
            },
            create: {
                userId: user.id,
                storeSlug,
                cycleId: activeCycle.id,
                deliveryMethod,
                items: cleanItems,
            },
        });

        revalidatePath("/");
        return { success: true };
    } catch (error) {
        console.error("Error saving user cart:", error);
        return { success: false };
    }
}

export async function clearUserCart() {
    try {
        const user = await getCurrentUser();
        if (!user) {
            return { success: false };
        }

        await prisma.cart.deleteMany({
            where: { userId: user.id },
        });

        revalidatePath("/");
        return { success: true };
    } catch (error) {
        console.error("Error clearing user cart:", error);
        return { success: false };
    }
}

export async function getStoreAvailability(slug: string) {
    try {
        const store = await prisma.store.findUnique({
            where: { slug },
            select: { name: true, isActive: true },
        });
        return store;
    } catch {
        return null;
    }
}

export async function getUserCloudCart() {
    try {
        const user = await getCurrentUser();
        if (!user) return null;

        const [cart, activeCycle] = await Promise.all([
            prisma.cart.findUnique({
                where: { userId: user.id },
            }),
            prisma.communityCycle.findFirst({
                where: { status: "OPEN" },
            }),
        ]);

        // If no cycle is open, pending carts cannot be continued
        if (!activeCycle || !cart || !Array.isArray(cart.items) || cart.items.length === 0) {
            return null;
        }

        // If the cart belongs to a different (old) cycle, delete it permanently
        if (cart.cycleId && cart.cycleId !== activeCycle.id) {
            await prisma.cart.deleteMany({ where: { userId: user.id } });
            return null;
        }

        // If the cart's store is closed/disabled, cannot continue ordering from it
        const store = await prisma.store.findUnique({
            where: { slug: cart.storeSlug },
            select: { isActive: true },
        });
        if (!store || !store.isActive) {
            return null;
        }

        const rawItems = cart.items as SavedCartItem[];
        const productIds = rawItems.map((i) => i.productId);

        const products = await prisma.product.findMany({
            where: {
                id: { in: productIds },
                isArchived: false,
            },
        });

        const productMap = new Map(products.map((p) => [p.id, p]));

        const hydratedItems = rawItems
            .map((raw) => {
                const p = productMap.get(raw.productId);
                if (!p || raw.quantity <= 0) return null;
                return {
                    id: p.id,
                    name: p.name,
                    description: p.description,
                    price: p.price.toNumber(),
                    category: p.category,
                    image: p.image,
                    quantity: raw.quantity,
                };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);

        if (hydratedItems.length === 0) {
            return null;
        }

        return {
            storeSlug: cart.storeSlug,
            cycleId: activeCycle.id,
            deliveryMethod: cart.deliveryMethod as "pickup" | "delivery",
            items: hydratedItems,
            updatedAt: cart.updatedAt,
        };
    } catch (error) {
        console.error("Error loading cloud cart:", error);
        return null;
    }
}
