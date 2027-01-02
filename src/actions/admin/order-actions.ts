"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireAdmin } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { getStockUnitsForOrderItem } from "@/lib/stock-utils";

const ALLOWED_ORDER_STATUSES = ["PENDING", "PREPARING", "READY", "COMPLETED", "CANCELLED"] as const;

export async function updateOrderStatus(orderId: string, newStatus: string) {
    try {
        const user = await getCurrentUser();
        if (!user || user.role !== "ADMIN") {
            return { success: false, error: "No autorizado" };
        }

        if (!ALLOWED_ORDER_STATUSES.includes(newStatus as (typeof ALLOWED_ORDER_STATUSES)[number])) {
            return { success: false, error: "Estado de pedido inválido" };
        }

        await prisma.order.update({
            where: { id: orderId },
            data: { status: newStatus },
        });

        revalidatePath("/admin/orders");
        revalidatePath(`/admin/orders/${orderId}`);
        revalidatePath("/admin/orders/extraction");
        revalidatePath("/admin");
        revalidatePath("/orders");
        revalidatePath("/");

        return { success: true };
    } catch (error) {
        console.error("Error updating order status:", error);
        return { success: false, error: "Error al actualizar el estado del pedido" };
    }
}

export interface OrderItemPreview {
    id: string;
    quantity: number;
    price: number;
    subtotal: number;
    productName: string;
    packageType: string | null;
    packageQuantity: number | null;
    provider: string | null;
}

export async function getOrderItemsPreview(orderId: string): Promise<{
    success: boolean;
    items?: OrderItemPreview[];
    total?: number;
    error?: string;
}> {
    try {
        const user = await getCurrentUser();
        if (!user || user.role !== "ADMIN") {
            return { success: false, error: "No autorizado" };
        }

        const rawItems = await prisma.orderItem.findMany({
            where: { orderId },
            select: {
                id: true,
                quantity: true,
                price: true,
                product: {
                    select: {
                        name: true,
                        packageType: true,
                        packageQuantity: true,
                        provider: true,
                        displayOrder: true,
                    },
                },
            },
            orderBy: { id: "asc" },
        });

        const items: OrderItemPreview[] = rawItems.map((item) => {
            const unitPrice = Number(item.price);
            return {
                id: item.id,
                quantity: item.quantity,
                price: unitPrice,
                subtotal: unitPrice * item.quantity,
                productName: item.product?.name || "Producto",
                packageType: item.product?.packageType || null,
                packageQuantity: item.product?.packageQuantity ?? null,
                provider: item.product?.provider || null,
            };
        });

        const total = items.reduce((sum, i) => sum + i.subtotal, 0);
        return { success: true, items, total };
    } catch (error) {
        console.error("Error fetching order items preview:", error);
        return { success: false, error: "Error al cargar los productos del pedido" };
    }
}

export async function createAdminOrder(payload: {
    customerId: string;
    store: string;
    cycleId: string;
    status?: string;
    items: Array<{ productId: string; quantity: number }>;
}) {
    try {
        const admin = await getCurrentUser();
        if (!admin || admin.role !== "ADMIN") {
            return { success: false, error: "No autorizado" };
        }

        if (!payload.customerId) {
            return { success: false, error: "Tenés que seleccionar un cliente." };
        }
        if (!payload.cycleId) {
            return { success: false, error: "Tenés que seleccionar un ciclo comunitario." };
        }
        const cleanItems = payload.items.filter((i) => i.productId && i.quantity > 0);
        if (cleanItems.length === 0) {
            return { success: false, error: "Agregá al menos un producto al pedido." };
        }

        const orderStatus = ALLOWED_ORDER_STATUSES.includes(
            (payload.status || "PENDING") as (typeof ALLOWED_ORDER_STATUSES)[number]
        )
            ? payload.status || "PENDING"
            : "PENDING";

        const createdOrder = await prisma.$transaction(async (tx) => {
            const [customer, cycle, dbProducts] = await Promise.all([
                tx.user.findUnique({ where: { id: payload.customerId }, select: { id: true } }),
                tx.communityCycle.findUnique({ where: { id: payload.cycleId }, select: { id: true } }),
                tx.product.findMany({
                    where: { id: { in: cleanItems.map((i) => i.productId) } },
                }),
            ]);

            if (!customer) throw new Error("El cliente seleccionado no existe.");
            if (!cycle) throw new Error("El ciclo seleccionado no existe.");

            const productMap = new Map(dbProducts.map((p) => [p.id, p]));
            let total = 0;

            const validItems = cleanItems.map((item) => {
                const product = productMap.get(item.productId);
                if (!product) throw new Error(`Producto no encontrado: ${item.productId}`);
                const qty = Math.floor(item.quantity);
                total += Number(product.price) * qty;
                return { product, quantity: qty, price: product.price };
            });

            const order = await tx.order.create({
                data: {
                    userId: customer.id,
                    store: payload.store || "alsina",
                    cycleId: cycle.id,
                    status: orderStatus,
                    total,
                    items: {
                        create: validItems.map((i) => ({
                            productId: i.product.id,
                            quantity: i.quantity,
                            price: i.price,
                        })),
                    },
                },
            });

            // Decrement stock & log for tracked (Quintero) products
            for (const item of validItems) {
                if (item.product.isStockTracked) {
                    const unitsToDeduct = getStockUnitsForOrderItem(item.product, item.quantity);
                    const newStock = item.product.stock - unitsToDeduct;
                    await tx.product.update({
                        where: { id: item.product.id },
                        data: { stock: newStock },
                    });

                    await tx.stockLog.create({
                        data: {
                            productId: item.product.id,
                            productName: item.product.name,
                            oldStock: item.product.stock,
                            newStock,
                            change: -unitsToDeduct,
                            username: `Admin (Pedido Manual)`,
                            referenceId: order.id,
                        },
                    });
                }
            }

            return order;
        });

        revalidatePath("/admin/orders");
        revalidatePath("/admin/orders/extraction");
        revalidatePath("/admin");
        revalidatePath("/admin/customers");
        revalidatePath("/admin/customers/map");
        revalidatePath("/admin/inventory");

        return { success: true, orderId: createdOrder.id };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Error al crear el pedido";
        console.error("Error creating admin order:", error);
        return { success: false, error: message };
    }
}

export async function getProductsForOrder(query: string) {
    try {
        await requireAdmin();
        const products = await prisma.product.findMany({
            where: {
                isArchived: false,
                name: {
                    contains: query,
                }
            },
            take: 20,
            orderBy: { name: 'asc' }
        });
        
        const plainProducts = products.map((p: any) => ({
            ...p,
            price: Number(p.price),
            costPrice: p.costPrice ? Number(p.costPrice) : null,
            unitPrice: p.unitPrice ? Number(p.unitPrice) : null,
        }));

        return { success: true, products: plainProducts };
    } catch (error) {
        console.error("Error fetching products:", error);
        return { success: false, error: "Error al buscar productos" };
    }
}

export async function updateOrderItemQuantity(orderId: string, itemId: string, newQuantity: number) {
    try {
        await requireAdmin();
        if (newQuantity < 1) {
            return { success: false, error: "La cantidad no puede ser menor a 1" };
        }

        let warning = null;

        await prisma.$transaction(async (tx) => {
            const item = await tx.orderItem.findUnique({
                where: { id: itemId },
                include: { product: true }
            });

            if (!item) throw new Error("Item no encontrado");

            const diff = newQuantity - item.quantity;

            if (diff !== 0 && item.product.isStockTracked) {
                const unitsDiff = getStockUnitsForOrderItem(item.product, diff);
                const newStock = item.product.stock - unitsDiff;
                
                if (newStock < 0) {
                    warning = `Atención: El stock de ${item.product.name} quedó en negativo (${newStock}).`;
                }

                await tx.product.update({
                    where: { id: item.productId },
                    data: { stock: newStock }
                });

                await tx.stockLog.create({
                    data: {
                        productId: item.productId,
                        productName: item.product.name,
                        oldStock: item.product.stock,
                        newStock: newStock,
                        change: -unitsDiff,
                        referenceId: orderId,
                        username: "Admin (Edición Pedido)",
                    }
                });
            }

            await tx.orderItem.update({
                where: { id: itemId },
                data: { quantity: newQuantity }
            });

            // Recalculate total
            const allItems = await tx.orderItem.findMany({
                where: { orderId }
            });
            const newTotal = allItems.reduce((acc, curr) => acc + (curr.quantity * Number(curr.price)), 0);

            await tx.order.update({
                where: { id: orderId },
                data: { total: newTotal }
            });
        });

        revalidatePath(`/admin/orders/${orderId}`);
        return { success: true, warning };
    } catch (error: any) {
        console.error("Error updating quantity:", error);
        return { success: false, error: error.message || "Error al actualizar cantidad" };
    }
}

export async function removeOrderItem(orderId: string, itemId: string) {
    try {
        await requireAdmin();
        await prisma.$transaction(async (tx) => {
            const item = await tx.orderItem.findUnique({
                where: { id: itemId },
                include: { product: true }
            });

            if (!item) throw new Error("Item no encontrado");

            if (item.product.isStockTracked) {
                const unitsToRestore = getStockUnitsForOrderItem(item.product, item.quantity);
                const newStock = item.product.stock + unitsToRestore;
                
                await tx.product.update({
                    where: { id: item.productId },
                    data: { stock: newStock }
                });

                await tx.stockLog.create({
                    data: {
                        productId: item.productId,
                        productName: item.product.name,
                        oldStock: item.product.stock,
                        newStock: newStock,
                        change: unitsToRestore,
                        referenceId: orderId,
                        username: "Admin (Eliminación Ítem)",
                    }
                });
            }

            await tx.orderItem.delete({
                where: { id: itemId }
            });

            // Recalculate total
            const allItems = await tx.orderItem.findMany({
                where: { orderId }
            });
            const newTotal = allItems.reduce((acc, curr) => acc + (curr.quantity * Number(curr.price)), 0);

            await tx.order.update({
                where: { id: orderId },
                data: { total: newTotal }
            });
        });

        revalidatePath(`/admin/orders/${orderId}`);
        revalidatePath("/admin/orders");
        revalidatePath("/admin/orders/extraction");
        return { success: true };
    } catch (error: any) {
        console.error("Error removing item:", error);
        return { success: false, error: error.message || "Error al eliminar el producto" };
    }
}

export async function addOrderItemToOrder(orderId: string, productId: string, quantity: number) {
    try {
        await requireAdmin();
        if (quantity < 1) {
            return { success: false, error: "La cantidad no puede ser menor a 1" };
        }

        let warning = null;

        await prisma.$transaction(async (tx) => {
            const product = await tx.product.findUnique({
                where: { id: productId }
            });

            if (!product) throw new Error("Producto no encontrado");

            // Check if item already exists in order
            const existingItem = await tx.orderItem.findFirst({
                where: { orderId, productId }
            });

            if (existingItem) {
                throw new Error("El producto ya está en el pedido. Modifica su cantidad.");
            }

            if (product.isStockTracked) {
                const unitsToDeduct = getStockUnitsForOrderItem(product, quantity);
                const newStock = product.stock - unitsToDeduct;
                
                if (newStock < 0) {
                    warning = `Atención: El stock de ${product.name} quedó en negativo (${newStock}).`;
                }

                await tx.product.update({
                    where: { id: productId },
                    data: { stock: newStock }
                });

                await tx.stockLog.create({
                    data: {
                        productId: product.id,
                        productName: product.name,
                        oldStock: product.stock,
                        newStock: newStock,
                        change: -unitsToDeduct,
                        referenceId: orderId,
                        username: "Admin (Agregado Pedido)",
                    }
                });
            }

            await tx.orderItem.create({
                data: {
                    orderId,
                    productId,
                    quantity,
                    price: product.price
                }
            });

            // Recalculate total
            const allItems = await tx.orderItem.findMany({
                where: { orderId }
            });
            const newTotal = allItems.reduce((acc, curr) => acc + (curr.quantity * Number(curr.price)), 0);

            await tx.order.update({
                where: { id: orderId },
                data: { total: newTotal }
            });
        });

        revalidatePath(`/admin/orders/${orderId}`);
        return { success: true, warning };
    } catch (error: any) {
        console.error("Error adding item:", error);
        return { success: false, error: error.message || "Error al agregar el producto" };
    }
}
