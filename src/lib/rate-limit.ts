interface AttemptRecord {
    count: number;
    resetAt: number;
}

const attempts = new Map<string, AttemptRecord>();

const DEFAULT_MAX_ATTEMPTS = 8;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export function checkLoginRateLimit(
    key: string,
    maxAttempts = DEFAULT_MAX_ATTEMPTS,
    windowMs = DEFAULT_WINDOW_MS
): { allowed: boolean; retryAfterMinutes: number } {
    const now = Date.now();
    const record = attempts.get(key);

    if (!record || now > record.resetAt) {
        return { allowed: true, retryAfterMinutes: 0 };
    }

    if (record.count >= maxAttempts) {
        const retryAfterMinutes = Math.max(1, Math.ceil((record.resetAt - now) / 60000));
        return { allowed: false, retryAfterMinutes };
    }

    return { allowed: true, retryAfterMinutes: 0 };
}

export function recordFailedLogin(key: string, windowMs = DEFAULT_WINDOW_MS): void {
    const now = Date.now();
    const record = attempts.get(key);

    if (!record || now > record.resetAt) {
        attempts.set(key, { count: 1, resetAt: now + windowMs });
    } else {
        record.count += 1;
    }

    // Opportunistic cleanup so memory stays bounded
    if (attempts.size > 1000) {
        for (const [k, v] of attempts.entries()) {
            if (now > v.resetAt) attempts.delete(k);
        }
    }
}

export function clearLoginRateLimit(key: string): void {
    attempts.delete(key);
}
