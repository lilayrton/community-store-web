import { Loader2, Store } from "lucide-react";

export default function Loading() {
    return (
        <div className="min-h-screen bg-[#f6f7fb] flex flex-col items-center justify-center p-6 font-sans">
            <div className="flex flex-col items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/20">
                    <Store className="w-7 h-7" />
                </div>
                <div className="flex items-center gap-2 text-slate-600 font-semibold text-sm">
                    <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                    <span>Cargando Comunitarias...</span>
                </div>
            </div>
        </div>
    );
}
