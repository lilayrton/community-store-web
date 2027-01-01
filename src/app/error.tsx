"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error("Application error boundary:", error);
    }, [error]);

    return (
        <div className="min-h-screen bg-[#f6f7fb] flex items-center justify-center p-4 font-sans text-slate-900">
            <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200/85 shadow-xl p-8 text-center space-y-5">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
                    <AlertTriangle className="w-8 h-8" />
                </div>

                <div className="space-y-1.5">
                    <h1 className="font-display text-2xl font-extrabold text-slate-900">
                        Algo salió mal
                    </h1>
                    <p className="text-sm text-slate-600 leading-relaxed">
                        Tuvimos un inconveniente al cargar esta pantalla. Probá reintentar o volver
                        al inicio.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                    <button
                        type="button"
                        onClick={() => reset()}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm shadow-sm shadow-orange-500/25 transition-all cursor-pointer"
                    >
                        <RotateCcw className="w-4 h-4" />
                        Reintentar
                    </button>
                    <Link
                        href="/"
                        className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 font-bold text-sm transition-colors"
                    >
                        <Home className="w-4 h-4" />
                        Ir al inicio
                    </Link>
                </div>
            </div>
        </div>
    );
}
