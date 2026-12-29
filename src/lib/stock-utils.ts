export function isFractionPackage(packageType?: string | null): boolean {
    const norm = (packageType || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    return norm === "fraccion";
}

/**
 * Computes how many real inventory units should be deducted/restored for an order item.
 * - Displays, Tiras, Bolsas, Cajas, Unidades: 1 item ordered = 1 stock unit.
 * - Fracción (e.g. Prime x6): 1 fraction ordered = packageQuantity stock units (e.g. 6 units).
 */
export function getStockUnitsForOrderItem(
    product: { packageType?: string | null; packageQuantity?: number | null },
    orderQuantity: number
): number {
    if (isFractionPackage(product.packageType)) {
        const mult =
            product.packageQuantity && product.packageQuantity > 0
                ? product.packageQuantity
                : 1;
        return orderQuantity * mult;
    }
    return orderQuantity;
}

export function getStockUnitShortLabel(
    packageType?: string | null,
    packageQuantity?: number | null
): string {
    if (isFractionPackage(packageType)) {
        const mult = packageQuantity && packageQuantity > 0 ? packageQuantity : 1;
        return `Uni (Frac ×${mult})`;
    }
    const norm = (packageType || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    if (norm === "display") return "Disp";
    if (norm === "tira") return "Tira";
    if (norm === "bolsa") return "Bol";
    if (norm === "caja") return "Caja";
    if (norm === "carton") return "Cart";
    return "Uni";
}
