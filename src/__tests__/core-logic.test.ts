import test from "node:test";
import assert from "node:assert/strict";
import {
    isFractionPackage,
    getStockUnitsForOrderItem,
    getStockUnitShortLabel,
} from "../lib/stock-utils.ts";
import { getJwtSecret } from "../lib/jwt-secret.ts";
import {
    checkLoginRateLimit,
    recordFailedLogin,
    clearLoginRateLimit,
} from "../lib/rate-limit.ts";

test("isFractionPackage detects Fracción regardless of case or accents", () => {
    assert.equal(isFractionPackage("Fraccion"), true);
    assert.equal(isFractionPackage("Fracción"), true);
    assert.equal(isFractionPackage("  FRACCIÓN  "), true);
    assert.equal(isFractionPackage("Display"), false);
    assert.equal(isFractionPackage("Tira"), false);
    assert.equal(isFractionPackage(null), false);
    assert.equal(isFractionPackage(undefined), false);
});

test("getStockUnitsForOrderItem multiplies by packageQuantity only for Fraccion", () => {
    // Fraction x6: 2 ordered = 12 stock units
    assert.equal(
        getStockUnitsForOrderItem({ packageType: "Fracción", packageQuantity: 6 }, 2),
        12
    );
    // Fraction with missing/zero packageQuantity falls back to 1
    assert.equal(
        getStockUnitsForOrderItem({ packageType: "Fraccion", packageQuantity: null }, 3),
        3
    );
    assert.equal(
        getStockUnitsForOrderItem({ packageType: "Fraccion", packageQuantity: 0 }, 3),
        3
    );
    // Negative delta (restoring stock on edit) works proportionally
    assert.equal(
        getStockUnitsForOrderItem({ packageType: "Fracción", packageQuantity: 6 }, -2),
        -12
    );
    // Non-fraction packages deduct 1:1 regardless of packageQuantity
    assert.equal(
        getStockUnitsForOrderItem({ packageType: "Display", packageQuantity: 20 }, 2),
        2
    );
    assert.equal(
        getStockUnitsForOrderItem({ packageType: "Tira", packageQuantity: 10 }, 4),
        4
    );
    assert.equal(
        getStockUnitsForOrderItem({ packageType: "Unidad", packageQuantity: 1 }, 5),
        5
    );
});

test("getStockUnitShortLabel formats every package type cleanly", () => {
    assert.equal(getStockUnitShortLabel("Fracción", 6), "Uni (Frac ×6)");
    assert.equal(getStockUnitShortLabel("Display", 20), "Disp");
    assert.equal(getStockUnitShortLabel("Tira", 10), "Tira");
    assert.equal(getStockUnitShortLabel("Bolsa", 1), "Bol");
    assert.equal(getStockUnitShortLabel("Caja", 1), "Caja");
    assert.equal(getStockUnitShortLabel("Cartón", 10), "Cart");
    assert.equal(getStockUnitShortLabel(null, null), "Uni");
});

test("getJwtSecret uses JWT_SECRET when set", () => {
    const prev = process.env.JWT_SECRET;
    process.env.JWT_SECRET = "test_secret_value_123";
    const secret = getJwtSecret();
    assert.ok(secret instanceof Uint8Array);
    assert.ok(secret.length > 0);
    if (prev === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prev;
});

test("login rate limiter blocks after max attempts and resets on clear", () => {
    const key = "127.0.0.1:test@example.com";
    clearLoginRateLimit(key);

    assert.equal(checkLoginRateLimit(key, 3).allowed, true);
    recordFailedLogin(key);
    recordFailedLogin(key);
    assert.equal(checkLoginRateLimit(key, 3).allowed, true);

    recordFailedLogin(key);
    const blocked = checkLoginRateLimit(key, 3);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterMinutes >= 1);

    clearLoginRateLimit(key);
    assert.equal(checkLoginRateLimit(key, 3).allowed, true);
});
