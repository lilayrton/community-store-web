import { prisma } from "@/lib/prisma";
import CustomersMapClient, { CustomerMapItem } from "./CustomersMapClient";

export const dynamic = "force-dynamic";

export default async function CustomersMapPage() {
    const [activeCycle, customers] = await Promise.all([
        prisma.communityCycle.findFirst({
            where: { status: "OPEN" },
            orderBy: { createdAt: "desc" },
        }),
        prisma.user.findMany({
            where: { role: "CUSTOMER" },
            orderBy: [{ name: "asc" }, { createdAt: "desc" }],
            select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                address: true,
                formattedAddress: true,
                neighborhood: true,
                lat: true,
                lng: true,
                assignedStore: true,
                isActive: true,
            },
        }),
    ]);

    let orderedUserIds = new Set<string>();
    if (activeCycle) {
        const cycleOrders = await prisma.order.findMany({
            where: {
                OR: [
                    { cycleId: activeCycle.id },
                    { cycleId: null, createdAt: { gte: activeCycle.startDate } },
                ],
                userId: { not: null },
            },
            select: { userId: true },
        });
        orderedUserIds = new Set(
            cycleOrders.map((o) => o.userId).filter((id): id is string => Boolean(id))
        );
    }

    const items: CustomerMapItem[] = customers.map((c) => ({
        id: c.id,
        name: c.name || c.email || "Sin nombre",
        phone: c.phone,
        address: c.address,
        formattedAddress: c.formattedAddress,
        neighborhood: c.neighborhood,
        lat: c.lat,
        lng: c.lng,
        assignedStore: c.assignedStore || "alsina",
        isActive: c.isActive,
        orderedInCurrentCycle: orderedUserIds.has(c.id),
    }));

    return (
        <CustomersMapClient
            initialCustomers={items}
            activeCycleName={activeCycle?.name || null}
        />
    );
}
