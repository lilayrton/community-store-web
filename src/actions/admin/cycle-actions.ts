"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { captureCycleSnapshots } from "./cycle-snapshots";
import { requireAdmin } from "@/lib/session";

export async function openCycle(name: string) {
    try {
        await requireAdmin();
    } catch {
        return { success: false, error: "No autorizado" };
    }
    if (!name) {
        return { success: false, error: "El nombre es obligatorio" };
    }

    try {
        // 1. Close all currently open cycles and persist their analytics snapshots
        const openCycles = await prisma.communityCycle.findMany({
            where: { status: "OPEN" },
            select: { id: true }
        });

        await prisma.communityCycle.updateMany({
            where: { status: "OPEN" },
            data: { 
                status: "CLOSED",
                endDate: new Date()
            }
        });

        for (const openCycleItem of openCycles) {
            await captureCycleSnapshots(openCycleItem.id);
        }

        // 2. Clear all pending carts from previous cycles
        await prisma.cart.deleteMany({});

        // 3. Create the new cycle
        const newCycle = await prisma.communityCycle.create({
            data: {
                name,
                startDate: new Date(),
                status: "OPEN"
            }
        });

        revalidatePath("/admin");
        revalidatePath("/");
        return { success: true, cycle: newCycle };
    } catch (error) {
        console.error("Error opening cycle:", error);
        return { success: false, error: "Error al abrir la comunitaria" };
    }
}

export async function closeCycle(id: string) {
    try {
        await requireAdmin();
        await prisma.communityCycle.update({
            where: { id },
            data: { 
                status: "CLOSED",
                endDate: new Date()
            }
        });

        // Persist frozen analytics snapshot for this cycle across all stores
        await captureCycleSnapshots(id);

        revalidatePath("/admin");
        revalidatePath("/admin/orders");
        revalidatePath("/");
        return { success: true };
    } catch (error) {
        console.error("Error closing cycle:", error);
        return { success: false, error: "Error al cerrar la comunitaria" };
    }
}

export async function reopenCycle(id: string) {
    try {
        await requireAdmin();
        await prisma.communityCycle.update({
            where: { id },
            data: { 
                status: "OPEN",
                endDate: null
            }
        });

        revalidatePath("/admin");
        revalidatePath("/");
        return { success: true };
    } catch (error) {
        console.error("Error reopening cycle:", error);
        return { success: false, error: "Error al reabrir la comunitaria" };
    }
}

export async function getActiveCycle() {
    try {
        return await prisma.communityCycle.findFirst({
            where: { status: "OPEN" },
            orderBy: { createdAt: "desc" }
        });
    } catch (error) {
        console.error("Error fetching active cycle:", error);
        return null;
    }
}

export async function getPastCycles(take = 10) {
    try {
        await requireAdmin();
        return await prisma.communityCycle.findMany({
            where: { status: "CLOSED" },
            orderBy: { createdAt: "desc" },
            take
        });
    } catch (error) {
        console.error("Error fetching past cycles:", error);
        return [];
    }
}

export async function getCatalogReadySummary() {
    try {
        await requireAdmin();
        const agg = await prisma.product.aggregate({
            where: { isArchived: false },
            _count: { id: true },
            _max: { updatedAt: true },
        });
        return {
            activeProductsCount: agg._count.id,
            lastUpdatedAt: agg._max.updatedAt ? agg._max.updatedAt.toISOString() : null,
        };
    } catch (error) {
        console.error("Error fetching catalog summary:", error);
        return { activeProductsCount: 0, lastUpdatedAt: null };
    }
}
