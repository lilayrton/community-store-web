import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { getJwtSecret } from "@/lib/jwt-secret";

export async function getCurrentUser() {
    const cookieStore = await cookies();
    const session = cookieStore.get('session')?.value;

    if (!session) {
        return null;
    }

    try {
        const { payload } = await jwtVerify(session, getJwtSecret(), {
            algorithms: ['HS256'],
        });

        return {
            id: payload.userId as string,
            email: payload.email as string,
            role: payload.role as string,
            name: payload.name as string | null
        };
    } catch (error) {
        return null;
    }
}
