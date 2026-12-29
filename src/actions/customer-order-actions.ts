"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { getStockUnitsForOrderItem } from "@/lib/stock-utils";

export interface CustomerOrderEditPayload {
    items: Array<{
        productId: string;
        quantity: number;
    }>;
    deliveryMethod: "pickup" | "delivery";
    note: string | null;
}

export async function updateCustomerOrder(
    orderId: string,
    payload: CustomerOrderEditPayload
): Promise<{ success: boolean; error?: string }> {
    try {
        const sessionUser = await getCurrentUser();
        if (!sessionUser) {
            return { success: false, error: "Debés iniciar sesión para modificar tu pedido." };
        }

        // Normalize & merge duplicate productIds
        const mergedMap = new Map<string, number>();
        for (const rawItem of payload.items || []) {
            if (!rawItem.productId) continue;
            const qty = Math.floor(Number(rawItem.quantity));
            if (!Number.isFinite(qty) || qty <= 0) continue;
            mergedMap.set(rawItem.productId, (mergedMap.get(rawItem.productId) || 0) + qty);
        }

        if (mergedMap.size === 0) {
            return {
                success: false,
                error: "El pedido debe tener al menos un producto.",
            };
        }

        const cleanDeliveryMethod = payload.deliveryMethod === "delivery" ? "delivery" : "pickup";
        const cleanNote = payload.note?.trim() ? payload.note.trim() : null;

        await prisma.$transaction(async (tx) => {
            const order = await tx.order.findUnique({
                where: { id: orderId },
                include: {
                    cycle: true,
                    items: {
                        include: {
                            product: true,
                        },
                    },
                },
            });

            if (!order || order.userId !== sessionUser.id) {
                throw new Error("Pedido no encontrado.");
            }

            if (order.status === "CANCELLED" || order.status === "COMPLETED") {
                throw new Error("Este pedido ya está finalizado y no puede modificarse.");
            }

            // Strictly require the order's community cycle to be OPEN
            if (order.cycle) {
                if (order.cycle.status !== "OPEN") {
                    throw new Error(
                        "La comunitaria ya se cerró. No es posible modificar este pedido."
                    );
                }
            } else {
                const openCycle = await tx.communityCycle.findFirst({
                    where: { status: "OPEN" },
                    select: { id: true },
                });
                if (!openCycle) {
                    throw new Error(
                        "La comunitaria ya se cerró. No es posible modificar este pedido."
                    );
                }
            }

            // Map existing items by productId (handle potential duplicates defensively)
            const existingByProduct = new Map<
                string,
                { itemIds: string[]; quantity: number; price: number }
            >();
            for (const item of order.items) {
                const prev = existingByProduct.get(item.productId);
                if (prev) {
                    prev.itemIds.push(item.id);
                    prev.quantity += item.quantity;
                } else {
                    existingByProduct.set(item.productId, {
                        itemIds: [item.id],
                        quantity: item.quantity,
                        price: Number(item.price),
                    });
                }
            }

            // Collect all involved product IDs (existing + newly requested)
            const allProductIds = Array.from(
                new Set([...existingByProduct.keys(), ...mergedMap.keys()])
            );

            const dbProducts = await tx.product.findMany({
                where: { id: { in: allProductIds } },
            });
            const productMap = new Map(dbProducts.map((p) => [p.id, p]));

            // Validate newly added products exist and are active
            for (const [productId] of mergedMap.entries()) {
                const product = productMap.get(productId);
                if (!product) {
                    throw new Error("Uno de los productos seleccionados ya no existe.");
                }
                if (!existingByProduct.has(productId) && product.isArchived) {
                    throw new Error(`El producto "${product.name}" ya no está disponible.`);
                }
            }

            // Reconcile stock atomically for all tracked products
            for (const productId of allProductIds) {
                const oldQty = existingByProduct.get(productId)?.quantity || 0;
                const newQty = mergedMap.get(productId) || 0;
                const diff = newQty - oldQty;

                if (diff === 0) continue;

                const product = productMap.get(productId);
                if (!product || !product.isStockTracked) continue;

                if (diff > 0) {
                    const unitsToDeduct = getStockUnitsForOrderItem(product, diff);
                    const updated = await tx.product.updateMany({
                        where: {
                            id: product.id,
                            stock: { gte: unitsToDeduct },
                        },
                        data: {
                            stock: { decrement: unitsToDeduct },
                        },
                    });

                    if (updated.count === 0) {
                        throw new Error(
                            `Stock insuficiente para ${product.name}. Disponibles: ${product.stock}.`
                        );
                    }

                    await tx.stockLog.create({
                        data: {
                            productId: product.id,
                            productName: product.name,
                            oldStock: product.stock,
                            newStock: product.stock - unitsToDeduct,
                            change: -unitsToDeduct,
                            username: "Cliente (Edición Pedido)",
                            referenceId: order.id,
                        },
                    });
                } else {
                    const unitsToRestore = getStockUnitsForOrderItem(product, Math.abs(diff));
                    await tx.product.update({
                        where: { id: product.id },
                        data: {
                            stock: { increment: unitsToRestore },
                        },
                    });

                    await tx.stockLog.create({
                        data: {
                            productId: product.id,
                            productName: product.name,
                            oldStock: product.stock,
                            newStock: product.stock + unitsToRestore,
                            change: unitsToRestore,
                            username: "Cliente (Edición Pedido)",
                            referenceId: order.id,
                        },
                    });
                }
            }

            // Apply OrderItem changes (preserve original price for existing items)
            let newTotal = 0;

            for (const [productId, existing] of existingByProduct.entries()) {
                const newQty = mergedMap.get(productId);
                if (!newQty) {
                    await tx.orderItem.deleteMany({
                        where: { id: { in: existing.itemIds } },
                    });
                } else {
                    const [primaryId, ...duplicateIds] = existing.itemIds;
                    if (duplicateIds.length > 0) {
                        await tx.orderItem.deleteMany({
                            where: { id: { in: duplicateIds } },
                        });
                    }
                    if (newQty !== existing.quantity || duplicateIds.length > 0) {
                        await tx.orderItem.update({
                            where: { id: primaryId },
                            data: { quantity: newQty },
                        });
                    }
                    newTotal += newQty * existing.price;
                }
            }

            for (const [productId, newQty] of mergedMap.entries()) {
                if (existingByProduct.has(productId)) continue;
                const product = productMap.get(productId)!;
                const unitPrice = Number(product.price);
                await tx.orderItem.create({
                    data: {
                        orderId: order.id,
                        productId: product.id,
                        quantity: newQty,
                        price: product.price,
                    },
                });
                newTotal += newQty * unitPrice;
            }

            // Update Order total, deliveryMethod and note
            await tx.order.update({
                where: { id: order.id },
                data: {
                    total: newTotal,
                    deliveryMethod: cleanDeliveryMethod,
                    note: cleanNote,
                },
            });
        });

        revalidatePath("/orders");
        revalidatePath(`/orders/${orderId}`);
        revalidatePath("/admin/orders");
        revalidatePath(`/admin/orders/${orderId}`);
        revalidatePath("/admin/orders/extraction");
        revalidatePath("/admin");
        revalidatePath("/admin/inventory");
        revalidatePath("/");

        return { success: true };
    } catch (error: unknown) {
        const message =
            error instanceof Error ? error.message : "No se pudieron guardar los cambios.";
        console.error("Error updating customer order:", error);
        return { success: false, error: message };
    }
}
