const DEV_FALLBACK_SECRET = "dev_only_fallback_secret_not_for_production";

let cachedSecret: Uint8Array | null = null;

export function getJwtSecret(): Uint8Array {
    if (cachedSecret) return cachedSecret;

    const secret = process.env.JWT_SECRET;
    if (!secret || !secret.trim()) {
        if (process.env.NODE_ENV === "production") {
            throw new Error("JWT_SECRET environment variable is required in production.");
        }
        cachedSecret = new TextEncoder().encode(DEV_FALLBACK_SECRET);
        return cachedSecret;
    }

    cachedSecret = new TextEncoder().encode(secret);
    return cachedSecret;
}
