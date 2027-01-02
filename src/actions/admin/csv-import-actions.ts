"use server";

import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { CatalogProduct } from "./catalog-actions";
import { requireAdmin } from "@/lib/session";

function normalizeName(value: string): string {
    return value
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, " ");
}

function parseDelimitedCSV(content: string): Record<string, string>[] {
    const cleanContent = content.replace(/^\uFEFF/, "");
    const firstLine = cleanContent.split(/\r?\n/)[0] || "";
    const delimiter =
        (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ";" : ",";

    const rows: string[][] = [];
    let currentRow: string[] = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < cleanContent.length; i++) {
        const ch = cleanContent[i];
        const next = cleanContent[i + 1];

        if (inQuotes) {
            if (ch === '"' && next === '"') {
                field += '"';
                i++;
            } else if (ch === '"') {
                inQuotes = false;
            } else {
                field += ch;
            }
        } else {
            if (ch === '"') {
                inQuotes = true;
            } else if (ch === delimiter) {
                currentRow.push(field.trim());
                field = "";
            } else if (ch === "\r" && next === "\n") {
                currentRow.push(field.trim());
                rows.push(currentRow);
                currentRow = [];
                field = "";
                i++;
            } else if (ch === "\n") {
                currentRow.push(field.trim());
                rows.push(currentRow);
                currentRow = [];
                field = "";
            } else {
                field += ch;
            }
        }
    }

    if (field.length > 0 || currentRow.length > 0) {
        currentRow.push(field.trim());
        rows.push(currentRow);
    }

    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const result: Record<string, string>[] = [];

    for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        if (row.length === 1 && row[0] === "") continue;
        const obj: Record<string, string> = {};
        for (let c = 0; c < headers.length; c++) {
            obj[headers[c]] = row[c] ?? "";
        }
        result.push(obj);
    }
    return result;
}

function parsePackageInfo(description: string): {
    packageType: string;
    packageQuantity: number;
} {
    const desc = (description || "").trim();
    const norm = desc
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    let packageType = "Unidad";
    if (norm.includes("fraccion") || norm.includes("frac")) packageType = "Fraccion";
    else if (norm.includes("tira")) packageType = "Tira";
    else if (norm.includes("display") || norm.includes("disp")) packageType = "Display";
    else if (norm.includes("bolsa") || norm.includes("bol")) packageType = "Bolsa";
    else if (norm.includes("caja")) packageType = "Caja";
    else if (norm.includes("carton") || norm.includes("cart")) packageType = "Carton";

    // Extract quantity like "x16u", "12u", "x 30 u", "x6", "x20"
    let packageQuantity = 1;
    const qtyMatch =
        norm.match(/x\s*(\d+)\s*u?\b/) ||
        norm.match(/\b(\d+)\s*u\b/) ||
        norm.match(/x\s*(\d+)/);

    if (qtyMatch && qtyMatch[1]) {
        const parsed = parseInt(qtyMatch[1], 10);
        if (!Number.isNaN(parsed) && parsed > 0 && parsed <= 1000) {
            packageQuantity = parsed;
        }
    }

    return { packageType, packageQuantity };
}

export async function listCsvFilesInListas(): Promise<string[]> {
    try {
        await requireAdmin();
        const dir = path.join(process.cwd(), "listas");
        if (!fs.existsSync(dir)) return [];
        const files = fs
            .readdirSync(dir)
            .filter((f) => f.toLowerCase().endsWith(".csv"))
            .sort((a, b) => b.localeCompare(a));
        return files;
    } catch (error) {
        console.error("Error listing listas/ CSV files:", error);
        return [];
    }
}

export async function importMenuCsvContent(csvText: string): Promise<{
    products: CatalogProduct[];
    matchedCount: number;
    newCount: number;
}> {
    await requireAdmin();
    const rawRows = parseDelimitedCSV(csvText);
    if (rawRows.length === 0) {
        return { products: [], matchedCount: 0, newCount: 0 };
    }

    // Load all existing products to match by normalized name & preserve providers/IDs
    const existingProducts = await prisma.product.findMany({
        select: {
            id: true,
            name: true,
            category: true,
            provider: true,
            stock: true,
            isStockTracked: true,
        },
    });

    const existingByNormName = new Map<string, (typeof existingProducts)[number]>();
    for (const p of existingProducts) {
        existingByNormName.set(normalizeName(p.name), p);
    }

    // Sort CSV rows by menu_priority if present
    const indexedRows = rawRows
        .map((row, idx) => ({
            row,
            idx,
            priority: parseInt(row.menu_priority || String(idx), 10),
        }))
        .sort((a, b) => {
            const pa = Number.isNaN(a.priority) ? a.idx : a.priority;
            const pb = Number.isNaN(b.priority) ? b.idx : b.priority;
            return pa - pb || a.idx - b.idx;
        });

    const products: CatalogProduct[] = [];
    const seenIds = new Set<string>();
    let matchedCount = 0;
    let newCount = 0;

    for (const { row, idx } of indexedRows) {
        const name = (row.menu_name || row.name || row.nombre || "").trim();
        if (!name) continue;

        const rawPrice = (row.menu_price || row.price || row.precio || "0")
            .replace(/\$/g, "")
            .replace(/\./g, "")
            .replace(",", ".")
            .trim();
        const price = Math.round(parseFloat(rawPrice) || 0);
        const description = (row.menu_description || row.description || "").trim();
        const { packageType, packageQuantity } = parsePackageInfo(description);
        const unitPrice = packageQuantity > 0 ? Math.round(price / packageQuantity) : price;

        const match = existingByNormName.get(normalizeName(name));

        if (match && !seenIds.has(match.id)) {
            seenIds.add(match.id);
            matchedCount++;
            products.push({
                id: match.id,
                name,
                price,
                category: match.category || "General",
                format: description || `${packageType} x${packageQuantity}`,
                unitPrice,
                stock: match.stock,
                packageType,
                packageQuantity,
                isActive: true,
                isStockTracked: match.isStockTracked,
                provider: match.provider || null,
            });
        } else {
            const tempId = `MANUAL-CSV-${row.menu_id || idx}-${idx}`;
            seenIds.add(tempId);
            newCount++;
            products.push({
                id: tempId,
                name,
                price,
                category: "General",
                format: description || `${packageType} x${packageQuantity}`,
                unitPrice,
                stock: 0,
                packageType,
                packageQuantity,
                isActive: true,
                isStockTracked: false,
                provider: null,
            });
        }
    }

    return { products, matchedCount, newCount };
}

export async function importMenuCsvFromListas(filename: string) {
    await requireAdmin();
    // Prevent directory traversal
    const safeName = path.basename(filename);
    const filePath = path.join(process.cwd(), "listas", safeName);
    if (!fs.existsSync(filePath)) {
        return { products: [], matchedCount: 0, newCount: 0 };
    }
    const content = fs.readFileSync(filePath, "utf8");
    return importMenuCsvContent(content);
}
