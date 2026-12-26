"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";

export async function updateCustomerAdmin(
    customerId: string,
    data: {
        name: string;
        email: string;
        phone: string;
        address: string;
        formattedAddress?: string | null;
        neighborhood?: string | null;
        lat?: number | null;
        lng?: number | null;
        assignedStore: string;
        isActive: boolean;
        password?: string;
    }
) {
    try {
        const currentUser = await getCurrentUser();
        if (!currentUser || currentUser.role !== "ADMIN") {
            return { success: false, message: "No autorizado" };
        }

        const updateData: {
            name: string;
            email: string | null;
            phone: string | null;
            address: string | null;
            formattedAddress?: string | null;
            neighborhood?: string | null;
            lat?: number | null;
            lng?: number | null;
            assignedStore: string;
            isActive: boolean;
            password?: string;
        } = {
            name: data.name.trim(),
            email: data.email.trim() || null,
            phone: data.phone.trim() || null,
            address: data.address.trim() || null,
            assignedStore: data.assignedStore,
            isActive: data.isActive,
        };

        if (data.formattedAddress !== undefined) {
            updateData.formattedAddress = data.formattedAddress;
        }
        if (data.neighborhood !== undefined) {
            updateData.neighborhood = data.neighborhood;
        }
        if (data.lat !== undefined) {
            updateData.lat = data.lat;
        }
        if (data.lng !== undefined) {
            updateData.lng = data.lng;
        }

        const trimmedPassword = data.password?.trim();
        let passwordChanged = false;

        if (trimmedPassword) {
            if (trimmedPassword.length < 4) {
                return {
                    success: false,
                    message: "La contraseña debe tener al menos 4 caracteres",
                };
            }
            updateData.password = await bcrypt.hash(trimmedPassword, 10);
            passwordChanged = true;
        }

        await prisma.user.update({
            where: { id: customerId },
            data: updateData,
        });

        revalidatePath(`/admin/customers/${customerId}`);
        revalidatePath("/admin/customers");
        revalidatePath("/admin/customers/map");

        return {
            success: true,
            message: passwordChanged
                ? "Cliente y contraseña actualizados correctamente"
                : "Cliente actualizado correctamente",
        };
    } catch (error) {
        console.error("Error updating customer:", error);
        return { success: false, message: "Error al actualizar el cliente" };
    }
}
