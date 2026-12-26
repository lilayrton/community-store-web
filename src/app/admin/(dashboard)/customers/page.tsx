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
            _count: {
                select: { orders: true },
            },
        },
        orderBy: [{ name: "asc" }, { createdAt: "desc" }],
    });

    const items: CustomerListItem[] = customers.map((c) => ({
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
    }));

    return <CustomersClient customers={items} />;
}
