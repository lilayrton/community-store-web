import Link from "next/link";
import PageHeader from "@/components/admin/PageHeader";
import LocationStatusToggle from "@/components/admin/LocationStatusToggle";
import { prisma } from "@/lib/prisma";
import { MapPin, Edit2, Phone, Clock } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function LocationsPage() {
    const stores = await prisma.store.findMany({
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto">
            <PageHeader
                title="Ubicaciones"
                subtitle="Administrá tus sucursales, horarios y disponibilidad para pedidos"
                actionLabel="+ Nueva Ubicación"
                actionHref="/admin/locations/new"
            />

            {stores.length === 0 ? (
                <div className="premium-card animate-fade-up mt-6 rounded-2xl p-10 text-center">
                    <p className="text-zinc-500 dark:text-zinc-400">
                        No hay ubicaciones configuradas todavía.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
                    {stores.map((store, index) => (
                        <div
                            key={store.id}
                            className={`premium-card animate-fade-up rounded-2xl p-6 flex flex-col ${
                                index === 0 ? "stagger-1" : "stagger-2"
                            } ${store.isActive ? "" : "opacity-75"}`}
                        >
                            <div className="flex justify-between items-start mb-4">
                                <div className="flex items-center gap-4">
                                    <div
                                        className={`p-3 rounded-xl shadow-sm ${
                                            store.isActive
                                                ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
                                                : "bg-zinc-100 dark:bg-zinc-800 text-zinc-400"
                                        }`}
                                    >
                                        <MapPin size={24} />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-lg text-zinc-900 dark:text-white">
                                            {store.name}
                                        </h3>
                                        <div className="flex items-center gap-2 mt-1">
                                            {store.isActive ? (
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/50 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800/50">
                                                    Activa
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-50 text-red-700 border border-red-200/50 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800/50">
                                                    Inactiva
                                                </span>
                                            )}
                                            <span className="text-[11px] font-mono text-zinc-400">
                                                /store/{store.slug}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <LocationStatusToggle storeId={store.id} isActive={store.isActive} />
                                    <Link
                                        href={`/admin/locations/${store.id}`}
                                        title="Editar ubicación"
                                        className="text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 p-2 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                                    >
                                        <Edit2 size={18} />
                                    </Link>
                                </div>
                            </div>

                            <div className="space-y-4 flex-1 mt-4 border-t border-zinc-100 dark:border-zinc-800/60 pt-4">
                                <div className="flex items-start gap-3 text-sm text-zinc-600 dark:text-zinc-400">
                                    <MapPin size={16} className="mt-0.5 text-zinc-400 shrink-0" />
                                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                                        {store.address || "Dirección por definir"}
                                    </span>
                                </div>
                                <div className="flex items-start gap-3 text-sm text-zinc-600 dark:text-zinc-400">
                                    <Clock size={16} className="mt-0.5 text-zinc-400 shrink-0" />
                                    <span>{store.hours || "Horarios de atención por definir"}</span>
                                </div>
                                <div className="flex items-start gap-3 text-sm text-zinc-600 dark:text-zinc-400">
                                    <Phone size={16} className="mt-0.5 text-zinc-400 shrink-0" />
                                    <span>{store.phone || "Teléfono por definir"}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
