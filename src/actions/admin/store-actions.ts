"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { revalidatePath } from "next/cache";

async function requireAdmin() {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
        throw new Error("No autorizado. Se requieren permisos de administrador.");
    }
    return user;
}

function toSlug(value: string): string {
    return value
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

export type StoreInput = {
    name: string;
    slug?: string;
    address?: string;
    phone?: string;
    hours?: string;
    isActive: boolean;
};

export async function createStore(input: StoreInput) {
    try {
        await requireAdmin();

        const name = input.name.trim();
        if (!name) {
            return { success: false, error: "El nombre de la sucursal es obligatorio." };
        }

        const rawSlug = (input.slug?.trim() || name).replace(/^sucursal\s+/i, "");
        const slug = toSlug(rawSlug);
        if (!slug) {
            return { success: false, error: "No se pudo generar un identificador válido para la sucursal." };
        }

        const existing = await prisma.store.findUnique({ where: { slug } });
        if (existing) {
            return { success: false, error: `Ya existe una sucursal con el identificador "${slug}".` };
        }

        const store = await prisma.store.create({
            data: {
                name,
                slug,
                address: input.address?.trim() || null,
                phone: input.phone?.trim() || null,
                hours: input.hours?.trim() || null,
                isActive: input.isActive,
            },
        });

        revalidatePath("/admin/locations");
        revalidatePath("/");
        return { success: true, store };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Error al crear la ubicación.";
        return { success: false, error: message };
    }
}

export async function updateStore(id: string, input: StoreInput) {
    try {
        await requireAdmin();

        const name = input.name.trim();
        if (!name) {
            return { success: false, error: "El nombre de la sucursal es obligatorio." };
        }

        const existing = await prisma.store.findUnique({ where: { id } });
        if (!existing) {
            return { success: false, error: "Ubicación no encontrada." };
        }

        const store = await prisma.store.update({
            where: { id },
            data: {
                name,
                address: input.address?.trim() || null,
                phone: input.phone?.trim() || null,
                hours: input.hours?.trim() || null,
                isActive: input.isActive,
            },
        });

        revalidatePath("/admin/locations");
        revalidatePath(`/admin/locations/${id}`);
        revalidatePath("/");
        revalidatePath(`/store/${store.slug}`);
        return { success: true, store };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Error al actualizar la ubicación.";
        return { success: false, error: message };
    }
}

export async function toggleStoreStatus(id: string) {
    try {
        await requireAdmin();

        const existing = await prisma.store.findUnique({ where: { id } });
        if (!existing) {
            return { success: false, error: "Ubicación no encontrada." };
        }

        const store = await prisma.store.update({
            where: { id },
            data: { isActive: !existing.isActive },
        });

        revalidatePath("/admin/locations");
        revalidatePath(`/admin/locations/${id}`);
        revalidatePath("/");
        revalidatePath(`/store/${store.slug}`);
        return { success: true, isActive: store.isActive };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Error al cambiar el estado de la ubicación.";
        return { success: false, error: message };
    }
}

export async function deleteStore(id: string) {
    try {
        await requireAdmin();

        const existing = await prisma.store.findUnique({ where: { id } });
        if (!existing) {
            return { success: false, error: "Ubicación no encontrada." };
        }

        const ordersCount = await prisma.order.count({
            where: { store: existing.slug },
        });

        if (ordersCount > 0) {
            return {
                success: false,
                error: `No se puede eliminar porque tiene ${ordersCount} pedido(s) asociado(s). Desactivala en su lugar.`,
            };
        }

        await prisma.store.delete({ where: { id } });

        revalidatePath("/admin/locations");
        revalidatePath("/");
        revalidatePath(`/store/${existing.slug}`);
        return { success: true };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Error al eliminar la ubicación.";
        return { success: false, error: message };
    }
}
