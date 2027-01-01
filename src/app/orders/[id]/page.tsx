import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import Link from "next/link";
import { Store } from "lucide-react";
import { UserMenu } from "@/components/user-menu";
import {
    CustomerOrderDetail,
    type CatalogProductDTO,
} from "@/components/customer-order-editor";

export const dynamic = "force-dynamic";

export default async function CustomerOrderDetailsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
        redirect("/login");
    }

    const { id } = await params;

    const order = await prisma.order.findUnique({
        where: { id },
        include: {
            items: {
                include: {
                    product: true,
                },
                orderBy: {
                    id: "asc",
                },
            },
            cycle: {
                select: {
                    status: true,
                },
            },
            user: {
                select: {
                    address: true,
                },
            },
        },
    });

    if (!order || order.userId !== sessionUser.id) {
        notFound();
    }

    const [storeRecord, activeOpenCycle] = await Promise.all([
        prisma.store.findFirst({
            where: { slug: order.store },
            select: { name: true, address: true, hours: true },
        }),
        order.cycle
            ? Promise.resolve(null)
            : prisma.communityCycle.findFirst({
                  where: { status: "OPEN" },
                  select: { id: true },
              }),
    ]);

    const isCycleOpen = order.cycle
        ? order.cycle.status === "OPEN"
        : Boolean(activeOpenCycle);

    const canEdit =
        isCycleOpen && order.status !== "CANCELLED" && order.status !== "COMPLETED";

    let catalogProducts: CatalogProductDTO[] = [];
    if (canEdit) {
        const rawProducts = await prisma.product.findMany({
            where: { isArchived: false },
            orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
            select: {
                id: true,
                name: true,
                category: true,
                price: true,
                image: true,
                format: true,
                isStockTracked: true,
                stock: true,
            },
        });
        catalogProducts = rawProducts.map((p) => ({
            id: p.id,
            name: p.name,
            category: p.category,
            price: Number(p.price),
            image: p.image,
            format: p.format,
            isStockTracked: p.isStockTracked,
            stock: p.stock,
        }));
    }

    const serializedOrder = {
        id: order.id,
        createdAt: order.createdAt.toISOString(),
        status: order.status,
        total: Number(order.total),
        deliveryMethod: (order.deliveryMethod === "delivery" ? "delivery" : "pickup") as
            | "pickup"
            | "delivery",
        note: order.note,
        store: order.store,
        customerAddress: order.user?.address ?? null,
        items: order.items.map((item) => ({
            productId: item.productId,
            name: item.product.name,
            image: item.product.image,
            format: item.product.format,
            quantity: item.quantity,
            price: Number(item.price),
        })),
    };

    const storeInfo = {
        name: storeRecord?.name || order.store,
        address: storeRecord?.address ?? null,
        hours: storeRecord?.hours ?? null,
    };

    return (
        <div className="min-h-screen bg-[#f6f7fb] text-slate-900 relative overflow-hidden flex flex-col font-sans">
            {/* Ambient Background Mesh */}
            <div
                className="pointer-events-none fixed inset-0 z-0"
                style={{
                    backgroundImage:
                        "radial-gradient(at 10% 0%, rgba(99, 102, 241, 0.09) 0px, transparent 50%), radial-gradient(at 90% 10%, rgba(249, 115, 22, 0.07) 0px, transparent 45%)",
                }}
            />

            {/* Sticky Glass Header */}
            <header className="w-full h-16 px-4 md:px-8 flex justify-between items-center z-50 sticky top-0 bg-white/85 backdrop-blur-xl border-b border-slate-200/80">
                <Link href="/" className="flex items-center gap-3 group">
                    <div className="w-9 h-9 bg-gradient-to-br from-orange-500 to-amber-500 rounded-xl flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105">
                        <Store className="w-4.5 h-4.5 text-white" />
                    </div>
                    <span className="font-display font-bold text-lg md:text-xl tracking-tight text-slate-900">
                        ComunitariasCaba
                    </span>
                </Link>
                <UserMenu user={sessionUser} />
            </header>

            <main className="relative z-10 flex-1 w-full max-w-4xl mx-auto px-4 md:px-8 py-8 md:py-10">
                <CustomerOrderDetail
                    order={serializedOrder}
                    storeInfo={storeInfo}
                    canEdit={canEdit}
                    catalogProducts={catalogProducts}
                />
            </main>
        </div>
    );
}
