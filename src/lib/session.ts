import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { getJwtSecret } from "@/lib/jwt-secret";

export interface SessionUser {
    id: string;
    email: string;
    role: string;
    name: string | null;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
    const cookieStore = await cookies();
    const session = cookieStore.get("session")?.value;

    if (!session) {
        return null;
    }

    try {
        const { payload } = await jwtVerify(session, getJwtSecret(), {
            algorithms: ["HS256"],
        });

        return {
            id: payload.userId as string,
            email: payload.email as string,
            role: payload.role as string,
            name: payload.name as string | null,
        };
    } catch {
        return null;
    }
}

export async function requireAdmin(): Promise<SessionUser> {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
        throw new Error("No autorizado");
    }
    return user;
}
