"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Trash2, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { createStore, updateStore, deleteStore } from "@/actions/admin/store-actions";

export interface StoreData {
    id: string;
    slug: string;
    name: string;
    address: string | null;
    phone: string | null;
    hours: string | null;
    isActive: boolean;
}

interface LocationFormProps {
    mode: "create" | "edit";
    store?: StoreData;
}

export default function LocationForm({ mode, store }: LocationFormProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [isDeleting, startDeleteTransition] = useTransition();

    const [name, setName] = useState(store?.name ?? "");
    const [slug, setSlug] = useState(store?.slug ?? "");
    const [phone, setPhone] = useState(store?.phone ?? "");
    const [address, setAddress] = useState(store?.address ?? "");
    const [hours, setHours] = useState(store?.hours ?? "");
    const [isActive, setIsActive] = useState(store?.isActive ?? true);

    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccess(null);

        startTransition(async () => {
            const payload = { name, slug, phone, address, hours, isActive };
            const res =
                mode === "create"
                    ? await createStore(payload)
                    : await updateStore(store!.id, payload);

            if (!res.success) {
                setError(res.error || "Ocurrió un error al guardar.");
                return;
            }

            setSuccess(mode === "create" ? "Ubicación creada correctamente." : "Cambios guardados correctamente.");
            router.push("/admin/locations");
            router.refresh();
        });
    };

    const handleDelete = () => {
        if (!store) return;
        const confirmed = window.confirm(
            `¿Seguro que querés eliminar "${store.name}"? Esta acción no se puede deshacer.`
        );
        if (!confirmed) return;

        setError(null);
        startDeleteTransition(async () => {
            const res = await deleteStore(store.id);
            if (!res.success) {
                setError(res.error || "No se pudo eliminar la ubicación.");
                return;
            }
            router.push("/admin/locations");
            router.refresh();
        });
    };

    return (
        <form onSubmit={handleSubmit} className="p-4 md:p-8 max-w-5xl mx-auto animate-in fade-in duration-300">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Link
                        href="/admin/locations"
                        className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full transition-colors text-zinc-500"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
                            {mode === "create" ? "Nueva Ubicación" : "Editar Ubicación"}
                        </h1>
                        {mode === "edit" && store && (
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono mt-0.5">
                                /store/{store.slug}
                            </p>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {mode === "edit" && store && (
                        <button
                            type="button"
                            onClick={handleDelete}
                            disabled={isDeleting || isPending}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/30 rounded-lg transition-colors disabled:opacity-50"
                        >
                            {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                            Eliminar
                        </button>
                    )}
                    <button
                        type="submit"
                        disabled={isPending || isDeleting}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 rounded-lg transition-colors disabled:opacity-50"
                    >
                        {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                        {mode === "create" ? "Crear Ubicación" : "Guardar Cambios"}
                    </button>
                </div>
            </div>

            {error && (
                <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {success && (
                <div className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-900/20 dark:text-emerald-300">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>{success}</span>
                </div>
            )}

            <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-6">
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">
                    Información de la Sucursal
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <label htmlFor="store-name" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                            Nombre *
                        </label>
                        <input
                            id="store-name"
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Ej. Sucursal Malabia"
                            className="w-full px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none"
                        />
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="store-phone" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                            Teléfono
                        </label>
                        <input
                            id="store-phone"
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="Ej. +54 11 1234-5678"
                            className="w-full px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none"
                        />
                    </div>

                    {mode === "create" && (
                        <div className="space-y-2 md:col-span-2">
                            <label htmlFor="store-slug" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                                Identificador URL (opcional)
                            </label>
                            <input
                                id="store-slug"
                                type="text"
                                value={slug}
                                onChange={(e) => setSlug(e.target.value)}
                                placeholder="Ej. palermo (si lo dejás vacío se genera del nombre)"
                                className="w-full px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none font-mono text-sm"
                            />
                        </div>
                    )}

                    <div className="space-y-2 md:col-span-2">
                        <label htmlFor="store-address" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                            Dirección
                        </label>
                        <input
                            id="store-address"
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="Ej. Av. Alsina 1234, CABA"
                            className="w-full px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none"
                        />
                    </div>

                    <div className="space-y-2 md:col-span-2">
                        <label htmlFor="store-hours" className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                            Horarios de atención
                        </label>
                        <input
                            id="store-hours"
                            type="text"
                            value={hours}
                            onChange={(e) => setHours(e.target.value)}
                            placeholder="Ej. Lunes a Viernes 9:00 - 18:00"
                            className="w-full px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none"
                        />
                    </div>
                </div>

                <div className="pt-6 border-t border-zinc-100 dark:border-zinc-800">
                    <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                            <label htmlFor="store-active" className="text-sm font-medium text-zinc-900 dark:text-white">
                                Estado de la tienda
                            </label>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                {isActive
                                    ? "Activa: los clientes pueden ingresar y hacer pedidos en esta sucursal."
                                    : "Inactiva: la tienda aparece cerrada y no acepta nuevos pedidos."}
                            </p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                id="store-active"
                                type="checkbox"
                                className="sr-only peer"
                                checked={isActive}
                                onChange={(e) => setIsActive(e.target.checked)}
                            />
                            <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-emerald-500"></div>
                        </label>
                    </div>
                </div>
            </div>
        </form>
    );
}
