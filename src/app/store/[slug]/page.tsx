import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { getUserCloudCart } from "@/actions/cart";
import StoreClient, { Product } from "./StoreClient";
import { Product as PrismaProduct } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function StorePage({ params }: { params: Promise<{ slug: string }> }) {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
        redirect("/login");
    }

    const { slug } = await params;

    // Check Store existence and active status
    const store = await prisma.store.findUnique({
        where: { slug },
    });

    if (!store || !store.isActive) {
        return (
            <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col items-center justify-center p-4 text-center">
                <div className="bg-white dark:bg-zinc-900 p-8 rounded-2xl shadow-lg border border-zinc-200 dark:border-zinc-800 max-w-md w-full">
                    <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 mb-2">
                        {store ? "Sucursal Deshabilitada" : "Sucursal no encontrada"}
                    </h1>
                    <p className="text-zinc-500 dark:text-zinc-400 mb-6">
                        {store
                            ? `${store.name} se encuentra temporalmente cerrada y no está recibiendo pedidos.`
                            : "La sucursal que buscás no existe."}
                    </p>
                    <Link
                        href="/"
                        className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 rounded-lg transition-colors"
                    >
                        Volver a elegir tienda
                    </Link>
                </div>
            </div>
        );
    }

    // Check for Active Cycle
    const activeCycle = await prisma.communityCycle.findFirst({
        where: { status: 'OPEN' }
    });

    if (!activeCycle) {
        return (
            <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col items-center justify-center p-4 text-center">
                <div className="bg-white dark:bg-zinc-900 p-8 rounded-2xl shadow-lg border border-zinc-200 dark:border-zinc-800 max-w-md w-full">
                    <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 mb-2">
                        Tienda Cerrada
                    </h1>
                    <p className="text-zinc-500 dark:text-zinc-400 mb-6">
                        Actualmente no hay una comunitaria activa. <br />
                        ¡Volvemos pronto!
                    </p>
                    <div className="text-xs text-zinc-300 dark:text-zinc-700 font-mono">
                        Sin ciclo activo
                    </div>
                </div>
            </div>
        );
    }

    // Fetch cloud cart and products in parallel
    const [cloudCart, products] = await Promise.all([
        getUserCloudCart(),
        prisma.product.findMany({
            where: { isArchived: false },
            orderBy: { displayOrder: 'asc' }
        }).catch((e) => {
            console.error("CRITICAL ERROR fetching products:", e);
            return [] as PrismaProduct[];
        }),
    ]);

    // Fetch customer profile if logged in so they can confirm directly without re-entering data
    let customerProfile: {
        firstName: string;
        lastName: string;
        email: string;
        phone: string;
        address: string;
        isAdmin: boolean;
    } | null = null;

    if (sessionUser) {
        const dbUser = await prisma.user.findUnique({
            where: { id: sessionUser.id },
            select: { name: true, email: true, phone: true, address: true, formattedAddress: true, role: true },
        });
        if (dbUser) {
            const nameParts = (dbUser.name || "").trim().split(/\s+/);
            customerProfile = {
                firstName: nameParts[0] || "",
                lastName: nameParts.slice(1).join(" ") || "",
                email: dbUser.email || "",
                phone: dbUser.phone || "",
                address: dbUser.formattedAddress || dbUser.address || "",
                isAdmin: dbUser.role === "ADMIN",
            };
        }
    }

    // Serialize products for client (Decimal to number, filter fields)
    const serializedProducts: Product[] = products.map(p => ({
        id: p.id,
        name: p.name,
        description: p.description,
        price: p.price.toNumber(),
        category: p.category,
        image: p.image,
    }));

    return (
        <StoreClient
            products={serializedProducts}
            storeName={store.name}
            activeCycleId={activeCycle.id}
            isLoggedIn={Boolean(sessionUser)}
            customerProfile={customerProfile}
            initialCloudCart={cloudCart?.items ?? []}
            initialDeliveryMethod={cloudCart?.deliveryMethod}
        />
    );
}
