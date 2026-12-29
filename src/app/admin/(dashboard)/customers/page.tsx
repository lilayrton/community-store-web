import { prisma } from "@/lib/prisma";
import CustomersClient, { CustomerListItem } from "./CustomersClient";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
    const customers = await prisma.user.findMany({
        where: { role: "CUSTOMER" },
        select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true,
            formattedAddress: true,
            lat: true,
            lng: true,
            assignedStore: true,
            isActive: true,
            createdAt: true,
            legacyLastOrderAt: true,
            orders: {
                where: { status: { not: "CANCELLED" } },
                orderBy: { createdAt: "desc" },
                take: 1,
                select: { createdAt: true },
            },
            _count: {
                select: { orders: true },
            },
        },
        orderBy: [{ name: "asc" }, { createdAt: "desc" }],
    });

    const items: CustomerListItem[] = customers.map((c) => {
        const latestNewOrderAt = c.orders[0]?.createdAt ?? null;
        const legacyAt = c.legacyLastOrderAt ?? null;

        let effectiveLastOrderAt: Date | null = null;
        if (latestNewOrderAt && legacyAt) {
            effectiveLastOrderAt = latestNewOrderAt > legacyAt ? latestNewOrderAt : legacyAt;
        } else {
            effectiveLastOrderAt = latestNewOrderAt || legacyAt;
        }

        return {
            id: c.id,
            name: c.name || "Sin Nombre",
            email: c.email,
            phone: c.phone,
            address: c.address,
            formattedAddress: c.formattedAddress,
            lat: c.lat,
            lng: c.lng,
            assignedStore: c.assignedStore || "pendiente",
            isActive: c.isActive,
            createdAt: c.createdAt.toISOString(),
            ordersCount: c._count.orders,
            lastOrderAt: effectiveLastOrderAt ? effectiveLastOrderAt.toISOString() : null,
        };
    });

    return <CustomersClient customers={items} />;
}
