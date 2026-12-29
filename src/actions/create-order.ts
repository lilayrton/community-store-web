"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { getStockUnitsForOrderItem } from "@/lib/stock-utils";

export async function getCheckoutProfile() {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) return null;

    const user = await prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: { name: true, email: true, phone: true, address: true, role: true }
    });

    if (!user) return null;

    const nameParts = (user.name || "").split(" ");
    const firstName = nameParts[0] || "";
    const lastName = nameParts.slice(1).join(" ") || "";

    return {
        firstName,
        lastName,
        email: user.email || "",
        phone: user.phone || "",
        address: user.address || "",
        isAdmin: user.role === 'ADMIN'
    };
}

type CartItem = {
    id: string;
    quantity: number;
    price: number;
};

type CustomerInfo = {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address: string;
    deliveryMethod: string;
    store: string;
    note?: string;
    targetCycleId?: string;
};

export async function createOrder(cart: CartItem[], customer: CustomerInfo) {
    console.log("Creating order for:", customer.email);

    if (!cart || cart.length === 0) {
        return { success: false, error: "El carrito está vacío" };
    }

    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
        return { success: false, error: "Debés iniciar sesión para realizar un pedido." };
    }
    const isAdmin = sessionUser.role === 'ADMIN';

    try {
        // 1. Transaction to ensure integrity
        const result = await prisma.$transaction(async (tx) => {
            // Validate Store is active (unless admin override)
            const storeRecord = await tx.store.findUnique({
                where: { slug: customer.store }
            });
            if (!storeRecord) {
                throw new Error("La sucursal seleccionada no existe.");
            }
            if (!storeRecord.isActive && !isAdmin) {
                throw new Error(`${storeRecord.name} se encuentra deshabilitada temporalmente. No se pueden procesar pedidos en este momento.`);
            }
            
            // Validate Cycle (Admin Override or Open Cycle)
            let cycleToLink = null;
            if (isAdmin && customer.targetCycleId) {
                cycleToLink = await tx.communityCycle.findUnique({
                    where: { id: customer.targetCycleId }
                });
                if (!cycleToLink) throw new Error("El ciclo seleccionado no existe.");
            } else {
                cycleToLink = await tx.communityCycle.findFirst({
                    where: { status: 'OPEN' }
                });
                if (!cycleToLink) {
                    throw new Error("La comunitaria se encuentra cerrada. No se pueden procesar nuevos pedidos en este momento.");
                }
            }

            // 2. Validate Products & Calculate Total
            let calculatedTotal = 0;
            const validItems = [];

            for (const item of cart) {
                const product = await tx.product.findUnique({
                    where: { id: item.id }
                });

                if (!product) throw new Error(`Producto no encontrado: ${item.id}`);

                // Check stock availability (Atomic check comes later during update, this is pre-validation)
                const stockUnitsNeeded = getStockUnitsForOrderItem(product, item.quantity);
                if (product.isStockTracked && product.stock < stockUnitsNeeded) {
                    throw new Error(`Stock insuficiente para ${product.name}. Disponibles: ${product.stock}`);
                }

                calculatedTotal += Number(product.price) * item.quantity;
                validItems.push({ product, quantity: item.quantity, price: product.price });
            }

            // 3. Find or Create User (prefer logged-in sessionUser.id so username-only users work seamlessly)
            let user = sessionUser
                ? await tx.user.findUnique({ where: { id: sessionUser.id } })
                : null;

            if (!user && customer.email) {
                user = await tx.user.findUnique({
                    where: { email: customer.email }
                });
            }

            const fullName = `${customer.firstName || ""} ${customer.lastName || ""}`.trim();

            if (!user) {
                user = await tx.user.create({
                    data: {
                        email: customer.email || undefined,
                        name: fullName || "Cliente",
                        password: "GUEST_PASSWORD_HASH",
                        role: "CUSTOMER",
                        address: customer.address || undefined,
                        phone: customer.phone || undefined
                    }
                });
            } else {
                const updateData: { address?: string; phone?: string; name?: string } = {};
                if (customer.address?.trim()) updateData.address = customer.address.trim();
                if (customer.phone?.trim()) updateData.phone = customer.phone.trim();
                if (fullName) updateData.name = fullName;

                if (Object.keys(updateData).length > 0) {
                    await tx.user.update({
                        where: { id: user.id },
                        data: updateData
                    });
                }
            }

            const finalTotal = calculatedTotal;

            // 4. Create Order
            const order = await tx.order.create({
                data: {
                    userId: user.id,
                    total: finalTotal,
                    status: "PENDING",
                    deliveryMethod: customer.deliveryMethod === "delivery" ? "delivery" : "pickup",
                    note: customer.note?.trim() || null,
                    cycleId: cycleToLink.id, // Link to validated cycle
                    store: customer.store, // Pass the store
                    items: {
                        create: validItems.map(item => ({
                            productId: item.product.id,
                            quantity: item.quantity,
                            price: item.price
                        }))
                    }
                }
            });

            // 5. Decrement Stock & Log (Now we have order.id)
            for (const item of validItems) {
                if (item.product.isStockTracked) {
                    const unitsToDeduct = getStockUnitsForOrderItem(item.product, item.quantity);
                    // Atomic decrement
                    const updateResult = await tx.product.updateMany({
                        where: {
                            id: item.product.id,
                            stock: { gte: unitsToDeduct }
                        },
                        data: {
                            stock: { decrement: unitsToDeduct }
                        }
                    });

                    if (updateResult.count === 0) {
                        throw new Error(`Stock insuficiente para ${item.product.name} (cambió durante el proceso).`);
                    }

                    await tx.stockLog.create({
                        data: {
                            productId: item.product.id,
                            productName: item.product.name,
                            oldStock: item.product.stock,
                            newStock: item.product.stock - unitsToDeduct,
                            change: -unitsToDeduct,
                            username: `Sistema / Pedido`,
                            referenceId: order.id, // Linked!
                            createdAt: new Date()
                        }
                    });
                }
            }

            // 6. Clear user's saved cloud cart if logged in
            if (sessionUser) {
                await tx.cart.deleteMany({
                    where: { userId: sessionUser.id }
                });
            }

            return order;
        });

        revalidatePath("/admin/orders");
        revalidatePath("/orders");
        revalidatePath("/");
        return { success: true, orderId: result.id };

    } catch (error: any) {
        console.error("Error creating order:", error);
        return { success: false, error: error.message || "Error al procesar el pedido" };
    }
}
