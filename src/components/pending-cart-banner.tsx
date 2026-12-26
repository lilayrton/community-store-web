"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingCart, ArrowRight, Trash2, Loader2 } from "lucide-react";
import { clearUserCart } from "@/actions/cart";

interface PendingCartBannerProps {
    storeSlug: string;
    storeName: string;
    itemCount: number;
    totalUnits: number;
    totalPrice: number;
}

export function PendingCartBanner({
    storeSlug,
    storeName,
    itemCount,
    totalUnits,
    totalPrice,
}: PendingCartBannerProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const handleDiscard = () => {
        const confirmed = window.confirm(
            "¿Seguro que querés vaciar tu carrito pendiente?"
        );
        if (!confirmed) return;

        startTransition(async () => {
            localStorage.removeItem("checkout_cart");
            localStorage.removeItem("checkout_delivery");
            await clearUserCart();
            router.refresh();
        });
    };

    return (
        <section className="animate-fade-up rounded-2xl border-2 border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-violet-50 p-5 md:p-6 shadow-md shadow-indigo-500/10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-500/25">
                        <ShoppingCart className="w-6 h-6" />
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-lg md:text-xl font-bold text-slate-900">
                                Tenés un carrito pendiente
                            </h2>
                            <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                                {storeName}
                            </span>
                        </div>
                        <p className="text-sm md:text-base text-slate-600 mt-1">
                            <span className="font-mono font-bold text-slate-900">
                                ${totalPrice.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                            </span>
                            {" · "}
                            {itemCount} {itemCount === 1 ? "producto" : "productos"} ({totalUnits}{" "}
                            {totalUnits === 1 ? "unidad" : "unidades"})
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                        href={`/store/${storeSlug}`}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white px-5 py-3 text-sm md:text-base font-bold shadow-md shadow-indigo-500/25 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                    >
                        Continuar mi pedido
                        <ArrowRight className="w-4 h-4" />
                    </Link>

                    <button
                        type="button"
                        onClick={handleDiscard}
                        disabled={isPending}
                        title="Descartar carrito pendiente"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-500 px-3.5 py-3 text-sm font-semibold transition-colors disabled:opacity-50"
                    >
                        {isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <Trash2 className="w-4 h-4" />
                        )}
                        Descartar
                    </button>
                </div>
            </div>
        </section>
    );
}
