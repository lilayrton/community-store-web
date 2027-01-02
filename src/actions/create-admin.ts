"use server";

import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { requireAdmin } from "@/lib/session";

export async function createAdminUser(data: FormData) {
    // 1. Security Check: Ensure caller is an Admin
    try {
        await requireAdmin();
    } catch {
        return { success: false, error: "No autorizado" };
    }

    // 2. Extract Data
    const name = data.get("name") as string;
    const username = data.get("username") as string;
    const email = data.get("email") as string; // Optional for admin? User requested username mostly.
    const password = data.get("password") as string;

    if (!name || !username || !password) {
        return { success: false, error: "Faltan datos obligatorios (Nombre, Usuario, Contraseña)" };
    }

    try {
        // 3. Check duplicates
        const existingUser = await prisma.user.findFirst({
            where: {
                OR: [
                    { username },
                    { email: email || undefined } // Check email only if provided
                ]
            }
        });

        if (existingUser) {
            return { success: false, error: "El usuario o email ya existe" };
        }

        // 4. Create Admin
        const hashedPassword = await bcrypt.hash(password, 10);

        await prisma.user.create({
            data: {
                name,
                username,
                email: email || null,
                password: hashedPassword,
                role: "ADMIN"
            }
        });

        return { success: true };
    } catch (error) {
        console.error("Error creating admin:", error);
        return { success: false, error: "Error interno al crear administrador" };
    }
}
