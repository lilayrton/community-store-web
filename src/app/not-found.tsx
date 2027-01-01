import Link from "next/link";
import { Home, SearchX } from "lucide-react";

export default function NotFound() {
    return (
        <div className="min-h-screen bg-[#f6f7fb] flex items-center justify-center p-4 font-sans text-slate-900">
            <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200/85 shadow-xl p-8 text-center space-y-5">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center">
                    <SearchX className="w-8 h-8" />
                </div>

                <div className="space-y-1.5">
                    <p className="font-mono text-xs font-bold uppercase tracking-widest text-orange-600">
                        Error 404
                    </p>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                        Página no encontrada
                    </h1>
                    <p className="text-sm text-slate-600 leading-relaxed">
                        El enlace que abriste no existe o ya no está disponible.
                    </p>
                </div>

                <div className="pt-2">
                    <Link
                        href="/"
                        className="inline-flex items-center justify-center gap-2 w-full py-3.5 px-5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm shadow-sm shadow-orange-500/25 transition-all"
                    >
                        <Home className="w-4 h-4" />
                        Volver al inicio
                    </Link>
                </div>
            </div>
        </div>
    );
}
