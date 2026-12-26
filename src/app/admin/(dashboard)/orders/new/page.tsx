import { prisma } from "@/lib/prisma";
import NewAdminOrderClient from "./NewAdminOrderClient";

export const dynamic = "force-dynamic";

export default async function NewAdminOrderPage() {
    const [customers, products, cycles, stores] = await Promise.all([
        prisma.user.findMany({
            where: { role: "CUSTOMER" },
            orderBy: [{ name: "asc" }],
            select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                address: true,
                formattedAddress: true,
                assignedStore: true,
            },
        }),
        prisma.product.findMany({
            where: { isArchived: false },
            orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
            select: {
                id: true,
                name: true,
                price: true,
                provider: true,
                packageType: true,
                packageQuantity: true,
                stock: true,
                isStockTracked: true,
            },
        }),
        prisma.communityCycle.findMany({
            orderBy: { createdAt: "desc" },
            take: 10,
            select: {
                id: true,
                name: true,
                status: true,
            },
        }),
        prisma.store.findMany({
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: {
                slug: true,
                name: true,
                isActive: true,
            },
        }),
    ]);

    return (
        <NewAdminOrderClient
            customers={customers.map((c) => ({
                id: c.id,
                name: c.name || c.email || "Sin nombre",
                email: c.email,
                phone: c.phone,
                address: c.formattedAddress || c.address,
                assignedStore: c.assignedStore || "alsina",
            }))}
            products={products.map((p) => ({
                id: p.id,
                name: p.name,
                price: p.price.toNumber(),
                provider: p.provider,
                packageType: p.packageType,
                packageQuantity: p.packageQuantity,
                stock: p.stock,
                isStockTracked: p.isStockTracked,
            }))}
            cycles={cycles}
            stores={stores}
        />
    );
}
