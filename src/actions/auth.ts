"use server";

import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { cookies, headers } from "next/headers";
import { getJwtSecret } from "@/lib/jwt-secret";
import {
    checkLoginRateLimit,
    recordFailedLogin,
    clearLoginRateLimit,
} from "@/lib/rate-limit";

export async function login(formData: FormData) {
    const rawIdentifier = (formData.get("username") as string) || (formData.get("email") as string) || "";
    const identifier = rawIdentifier.trim();
    const password = formData.get("password") as string;

    if (!identifier || !password) {
        return { success: false, error: "Ingresá tu email o usuario y contraseña." };
    }

    const reqHeaders = await headers();
    const ip =
        reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        reqHeaders.get("x-real-ip") ||
        "unknown";
    const rateLimitKey = `${ip}:${identifier.toLowerCase()}`;

    const rateCheck = checkLoginRateLimit(rateLimitKey);
    if (!rateCheck.allowed) {
        return {
            success: false,
            error: `Demasiados intentos fallidos. Probá de nuevo en ${rateCheck.retryAfterMinutes} min.`,
        };
    }

    try {
        // 1. Find user by email OR username (case-insensitive)
        const user = await prisma.user.findFirst({
            where: {
                OR: [
                    { email: { equals: identifier, mode: "insensitive" } },
                    { username: { equals: identifier, mode: "insensitive" } }
                ]
            }
        });

        if (!user) {
            recordFailedLogin(rateLimitKey);
            return { success: false, error: "Credenciales inválidas" };
        }

        // 2. Verify password (normalize PHP $2y$ bcrypt prefix to $2a$ for bcryptjs compatibility)
        const normalizedHash = user.password.replace(/^\$2y\$/, "$2a$");
        const isValid = await bcrypt.compare(password, normalizedHash);

        if (!isValid) {
            recordFailedLogin(rateLimitKey);
            return { success: false, error: "Credenciales inválidas" };
        }

        clearLoginRateLimit(rateLimitKey);

        // 3. Generate Session Token (JWT)
        const token = await new SignJWT({
            userId: user.id,
            email: user.email || user.username || 'unknown',
            role: user.role,
            name: user.name
        })
            .setProtectedHeader({ alg: 'HS256' })
            .setIssuedAt()
            .setExpirationTime('60d') // Session lasts 60 days for seamless PWA experience
            .sign(getJwtSecret());

        // 4. Set Cookie
        const cookieStore = await cookies();
        cookieStore.set('session', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 24 * 60, // 60 days
            path: '/'
        });

        return { success: true, role: user.role };

    } catch (error) {
        console.error("Login error:", error);
        return { success: false, error: "Error interno al iniciar sesión" };
    }
}

export async function logout() {
    const cookieStore = await cookies();
    cookieStore.delete('session');
}
